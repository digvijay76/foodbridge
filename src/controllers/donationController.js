const pool = require('../config/db');
const { logEvent } = require('../utils/logger');
const assignmentQueue = require('../queues/assignmentQueue');

const createDonation = async (req, res) => {
  const donor_id = req.user.id;
  const { food_type, food_category, quantity, expiry_time, pickup_lat, pickup_lon } = req.body;

  if (!food_type || !quantity || !food_category) {
    return res.status(400).json({ message: 'food_type, food_category and quantity are required' });
  }

  try {
    const result = await pool.query(
      `INSERT INTO donations (donor_id, food_type, food_category, quantity, expiry_time, pickup_lat, pickup_lon)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING *`,
      [donor_id, food_type, food_category, quantity, expiry_time, pickup_lat, pickup_lon]
    );

    await logEvent('donation', result.rows[0].id, 'Donation created by donor');

    res.status(201).json({
      message: 'Donation created successfully',
      donation: result.rows[0]
    });

  } catch (err) {
    console.error(err.message);
    res.status(500).json({ message: 'Server error' });
  }
};

const assignNgoManually = async (req, res) => {
  const { id } = req.params; 
  const { ngo_id } = req.body;
  const donor_id = req.user.id;

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const checkResult = await client.query(
      `SELECT status FROM donations WHERE id = $1 AND donor_id = $2 FOR UPDATE`,
      [id, donor_id]
    );

    if (checkResult.rows.length === 0) {
      throw new Error('Donation not found or you are not the owner');
    }

    if (checkResult.rows[0].status !== 'CREATED') {
      throw new Error('Donation is already matched or assigned');
    }

    await client.query(
      `UPDATE donations SET status = 'MATCHED', matched_ngo_id = $1 WHERE id = $2`,
      [ngo_id, id]
    );

    await logEvent('donation', id, `Donor manually assigned NGO ID: ${ngo_id}`);

    await client.query('COMMIT');

    await assignmentQueue.add('assign-volunteer', 
      { donationId: id, ngoId: ngo_id },
      { attempts: 5, backoff: { type: 'exponential', delay: 60000 } }
    );

    res.status(200).json({ message: 'NGO assigned. Finding a volunteer...' });

  } catch (err) {
    await client.query('ROLLBACK');
    res.status(400).json({ message: err.message });
  } finally {
    client.release();
  }
};

// ==========================================
// FIX: DONOR VIEW - Prioritizes Request Location over Base Location
// ==========================================
const getAllDonations = async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT d.*, 
              ngo.name AS ngo_name, 
              COALESCE(r.location_lat, ngo.latitude) AS delivery_lat,
              COALESCE(r.location_lon, ngo.longitude) AS delivery_lon,
              v.name AS volunteer_name,
              a.delivered_at,
              a.assigned_at
       FROM donations d
       LEFT JOIN users ngo ON d.matched_ngo_id = ngo.id
       LEFT JOIN assignments a ON d.id = a.donation_id
       LEFT JOIN users v ON a.volunteer_id = v.id
       
       /* LATERAL JOIN: Grabs the exact coordinates from the specific request */
       LEFT JOIN LATERAL (
          SELECT location_lat, location_lon
          FROM requests
          WHERE ngo_id = d.matched_ngo_id
            AND food_category = d.food_category
            AND status IN ('OPEN', 'FULFILLED') -- 🟢 FIXED: Changed 'COMPLETED' to 'FULFILLED'
          ORDER BY created_at DESC
          LIMIT 1
       ) r ON true
       
       WHERE d.donor_id = $1 
       ORDER BY d.created_at DESC`,
      [req.user.id]
    );

    res.status(200).json({
      count: result.rows.length,
      donations: result.rows
    });

  } catch (err) {
    console.error(err.message);
    res.status(500).json({ message: 'Server error' });
  }
};

// ==========================================
// FIX: NGO VIEW - Prioritizes Request Location over Base Location
// ==========================================
const getNgoMatchedDonations = async (req, res) => {
  const ngo_id = req.user.id;

  try {
    const result = await pool.query(
      `SELECT d.*, 
              donor.name AS donor_name, 
              v.name AS volunteer_name,
              COALESCE(r.location_lat, ngo.latitude) AS delivery_lat,
              COALESCE(r.location_lon, ngo.longitude) AS delivery_lon,
              a.delivered_at, -- 🟢 FIXED: Added timestamp so frontend history is perfectly accurate
              a.assigned_at
       FROM donations d
       JOIN users donor ON d.donor_id = donor.id
       LEFT JOIN users ngo ON d.matched_ngo_id = ngo.id
       LEFT JOIN assignments a ON d.id = a.donation_id
       LEFT JOIN users v ON a.volunteer_id = v.id
       
       /* LATERAL JOIN: Grabs the exact coordinates from the specific request */
       LEFT JOIN LATERAL (
          SELECT location_lat, location_lon
          FROM requests
          WHERE ngo_id = d.matched_ngo_id
            AND food_category = d.food_category
            AND status IN ('OPEN', 'FULFILLED') -- 🟢 FIXED: Changed 'COMPLETED' to 'FULFILLED'
          ORDER BY created_at DESC
          LIMIT 1
       ) r ON true

       WHERE d.matched_ngo_id = $1 
       AND d.status IN ('MATCHED', 'ASSIGNED', 'PICKED_UP', 'DELIVERED') -- 🟢 FIXED: Included 'DELIVERED' to populate History
       ORDER BY d.created_at DESC`,
      [ngo_id]
    );

    res.status(200).json({
      count: result.rows.length,
      donations: result.rows 
    });

  } catch (err) {
    console.error(err.message);
    res.status(500).json({ message: 'Server error' });
  }
};

module.exports = { 
  createDonation, 
  getAllDonations, 
  assignNgoManually, 
  getNgoMatchedDonations 
};