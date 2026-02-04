const express = require('express');
const router = express.Router();
const { getAllUsers, blockUser, updateUserRole } = require('../controllers/adminController');
const { 
    getSecurityAnalytics, 
    getPendingReviews, 
    handleReview,
    getSecurityEvents,
    resolveSecurityEvent,
    getUserRiskProfile
} = require('../controllers/analyticsController');
const { protect, authorize } = require('../middleware/authMiddleware');

router.use(protect);
router.use(authorize('admin', 'superadmin'));

// User management
router.get('/users', getAllUsers);
router.put('/users/:id/block', blockUser);
router.put('/users/:id/role', updateUserRole);

// Analytics & Security
router.get('/analytics', getSecurityAnalytics);
router.get('/reviews/pending', getPendingReviews);
router.post('/reviews/:reviewId', handleReview);
router.get('/security-events', getSecurityEvents);
router.put('/security-events/:eventId/resolve', resolveSecurityEvent);
router.get('/users/:userId/risk-profile', getUserRiskProfile);

module.exports = router;
