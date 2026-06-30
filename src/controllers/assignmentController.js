const pool = require('../config/db');
const { transition } = require('../services/fsmService');
const { logEvent } = require('../utils/logger');

// ==========================================
// VOLUNTEER VIEW - Fetches Active AND Completed History
// ==========================================
const getMyAssignments = async (req, res) => {
  const volunteer_id = req.user.id;

  try {
    const result = await pool.query(
      `SELECT a.*, 
              d.food_type, d.food_category, d.status AS donation_status,
              d.pickup_lat, d.pickup_lon,
              donor.name AS donor_name,
              ngo.name AS ngo_name,
              COALESCE(r.location_lat, ngo.latitude) AS delivery_lat, 
              COALESCE(r.location_lon, ngo.longitude) AS delivery_lon
       FROM assignments a
       JOIN donations d ON a.donation_id = d.id
       JOIN users donor ON d.donor_id = donor.id
       JOIN users ngo ON d.matched_ngo_id = ngo.id
       
       /* LATERAL JOIN: Grabs the exact coordinates from the specific request */
       LEFT JOIN LATERAL (
          SELECT location_lat, location_lon
          FROM requests
          WHERE ngo_id = d.matched_ngo_id
            AND food_category = d.food_category
            AND status IN ('OPEN', 'FULFILLED') -- ✅ FIXED: Changed 'COMPLETED' to 'FULFILLED'
          ORDER BY created_at DESC
          LIMIT 1
       ) r ON true

       /* We ONLY filter by volunteer_id now, so it includes 'DELIVERED' history */
       WHERE a.volunteer_id = $1 
       ORDER BY a.assigned_at DESC`,
      [volunteer_id]
    );

    res.status(200).json({
      message: 'Assignments fetched successfully',
      assignments: result.rows
    });

  } catch (err) {
    console.error("Fetch Assignments Error:", err.message);
    res.status(500).json({ message: 'Server error' });
  }
};

// ==========================================
// STATUS UPDATE - Handles FSM and Safety Checks
// ==========================================
const updateAssignmentStatus = async (req, res) => {
  const { id } = req.params;
  const { status } = req.body; 
  const volunteer_id = req.user.id;

  const client = await pool.connect(); 
  try {
    await client.query('BEGIN'); 

    const assignmentResult = await client.query(
      `SELECT * FROM assignments WHERE id = $1 AND volunteer_id = $2 FOR UPDATE`,
      [id, volunteer_id]
    );

    if (assignmentResult.rows.length === 0) {
      throw new Error('Assignment not found or unauthorized');
    }

    const assignment = assignmentResult.rows[0];
    const newStatus = transition(assignment.status, status);

    let timestampQuery = '';
    if (status === 'PICKED_UP') {
      timestampQuery = ', picked_up_at = NOW()';
    } else if (status === 'DELIVERED') {
      timestampQuery = ', delivered_at = NOW()';
    }

    await client.query(
      `UPDATE assignments SET status = $1 ${timestampQuery} WHERE id = $2`,
      [newStatus, id]
    );

    await client.query(
      `UPDATE donations SET status = $1 WHERE id = $2`,
      [newStatus, assignment.donation_id]
    );

    if (status === 'DELIVERED') {
      await client.query(
        `UPDATE requests 
         SET status = 'FULFILLED' -- ✅ FIXED: Changed 'COMPLETED' to 'FULFILLED' to match DB constraint
         WHERE id = (
           SELECT r.id 
           FROM requests r
           JOIN donations d ON r.ngo_id = d.matched_ngo_id
           WHERE d.id = $1 
             AND r.status = 'OPEN' 
             AND r.food_category = d.food_category
           LIMIT 1
         )`,
        [assignment.donation_id]
      );
    }

    await logEvent('assignment', id, `Status updated to ${status} by volunteer.`);
    await logEvent('donation', assignment.donation_id, `Donation synced to ${status}.`);

    await client.query('COMMIT'); 

    // Instantly emit the status change to the specific Mission Room!
    const io = req.app.get('io');
    if (io) {
      io.to(`mission_${assignment.donation_id}`).emit('mission_status_update', newStatus);
    }

    res.status(200).json({ message: `Status updated to ${status} successfully` });

  } catch (err) {
    await client.query('ROLLBACK'); 
    console.error('Update Error:', err.message);
    res.status(400).json({ message: err.message });
  } finally {
    client.release(); 
  }
};

module.exports = { getMyAssignments, updateAssignmentStatus };