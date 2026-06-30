const { Worker } = require('bullmq');
const pool = require('../config/db');
const { transition } = require('../services/fsmService');
const { logEvent } = require('../utils/logger'); 

const connection = {
  host: process.env.REDIS_HOST || '127.0.0.1',
  port: process.env.REDIS_PORT || 6379
};

const worker = new Worker('assignment-queue', async (job) => {
  const { donationId, ngoId } = job.data;
  
  // 1. Fetch donation details to get pickup coordinates
  const donationResult = await pool.query(
    `SELECT * FROM donations WHERE id = $1`, [donationId]
  );
  const donation = donationResult.rows[0];

  if (!donation) throw new Error(`Donation ${donationId} not found`);

  // 2. THE OPTIMIZED FLOW: PostGIS Nearest Neighbor Search
  // We pass longitude first, then latitude to ST_MakePoint.
  const nearestVolunteerResult = await pool.query(
    `SELECT id, name, email 
     FROM users 
     WHERE role = 'volunteer' AND is_available = true 
     ORDER BY location <-> ST_SetSRID(ST_MakePoint($1, $2), 4326)::geography 
     LIMIT 1`,
    [donation.pickup_lon, donation.pickup_lat]
  );

  const nearestVolunteer = nearestVolunteerResult.rows[0];

  // 3. Trigger Retry Logic if no volunteers exist AT ALL
  if (!nearestVolunteer) {
    const errorMsg = `No volunteers available for Donation #${donationId}. Attempt ${job.attemptsMade + 1}/5`;
    await logEvent('donation', donationId, `Search failed: No available volunteers. Retrying...`);
    throw new Error(errorMsg); // Triggers BullMQ's exponential backoff
  }

  // 4. ACID Transaction to finalize the assignment
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // Create the assignment record
    const assignmentRes = await client.query(
      `INSERT INTO assignments (donation_id, volunteer_id, status)
       VALUES ($1, $2, 'ASSIGNED') RETURNING id`,
      [donationId, nearestVolunteer.id]
    );

    // Update volunteer availability
    await client.query(
      `UPDATE users SET is_available = false WHERE id = $1`,
      [nearestVolunteer.id]
    );

    // Enforce state transition: MATCHED -> ASSIGNED
    const newStatus = transition('MATCHED', 'ASSIGNED');
    await client.query(
      `UPDATE donations SET status = $1 WHERE id = $2`,
      [newStatus, donationId]
    );

    // Audit Trail
    await logEvent('donation', donationId, `Volunteer ${nearestVolunteer.name} (ID: ${nearestVolunteer.id}) assigned.`);
    await logEvent('assignment', assignmentRes.rows[0].id, `Assignment generated for Donation #${donationId}`);

    await client.query('COMMIT');
    console.log(`✅ Success: ${nearestVolunteer.name} assigned to Donation #${donationId}`);

  } catch (error) {
    await client.query('ROLLBACK');
    console.error(`Transaction failed for job ${job.id}:`, error.message);
    throw error;
  } finally {
    client.release();
  }

}, { connection, concurrency: 5 });

worker.on('completed', (job) => console.log(`Job ${job.id} completed successfully`));
worker.on('failed', (job, err) => console.error(`Job ${job.id} failed finally: ${err.message}`));

module.exports = worker;