const express = require('express')
const cors = require('cors')
require('dotenv').config()

const app = express()

// middleware first
app.use(cors())
app.use(express.json())

// routes
const authRoutes = require('./src/routes/authRoutes')
app.use('/api/auth', authRoutes)

const donationRoutes = require('./src/routes/donationRoutes')
app.use('/api/donations', donationRoutes)

const requestRoutes = require('./src/routes/requestRoutes')
app.use('/api/requests', requestRoutes)

const matchRoutes = require('./src/routes/matchRoutes')
app.use('/api/match', matchRoutes)

const assignmentRoutes = require('./src/routes/assignmentRoutes')
app.use('/api/assignments', assignmentRoutes)

// health check route
app.get('/api/health', async (req, res) => {
  try {
    const pool = require('./src/config/db')
    await pool.query('SELECT 1')
    res.json({
      status: 'success',
      message: 'Server and database are running'
    })
  } catch (err) {
    res.status(500).json({
      status: 'error',
      message: 'Database connection failed'
    })
  }
})

module.exports = app