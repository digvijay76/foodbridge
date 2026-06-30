const pool = require('../config/db');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { logEvent } = require('../utils/logger'); 

const register = async (req, res) => {
  const { name, email, password, role, latitude, longitude } = req.body;

  try {
    const existingUser = await pool.query(
      'SELECT id FROM users WHERE email = $1',
      [email]
    );

    if (existingUser.rows.length > 0) {
      return res.status(400).json({ message: 'Email already registered' });
    }

    const salt = await bcrypt.genSalt(10);
    const password_hash = await bcrypt.hash(password, salt);

    const latVal = latitude ? parseFloat(latitude) : null;
    const lonVal = longitude ? parseFloat(longitude) : null;

    // Parameter Isolation Fix: Dedicated placeholders for spatial data
    const newUser = await pool.query(
      `INSERT INTO users (
        name, email, password_hash, role, latitude, longitude, is_available, location
      ) 
       VALUES (
        $1, $2, $3, $4, $5, $6, $7, 
        CASE 
          WHEN $8::float8 IS NOT NULL AND $9::float8 IS NOT NULL 
          THEN ST_SetSRID(ST_MakePoint($9::float8, $8::float8), 4326)::geography 
          ELSE NULL 
        END
       ) 
       RETURNING id, name, email, role`,
      [
        name,                 // $1
        email,                // $2
        password_hash,        // $3
        role,                 // $4
        latVal,               // $5
        lonVal,               // $6
        role === 'volunteer', // $7
        latVal,               // $8
        lonVal                // $9
      ]
    );

    const token = jwt.sign(
      { id: newUser.rows[0].id, role: newUser.rows[0].role },
      process.env.JWT_SECRET,
      { expiresIn: '7d' }
    );

    await logEvent('user', newUser.rows[0].id, `User registered as ${role}`);

    res.status(201).json({
      message: 'User registered successfully',
      token,
      user: newUser.rows[0]
    });

  } catch (err) {
    console.error("Registration Error:", err.message);
    res.status(500).json({ message: 'Server error' });
  }
};

const login = async (req, res) => {
  const { email, password } = req.body;
  try {
    const user = await pool.query('SELECT * FROM users WHERE email = $1', [email]);
    if (user.rows.length === 0) {
      return res.status(400).json({ message: 'Invalid email or password' });
    }
    const isMatch = await bcrypt.compare(password, user.rows[0].password_hash);
    if (!isMatch) {
      return res.status(400).json({ message: 'Invalid email or password' });
    }
    const token = jwt.sign(
      { id: user.rows[0].id, role: user.rows[0].role },
      process.env.JWT_SECRET,
      { expiresIn: '7d' }
    );
    await logEvent('user', user.rows[0].id, 'User logged in');
    res.status(200).json({
      message: 'Login successful',
      token,
      user: {
        id: user.rows[0].id,
        name: user.rows[0].name,
        email: user.rows[0].email,
        role: user.rows[0].role
      }
    });
  } catch (err) {
    console.error("Login Error:", err.message);
    res.status(500).json({ message: 'Server error' });
  }
};

const updateLocation = async (req, res) => {
  const { latitude, longitude, is_available } = req.body;
  const userId = req.user.id; 
  
  try {
    const latVal = latitude ? parseFloat(latitude) : null;
    const lonVal = longitude ? parseFloat(longitude) : null;

    // 🟢 THE FIX: Check if the volunteer already has an active mission
    const activeMission = await pool.query(
      `SELECT id FROM assignments 
       WHERE volunteer_id = $1 AND status IN ('ASSIGNED', 'PICKED_UP') 
       LIMIT 1`,
      [userId]
    );

    // 🟢 THE FIX: If they are on a mission, FORCE them to be unavailable, ignoring the frontend ping
    const finalAvailability = activeMission.rows.length > 0 ? false : is_available;

    await pool.query(
      `UPDATE users 
       SET latitude = $1, 
           longitude = $2, 
           is_available = $3,
           location = ST_SetSRID(ST_MakePoint($2::float8, $1::float8), 4326)::geography
       WHERE id = $4`,
      [latVal, lonVal, finalAvailability, userId]
    );

    res.status(200).json({ message: 'Location and status updated successfully' });
  } catch (err) {
    console.error("Update Location Error:", err.message);
    res.status(500).json({ message: 'Server error' });
  }
};

module.exports = { register, login, updateLocation };