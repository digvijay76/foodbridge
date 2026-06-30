const pool = require('../config/db')

const createRequest = async (req, res) => {
  // req.user.id is the NGO's id — comes from JWT
  const ngo_id = req.user.id

  const { food_type, food_category, required_quantity, urgency, required_by, location_lat, location_lon } = req.body

  // validate required fields
  if (!required_quantity || !urgency || !food_category) {
    return res.status(400).json({ message: 'required_quantity, urgency and food_category are required' })
  }

  // validate urgency value before hitting DB
  const validUrgency = ['LOW', 'MEDIUM', 'HIGH']
  if (!validUrgency.includes(urgency)) {
    return res.status(400).json({ message: 'urgency must be LOW, MEDIUM, or HIGH' })
  }

  try {
    const result = await pool.query(
      `INSERT INTO requests (ngo_id, food_type, food_category, required_quantity, urgency, required_by, location_lat, location_lon)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING *`,
      [ngo_id, food_type, food_category, required_quantity, urgency, required_by, location_lat, location_lon]
    )

    res.status(201).json({
      message: 'Request created successfully',
      request: result.rows[0]
    })

  } catch (err) {
    console.error(err.message)
    res.status(500).json({ message: 'Server error' })
  }
}

// FIXED: Now filters by the logged-in NGO's ID
const getMyRequests = async (req, res) => {
  const ngo_id = req.user.id; // Extract ID from the JWT token

  try {
    const result = await pool.query(
      `SELECT requests.*, users.name AS ngo_name
       FROM requests
       JOIN users ON requests.ngo_id = users.id
       WHERE requests.ngo_id = $1
       ORDER BY requests.created_at DESC`,
      [ngo_id] // Securely pass the ID to the query
    )

    res.status(200).json({
      count: result.rows.length,
      requests: result.rows
    })

  } catch (err) {
    console.error(err.message)
    res.status(500).json({ message: 'Server error' })
  }
}

module.exports = { createRequest, getMyRequests }