const express = require('express');
const router = express.Router();

const { createRequest, getMyRequests } = require('../controllers/requestController');
const { protect, restrictTo } = require('../middleware/authMiddleware');

// POST /api/requests — only NGOs can create a request
router.post('/', protect, restrictTo('ngo'), createRequest);

// GET /api/requests/my-requests — only logged in NGOs can view their own requests
router.get('/my-requests', protect, restrictTo('ngo'), getMyRequests);

module.exports = router;