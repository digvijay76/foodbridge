const express = require('express')
const router = express.Router()


const { register, login, updateLocation } = require('../controllers/authController');
const { protect } = require('../middleware/authMiddleware');



router.post('/register', register)
router.post('/login', login)
router.put('/update-location', protect, updateLocation);

module.exports = router
