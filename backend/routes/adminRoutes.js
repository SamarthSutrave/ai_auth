const express = require('express');
const router = express.Router();
const { getAllUsers, blockUser, updateUserRole } = require('../controllers/adminController');
const { protect, authorize } = require('../middleware/authMiddleware');

router.use(protect);
router.use(authorize('admin', 'superadmin'));

router.get('/users', getAllUsers);
router.put('/users/:id/block', blockUser);
router.put('/users/:id/role', updateUserRole);

module.exports = router;
