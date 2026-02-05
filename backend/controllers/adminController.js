const User = require('../models/User');
const { logAuditEvent } = require('../utils/auditLogger');

/**
 * Admin Dashboard Fields - Inline Documentation
 *
 * The Admin Dashboard displays user records returned by `GET /api/admin/users`.
 * Each row uses fields from the `User` model. Below are descriptions for
 * the key metrics shown in the dashboard and how they are derived:
 *
 * - `email` (User.email): Primary identifier for the account. Comes directly
 *   from the user document.
 *
 * - `role` (User.role): Role assigned to the user (enum: 'user', 'admin',
 *   'superadmin'). Set by admins and used for access control decisions.
 *
 * - `isVerified` (User.isVerified): Boolean flag indicating whether the
 *   user's email has been verified (OTP/email flow). Useful to require
 *   verification before allowing sensitive actions.
 *
 * - `isBlocked` (User.isBlocked): Boolean flag that blocks login/activity.
 *   Toggled manually by admins. Blocking is enforced by checking this flag
 *   in authentication flows.
 *
 * - `lastRiskScore` (User.lastRiskScore): Numeric score (0-100) produced by
 *   the AI Risk Engine. This value is computed on login/signup events by
 *   sending a feature vector to the AI engine (`/score`). It represents a
 *   calibrated probability-like risk estimate (higher means more risky).
 *
 *   Data used: features such as hour, day_of_week, ip_octet, failures,
 *   password_strength, ua_length, is_mobile, account_age_days, mfa_enabled,
 *   and event_type. The AI engine returns `risk_score` which is stored on
 *   the user document for admin visibility.
 *
 * - `lastRiskDecision` (User.lastRiskDecision): The label derived from the
 *   hybrid decision logic inside the AI engine; values: 'allow', 'mfa',
 *   'review', 'deny'. This explains the action recommended by the AI for
 *   the most recent evaluated event.
 *
 * - `lastRiskAt` (User.lastRiskAt): Timestamp when the last risk evaluation
 *   occurred. Useful for correlating events and tracking recency.
 *
 * - `loginHistory` (User.loginHistory): Array of recent login events with
 *   associated `riskScore`, `riskDecision`, `timestamp`, and `success`.
 *   This is the canonical event log used to compute trends and to feed
 *   the offline training dataset (`ai-engine/data/events.csv`) when
 *   persisted via the `/log-event` endpoint.
 *
 * Why these metrics matter (brief):
 * - `lastRiskScore` gives a quick quantitative view of how risky the last
 *   event was, enabling admins to prioritize investigation.
 * - `lastRiskDecision` provides a suggested action (e.g., require MFA or
 *   manual review) so admins can see what the system would enforce.
 * - `isBlocked`/`isVerified`/`role` are operational controls used to
 *   prevent access, require verification, and restrict privileges.
 */

// @desc    Get all users
// @route   GET /api/admin/users
// @access  Private/Admin
exports.getAllUsers = async (req, res, next) => {
    try {
        const users = await User.find({})
            .select('-password -mfaSecret -otp')
            .sort({ createdAt: -1 });
        res.json(users);
    } catch (error) {
        next(error);
    }
};

// @desc    Block/Unblock user
// @route   PUT /api/admin/users/:id/block
// @access  Private/Admin
exports.blockUser = async (req, res, next) => {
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
        next(error);
    }
};

// @desc    Update user role
// @route   PUT /api/admin/users/:id/role
// @access  Private/SuperAdmin (or Admin)
exports.updateUserRole = async (req, res, next) => {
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
        next(error);
    }
};
