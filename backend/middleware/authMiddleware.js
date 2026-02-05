const { verifyToken } = require('../utils/token');
const User = require('../models/User');

exports.protect = async (req, res, next) => {
    try {
        let token;

        if (req.cookies && req.cookies.token) {
            token = req.cookies.token;
        } else if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
            token = req.headers.authorization.split(' ')[1];
        }

        if (!token) {
            const err = new Error('Not authorized, no token');
            err.status = 401;
            throw err;
        }

        const decoded = verifyToken(token);
        req.user = await User.findById(decoded.id).select('-password');

        if (!req.user) {
            const err = new Error('User not found');
            err.status = 401;
            throw err;
        }

        // ADMIN BYPASS: Admins can never be blocked from accessing routes
        const isAdmin = req.user.role === 'admin' || req.user.role === 'superadmin';
        if (req.user.isBlocked && !isAdmin) {
            const err = new Error('Account is blocked. Contact support.');
            err.status = 403;
            throw err;
        }

        next();
    } catch (error) {
        next(error);
    }
};

// Grant access to specific roles
exports.authorize = (...roles) => {
    return (req, res, next) => {
        if (!roles.includes(req.user.role)) {
            return res.status(403).json({
                message: `User role ${req.user.role} is not authorized to access this route`
            });
        }
        next();
    };
};
