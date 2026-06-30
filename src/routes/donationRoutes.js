const express = require('express');
const router = express.Router();
const { protect, restrictTo } = require('../middleware/authMiddleware');
const { 
  createDonation, 
  getAllDonations, 
  assignNgoManually, 
  getNgoMatchedDonations 
} = require('../controllers/donationController');

// POST /api/donations — Donors create donations
router.post('/', protect, restrictTo('donor'), createDonation);

// GET /api/donations — Any logged-in user can see all donations
router.get('/', protect, getAllDonations);

// GET /api/donations/matched — NGOs view their assigned incoming rescues
router.get('/matched', protect, restrictTo('ngo'), getNgoMatchedDonations);

// POST /api/donations/:id/assign-ngo — Donors manually assign NGOs
router.post('/:id/assign-ngo', protect, restrictTo('donor'), assignNgoManually);

module.exports = router;