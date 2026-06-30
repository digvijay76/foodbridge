const pool = require('../config/db');
const assignmentQueue = require('../queues/assignmentQueue');
const { logEvent } = require('../utils/logger'); // New Global Logger

const WEIGHTS = {
  distance: 0.4,
  quantity: 0.35,
  urgency: 0.25
};

const URGENCY_SCORE = {
  HIGH: 1,
  MEDIUM: 0.6,
  LOW: 0.3
};

async function findBestMatch(donationId) {
  // Use a dedicated client for transaction control
  const client = await pool.connect();

  try {
    await client.query('BEGIN'); // Start SQL Transaction

    // 1. Fetch and lock the donation row
    const donationResult = await client.query(
      `SELECT * FROM donations WHERE id = $1 FOR UPDATE`,
      [donationId]
    );
    const donation = donationResult.rows[0];

    if (!donation) throw new Error('Donation not found');
    
    // Prevent re-processing if already matched
    if (donation.status !== 'CREATED') {
      throw new Error(`Donation ${donationId} is already in ${donation.status} state.`);
    }

    // 2. OPTIMIZED FLOW: Fetch requests AND calculate distance in PostGIS
    // ST_Distance returns meters, so we divide by 1000 to get kilometers.
    const requestsResult = await client.query(
      `SELECT requests.*, 
              (ST_Distance(
                users.location, 
                ST_SetSRID(ST_MakePoint($2, $3), 4326)::geography
              ) / 1000) AS distance_km
       FROM requests 
       JOIN users ON requests.ngo_id = users.id
       WHERE requests.status = 'OPEN'
       AND requests.food_category = $1
       FOR UPDATE`, 
      [donation.food_category, donation.pickup_lon, donation.pickup_lat]
    );

    const openRequests = requestsResult.rows;

    if (openRequests.length === 0) {
      await client.query('ROLLBACK'); // Release locks if no match
      return null;
    }

    let bestMatch = null;
    let bestScore = -1;

    // 3. Scoring Logic (No more manual haversine!)
    for (const request of openRequests) {
      // We grab the distance straight from the SQL result
      const distance = request.distance_km || 0; 
      
      const distanceScore = 1 / (1 + distance);
      const quantityScore = Math.min(donation.quantity / request.required_quantity, 1);
      const urgencyScore = URGENCY_SCORE[request.urgency];

      const totalScore =
        WEIGHTS.distance * distanceScore +
        WEIGHTS.quantity * quantityScore +
        WEIGHTS.urgency * urgencyScore;

      if (totalScore > bestScore) {
        bestScore = totalScore;
        bestMatch = request;
      }
    }

    // 4. Atomic Updates: Set status to MATCHED before queuing
    await client.query(
      `UPDATE donations SET status = 'MATCHED', matched_ngo_id = $1 WHERE id = $2`,
      [bestMatch.ngo_id, donation.id]
    );

    // 5. Audit Logging
    await logEvent('donation', donation.id, `Matched with NGO ID: ${bestMatch.ngo_id} (Score: ${bestScore.toFixed(2)})`);

    await client.query('COMMIT'); // Commit Transaction

    // 6. Queue the job for volunteer assignment
    await assignmentQueue.add('assign-volunteer', 
      { donationId: donation.id, ngoId: bestMatch.ngo_id },
      { 
        attempts: 5, 
        backoff: { type: 'exponential', delay: 60000 } // Retry if no volunteer found
      }
    );

    return bestMatch;

  } catch (err) {
    await client.query('ROLLBACK'); // Safety rollback
    console.error('Matching Error:', err.message);
    throw err;
  } finally {
    client.release(); // Return client to pool
  }
}

module.exports = { findBestMatch };