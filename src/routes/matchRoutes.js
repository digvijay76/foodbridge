const express = require('express')
const router = express.Router()
const { protect, restrictTo } = require('../middleware/authMiddleware')
const { findBestMatch } = require('../services/matchingService')

router.post('/:donationId', protect, restrictTo('donor'), async (req, res) => {
  try {
    const match = await findBestMatch(req.params.donationId)

    if (!match) {
      return res.status(404).json({ message: 'No matching NGO found' })
    }

    res.status(200).json({
      message: 'Best match found',
      match
    })

  } catch (err) {
    console.error(err.message)
    res.status(500).json({ message: 'Server error' })
  }
})

module.exports = router