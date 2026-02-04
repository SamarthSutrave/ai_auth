const User = require('../models/User');
const { logAuditEvent } = require('../utils/auditLogger');

// @desc    Get all users
// @route   GET /api/admin/users
// @access  Private/Admin
exports.getAllUsers = async (req, res) => {
    try {
        const users = await User.find({})
            .select('-password -mfaSecret -otp')
            .sort({ createdAt: -1 });
        res.json(users);
    } catch (error) {
        res.status(500).json({ message: 'Server Error' });
    }
};

// @desc    Block/Unblock user
// @route   PUT /api/admin/users/:id/block
// @access  Private/Admin
exports.blockUser = async (req, res) => {
    try {
        const user = await User.findById(req.params.id);
        if (!user) {
            return res.status(404).json({ message: 'User not found' });
        }

        // Prevent blocking yourself (optional safety)
        if (user._id.toString() === req.user._id.toString()) {
            return res.status(400).json({ message: 'Cannot block yourself' });
        }

        user.isBlocked = !user.isBlocked;
        await user.save();
        res.json({ message: `User ${user.isBlocked ? 'Blocked' : 'Unblocked'}`, isBlocked: user.isBlocked });
    } catch (error) {
        res.status(500).json({ message: 'Server Error' });
    }
};

// @desc    Update user role
// @route   PUT /api/admin/users/:id/role
// @access  Private/SuperAdmin (or Admin)
exports.updateUserRole = async (req, res) => {
    try {
        const { role } = req.body;
        if (!['user', 'admin', 'superadmin'].includes(role)) {
            return res.status(400).json({ message: 'Invalid role' });
        }

        const user = await User.findById(req.params.id);
        if (!user) {
            return res.status(404).json({ message: 'User not found' });
        }

        const oldRole = user.role;
        user.role = role;
        await user.save();
        
        // Log admin action
        await logAuditEvent({
            eventType: 'role_changed',
            userId: user._id,
            email: user.email,
            ipAddress: req.ip || req.connection?.remoteAddress,
            userAgent: req.headers['user-agent'],
            adminId: req.user._id,
            metadata: {
                oldRole,
                newRole: role,
                performedBy: req.user.email
            }
        });
        
        res.json({ message: 'User role updated', role: user.role });
    } catch (error) {
        res.status(500).json({ message: 'Server Error' });
    }
};
