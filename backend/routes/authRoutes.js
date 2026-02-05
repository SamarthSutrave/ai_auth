const express = require('express');
const router = express.Router();
const passport = require('passport');
const { register, verifyEmail, login, logout, setupMFA, enableMFA, getMe, updateProfile, updatePassword } = require('../controllers/authController');
const { protect } = require('../middleware/authMiddleware');
const rateLimiter = require('../middleware/rateLimiter');

// Apply stricter rate limiting to auth endpoints to reduce brute-force attacks
router.post('/register', rateLimiter, register);
router.post('/verify-otp', rateLimiter, verifyEmail);
router.post('/login', rateLimiter, login);
router.post('/logout', rateLimiter, logout);

// Protected profile endpoints
router.put('/profile', protect, updateProfile);
router.post('/update-password', protect, updatePassword);

// Google OAuth removed: email/password and MFA flows remain.

// MFA
router.get('/mfa/setup', protect, setupMFA);
router.post('/mfa/enable', protect, enableMFA);

// Get current user info
router.get('/me', protect, getMe);

module.exports = router;
