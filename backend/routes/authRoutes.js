const express = require('express');
const router = express.Router();
const passport = require('passport');
const { register, verifyEmail, login, logout, googleCallback, setupMFA, enableMFA, getMe } = require('../controllers/authController');
const { protect } = require('../middleware/authMiddleware');

router.post('/register', register);
router.post('/verify-otp', verifyEmail);
router.post('/login', login);
router.post('/logout', logout);

// Google Auth - Only enable if credentials are configured
const isGoogleOAuthEnabled = process.env.GOOGLE_CLIENT_ID && 
                              process.env.GOOGLE_CLIENT_SECRET && 
                              process.env.GOOGLE_CLIENT_ID !== 'MOCK_CLIENT_ID' && 
                              process.env.GOOGLE_CLIENT_SECRET !== 'MOCK_SECRET';

if (isGoogleOAuthEnabled) {
    router.get('/google', passport.authenticate('google', { scope: ['profile', 'email'] }));
    router.get('/google/callback',
        passport.authenticate('google', { failureRedirect: '/login' }),
        googleCallback
    );
} else {
    // Return error if Google OAuth is not configured
    router.get('/google', (req, res) => {
        res.status(503).json({ message: 'Google OAuth is not configured. Please use email/password login.' });
    });
}

// Check if Google OAuth is enabled
router.get('/google/status', (req, res) => {
    res.json({ enabled: isGoogleOAuthEnabled });
});

// MFA
router.get('/mfa/setup', protect, setupMFA);
router.post('/mfa/enable', protect, enableMFA);

// Get current user info
router.get('/me', protect, getMe);

module.exports = router;
