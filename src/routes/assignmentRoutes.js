const express = require('express')
const router = express.Router()
const { protect, restrictTo } = require('../middleware/authMiddleware')
const { getMyAssignments, updateAssignmentStatus } = require('../controllers/assignmentController')

router.get('/', protect, restrictTo('volunteer'), getMyAssignments)
router.patch('/:id', protect, restrictTo('volunteer'), updateAssignmentStatus)

module.exports = router