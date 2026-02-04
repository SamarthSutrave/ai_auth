const User = require('../models/User');
const AuditLog = require('../models/AuditLog');
const SecurityEvent = require('../models/SecurityEvent');
const DeviceFingerprint = require('../models/DeviceFingerprint');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const nodemailer = require('nodemailer');
const speakeasy = require('speakeasy');
const QRCode = require('qrcode');
const axios = require('axios');
const { logAuditEvent, createSecurityEvent } = require('../utils/auditLogger');
const { generateFingerprint, parseUserAgent, getDeviceName } = require('../utils/deviceFingerprint');

const AI_ENGINE_BASE_URL = process.env.AI_ENGINE_URL || 'http://127.0.0.1:8001';

// Basic in-memory login failure tracker (per email+ip, 15 min window)
const failureWindowMs = 15 * 60 * 1000;
const failuresByKey = new Map(); // key -> { count, firstAt }

function failureKey(email, ip) {
    return `${String(email || '').toLowerCase()}|${ip || ''}`;
}

function getFailureCount(email, ip) {
    const key = failureKey(email, ip);
    const cur = failuresByKey.get(key);
    if (!cur) return 0;
    if (Date.now() - cur.firstAt > failureWindowMs) {
        failuresByKey.delete(key);
        return 0;
    }
    return cur.count;
}

function recordFailure(email, ip) {
    const key = failureKey(email, ip);
    const cur = failuresByKey.get(key);
    if (!cur || (Date.now() - cur.firstAt > failureWindowMs)) {
        failuresByKey.set(key, { count: 1, firstAt: Date.now() });
        return 1;
    }
    cur.count += 1;
    failuresByKey.set(key, cur);
    return cur.count;
}

function clearFailures(email, ip) {
    failuresByKey.delete(failureKey(email, ip));
}

function normalizeIp(reqIp) {
    let ip = reqIp || '127.0.0.1';
    if (ip === '::1' || ip === '::ffff:127.0.0.1') return '127.0.0.1';
    // If IPv6 provided, keep as-is; octet extractor will handle fallback
    return ip;
}

function extractIpOctet(ip) {
    try {
        if (!ip) return 127;
        // ipv4
        if (ip.includes('.')) {
            const first = parseInt(ip.split('.')[0], 10);
            return Number.isFinite(first) ? first : 127;
        }
        // ipv6 fallback: treat as local-ish
        return 127;
    } catch {
        return 127;
    }
}

function isMobileUserAgent(ua) {
    const s = String(ua || '');
    return /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(s);
}

function passwordStrengthScore(password, email) {
    const pwd = String(password || '');
    const eml = String(email || '').toLowerCase();
    let score = 0;

    // Length (0..40)
    const len = pwd.length;
    if (len >= 8) score += 10;
    if (len >= 10) score += 10;
    if (len >= 12) score += 10;
    if (len >= 16) score += 10;

    // Character variety (0..40)
    const hasLower = /[a-z]/.test(pwd);
    const hasUpper = /[A-Z]/.test(pwd);
    const hasDigit = /[0-9]/.test(pwd);
    const hasSymbol = /[^A-Za-z0-9]/.test(pwd);
    score += (hasLower ? 10 : 0) + (hasUpper ? 10 : 0) + (hasDigit ? 10 : 0) + (hasSymbol ? 10 : 0);

    // Penalties (0..20)
    if (/^(password|123456|12345678|qwerty|letmein|admin|welcome)$/i.test(pwd)) score -= 30;
    if (eml && pwd.toLowerCase().includes(eml.split('@')[0] || '')) score -= 10;
    if (/(\w)\1\1\1/.test(pwd)) score -= 10; // repeated chars
    if (/1234|abcd|qwer/i.test(pwd)) score -= 10;

    // Clamp 0..100
    score = Math.max(0, Math.min(100, score));
    return score;
}

async function scoreRisk(features) {
    // features: { event_type, hour, day_of_week, ip_octet, failures, password_strength, ua_length, is_mobile, account_age_days, mfa_enabled }
    try {
        const res = await axios.post(`${AI_ENGINE_BASE_URL}/score`, features, { timeout: 5000 });
        return res.data; // { risk_score, decision, reasons, explanation, model_version, confidence }
    } catch (e) {
        // Backwards compatible fallback to old endpoint
        try {
            const legacy = await axios.post(`${AI_ENGINE_BASE_URL}/predict-risk`, {
                hour: features.hour,
                failures: features.failures,
                ip_octet: features.ip_octet
            }, { timeout: 3000 });
            const risk_score = legacy.data?.risk_score ?? 0;
            const decision = risk_score >= 90 ? 'deny' : risk_score >= 70 ? 'review' : risk_score >= 50 ? 'mfa' : 'allow';
            return { 
                risk_score, 
                decision, 
                reasons: [],
                explanation: null,
                confidence: 0.5
            };
        } catch (err2) {
            console.error('AI Engine Error:', e.message);
            return { 
                risk_score: 0, 
                decision: 'allow', 
                reasons: [],
                explanation: null,
                confidence: 0.0
            };
        }
    }
}

async function logRiskEvent(features, outcome) {
    try {
        await axios.post(`${AI_ENGINE_BASE_URL}/log-event`, { features, outcome }, { timeout: 2000 });
    } catch {
        // Best-effort; ignore failures
    }
}

// Generate JWT Token
const generateToken = (id) => {
    return jwt.sign({ id }, process.env.JWT_SECRET, {
        expiresIn: '30d'
    });
};

const generateOTP = () => Math.floor(100000 + Math.random() * 900000).toString();

const sendOTPEmail = async (email, otp) => {
    if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) {
        console.log(`\n========================================`);
        console.log(`[OTP FOR ${email}]`);
        console.log(`OTP Code: ${otp}`);
        console.log(`Valid for: 10 minutes`);
        console.log(`========================================\n`);
        return false; // Return false to indicate email was not sent
    }
    try {
        // Support multiple email providers
        const emailService = process.env.EMAIL_SERVICE || 'gmail';
        const emailHost = process.env.EMAIL_HOST;
        const emailPort = process.env.EMAIL_PORT || 587;
        
        let transporterConfig;
        
        if (emailHost) {
            // Custom SMTP configuration
            transporterConfig = {
                host: emailHost,
                port: parseInt(emailPort),
                secure: emailPort == 465, // true for 465, false for other ports
                auth: {
                    user: process.env.EMAIL_USER,
                    pass: process.env.EMAIL_PASS
                }
            };
        } else {
            // Use service-based configuration (Gmail, Outlook, etc.)
            transporterConfig = {
                service: emailService,
                auth: {
                    user: process.env.EMAIL_USER,
                    pass: process.env.EMAIL_PASS
                }
            };
        }
        
        const transporter = nodemailer.createTransport(transporterConfig);
        
        await transporter.sendMail({
            from: process.env.EMAIL_FROM || process.env.EMAIL_USER,
            to: email,
            subject: 'Verification OTP - AI Auth System',
            html: `
                <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
                    <h2 style="color: #4F46E5;">Email Verification</h2>
                    <p>Your OTP code for account verification is:</p>
                    <div style="background-color: #F3F4F6; padding: 20px; text-align: center; margin: 20px 0; border-radius: 8px;">
                        <h1 style="color: #4F46E5; font-size: 32px; letter-spacing: 5px; margin: 0;">${otp}</h1>
                    </div>
                    <p style="color: #6B7280; font-size: 14px;">This code is valid for 10 minutes.</p>
                    <p style="color: #6B7280; font-size: 14px;">If you didn't request this, please ignore this email.</p>
                </div>
            `,
            text: `Your OTP code is: ${otp}\n\nThis code is valid for 10 minutes.\n\nIf you didn't request this, please ignore this email.`
        });
        
        console.log(`✓ OTP email sent successfully to ${email}`);
        return true; // Return true to indicate email was sent
    } catch (error) {
        console.error('✗ Error sending email:', error.message);
        console.log(`\n========================================`);
        console.log(`[OTP FOR ${email} - Email failed, use this:]`);
        console.log(`OTP Code: ${otp}`);
        console.log(`Valid for: 10 minutes`);
        console.log(`========================================\n`);
        return false;
    }
};

// Deprecated: kept for compatibility with earlier code paths
const analyzeLoginRisk = async (ip, userAgent, failures) => {
    const now = new Date();
    const features = {
        event_type: 'login',
        hour: now.getHours(),
        day_of_week: now.getDay(),
        ip_octet: extractIpOctet(ip),
        failures: failures || 0,
        password_strength: 50,
        ua_length: String(userAgent || '').length,
        is_mobile: isMobileUserAgent(userAgent) ? 1 : 0,
        account_age_days: 0,
        mfa_enabled: 0
    };
    const scored = await scoreRisk(features);
    return { is_anomaly: scored.decision !== 'allow', risk_score: scored.risk_score, raw_score: null };
};

exports.register = async (req, res) => {
    try {
        const { email, password } = req.body;
        const userExists = await User.findOne({ email });
        if (userExists) return res.status(400).json({ message: 'User already exists' });

        // Password strength gating (do not send raw password to AI)
        const pwdScore = passwordStrengthScore(password, email);
        if (pwdScore < 25) {
            return res.status(400).json({
                message: 'Password is too weak',
                passwordStrength: pwdScore,
                hint: 'Use 12+ chars with upper/lowercase, numbers, and symbols.'
            });
        }

        const now = new Date();
        const ip = normalizeIp(req.ip || req.connection?.remoteAddress);
        const ua = req.headers['user-agent'] || '';
        const features = {
            event_type: 'signup',
            hour: now.getHours(),
            day_of_week: now.getDay(),
            ip_octet: extractIpOctet(ip),
            failures: 0,
            password_strength: pwdScore,
            ua_length: String(ua).length,
            is_mobile: isMobileUserAgent(ua) ? 1 : 0,
            account_age_days: 0,
            mfa_enabled: 0
        };

        const scored = await scoreRisk(features);
        
        // Handle signup decisions
        if (scored.decision === 'deny') {
            // Auto-reject extreme cases
            await logAuditEvent({
                eventType: 'signup',
                email,
                ipAddress: ip,
                userAgent: ua,
                riskScore: scored.risk_score,
                riskDecision: 'deny',
                riskReasons: scored.reasons || [],
                riskExplanation: scored.explanation,
                success: false,
                failureReason: 'Auto-blocked due to extreme risk'
            });
            await logRiskEvent(features, 'deny');
            return res.status(403).json({
                message: 'Signup blocked due to extreme risk. Please use a stronger password and try again.',
                risk: scored,
                explanation: scored.explanation
            });
        }

        if (scored.decision === 'review') {
            // Manual review required
            await logAuditEvent({
                eventType: 'signup',
                email,
                ipAddress: ip,
                userAgent: ua,
                riskScore: scored.risk_score,
                riskDecision: 'review',
                riskReasons: scored.reasons || [],
                riskExplanation: scored.explanation,
                success: false,
                failureReason: 'Pending manual review'
            });
            await logRiskEvent(features, 'review');
            return res.status(202).json({
                message: 'Signup requires manual review. An administrator will review your request shortly.',
                risk: scored,
                explanation: scored.explanation,
                reviewRequired: true
            });
        }

        const otp = generateOTP();
        const otpExpires = Date.now() + 10 * 60 * 1000;

        const user = await User.create({
            email,
            password,
            otp,
            otpExpires,
            lastRiskScore: scored.risk_score,
            lastRiskDecision: scored.decision,
            lastRiskReasons: scored.reasons || [],
            lastRiskAt: new Date(),
            riskExplanation: scored.explanation || null
        });
        const emailSent = await sendOTPEmail(email, otp);

        // Log successful signup
        await logAuditEvent({
            eventType: 'signup',
            userId: user._id,
            email,
            ipAddress: ip,
            userAgent: ua,
            riskScore: scored.risk_score,
            riskDecision: 'allow',
            riskReasons: scored.reasons || [],
            riskExplanation: scored.explanation,
            success: true,
            metadata: {
                passwordStrength: pwdScore
            }
        });

        // If email is not configured, return OTP in response for development
        const response = {
            message: emailSent 
                ? 'User registered. Check your email for OTP.' 
                : 'User registered. OTP sent (check console if email not configured).',
            userId: user._id,
            passwordStrength: pwdScore,
            risk: {
                risk_score: scored.risk_score,
                decision: scored.decision,
                reasons: scored.reasons || [],
                explanation: scored.explanation
            }
        };

        // In development, include OTP if email is not configured
        if (!emailSent && process.env.NODE_ENV !== 'production') {
            response.otp = otp;
            response.note = 'Email not configured. Use this OTP to verify your account.';
        }

        await logRiskEvent(features, 'allow');
        res.status(201).json(response);
    } catch (error) {
        res.status(500).json({ message: 'Server Error', error: error.message });
    }
};

exports.verifyEmail = async (req, res) => {
    try {
        const { email, otp } = req.body;
        const user = await User.findOne({ email });
        if (!user) return res.status(400).json({ message: 'User not found' });
        if (user.isVerified) return res.status(200).json({ message: 'Already verified' });
        if (user.otp !== otp || user.otpExpires < Date.now()) return res.status(400).json({ message: 'Invalid OTP' });

        user.isVerified = true;
        user.otp = undefined;
        user.otpExpires = undefined;
        await user.save();

        const token = generateToken(user._id);
        res.cookie('token', token, { 
            httpOnly: true, 
            secure: process.env.NODE_ENV === 'production',
            sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
            maxAge: 30 * 24 * 60 * 60 * 1000 // 30 days
        });
        res.json({ message: 'Verified', token, user: { id: user._id, email: user.email, isVerified: true } });
    } catch (error) {
        res.status(500).json({ message: 'Server Error', error: error.message });
    }
};

exports.login = async (req, res) => {
    try {
        const { email, password, mfaToken } = req.body;
        const user = await User.findOne({ email });

        if (!user) return res.status(400).json({ message: 'Invalid credentials' });
        if (!user.isVerified) return res.status(401).json({ message: 'Verify email first' });
        
        // ADMIN BYPASS: Admins can never be blocked from login
        const isAdmin = user.role === 'admin' || user.role === 'superadmin';
        if (user.isBlocked && !isAdmin) {
            return res.status(403).json({ message: 'Account blocked' });
        }

        if (!user.password) return res.status(400).json({ message: 'Please login with Google' });

        // Track failures per email+ip
        const ip = normalizeIp(req.ip || req.connection?.remoteAddress);
        const ua = req.headers['user-agent'] || '';
        const failures = getFailureCount(email, ip);

        const isMatch = await user.matchPassword(password);
        if (!isMatch) {
            const newFailures = recordFailure(email, ip);

            // Score risk for failed attempt too (so admins can see activity)
            const now = new Date();
            const featuresFail = {
                event_type: 'login',
                hour: now.getHours(),
                day_of_week: now.getDay(),
                ip_octet: extractIpOctet(ip),
                failures: newFailures,
                password_strength: 50,
                ua_length: String(ua).length,
                is_mobile: isMobileUserAgent(ua) ? 1 : 0,
                account_age_days: user.createdAt ? Math.max(0, Math.floor((Date.now() - new Date(user.createdAt).getTime()) / (24 * 60 * 60 * 1000))) : 0,
                mfa_enabled: user.isMfaEnabled ? 1 : 0
            };
            const scoredFail = await scoreRisk(featuresFail);
            user.lastRiskScore = scoredFail.risk_score;
            user.lastRiskDecision = scoredFail.decision;
            user.lastRiskReasons = scoredFail.reasons || [];
            user.lastRiskAt = new Date();
            await user.save();
            await logRiskEvent(featuresFail, 'deny');

            return res.status(400).json({ message: 'Invalid credentials' });
        }

        clearFailures(email, ip);

        // AI Risk Check (enriched) - Still run for logging/admin visibility
        const now = new Date();
        const accountAgeDays = user.createdAt
            ? Math.max(0, Math.floor((Date.now() - new Date(user.createdAt).getTime()) / (24 * 60 * 60 * 1000)))
            : 0;
        const features = {
            event_type: 'login',
            hour: now.getHours(),
            day_of_week: now.getDay(),
            ip_octet: extractIpOctet(ip),
            failures,
            password_strength: 50,
            ua_length: String(ua).length,
            is_mobile: isMobileUserAgent(ua) ? 1 : 0,
            account_age_days: accountAgeDays,
            mfa_enabled: user.isMfaEnabled ? 1 : 0
        };
        const scored = await scoreRisk(features);
        console.log(`[AI RISK] Score: ${scored.risk_score}, Decision: ${scored.decision}${isAdmin ? ' [ADMIN BYPASS]' : ''}`);

        // Device fingerprinting
        const fingerprint = generateFingerprint(req);
        const deviceInfo = parseUserAgent(ua);
        const deviceName = getDeviceName(ua);
        
        // Check/update device fingerprint
        let device = await DeviceFingerprint.findOne({ fingerprint, userId: user._id });
        if (!device) {
            device = new DeviceFingerprint({
                userId: user._id,
                fingerprint,
                deviceName,
                browser: deviceInfo.browser,
                os: deviceInfo.os,
                platform: deviceInfo.platform,
                isMobile: deviceInfo.isMobile,
                ipAddresses: [{
                    ip,
                    firstSeen: new Date(),
                    lastSeen: new Date(),
                    count: 1
                }]
            });
            await device.save();
            user.deviceFingerprints.push(device._id);
        } else {
            device.lastSeen = new Date();
            device.loginCount += 1;
            const ipEntry = device.ipAddresses.find(entry => entry.ip === ip);
            if (ipEntry) {
                ipEntry.lastSeen = new Date();
                ipEntry.count += 1;
            } else {
                device.ipAddresses.push({
                    ip,
                    firstSeen: new Date(),
                    lastSeen: new Date(),
                    count: 1
                });
            }
            await device.save();
        }

        // Persist latest risk snapshot with explanation
        user.lastRiskScore = scored.risk_score;
        user.lastRiskDecision = scored.decision;
        user.lastRiskReasons = scored.reasons || [];
        user.lastRiskAt = new Date();
        user.riskExplanation = scored.explanation || null;
        
        // Update login history (keep last 50)
        if (!user.loginHistory) user.loginHistory = [];
        user.loginHistory.push({
            ipAddress: ip,
            userAgent: ua,
            riskScore: scored.risk_score,
            riskDecision: scored.decision,
            timestamp: new Date(),
            success: true
        });
        if (user.loginHistory.length > 50) {
            user.loginHistory = user.loginHistory.slice(-50);
        }
        
        await user.save();

        // ADMIN BYPASS: Skip all restrictions for admin/superadmin
        if (isAdmin) {
            console.log(`[ADMIN LOGIN] Bypassing all restrictions for ${user.email}`);
            user.lastLogin = Date.now();
            await user.save();

            // Log audit event
            await logAuditEvent({
                eventType: 'login',
                userId: user._id,
                email: user.email,
                ipAddress: ip,
                userAgent: ua,
                riskScore: scored.risk_score,
                riskDecision: 'allow',
                riskReasons: scored.reasons || [],
                riskExplanation: scored.explanation,
                success: true
            });

            const token = generateToken(user._id);
            res.cookie('token', token, { 
                httpOnly: true, 
                secure: process.env.NODE_ENV === 'production',
                sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
                maxAge: 30 * 24 * 60 * 60 * 1000 // 30 days
            });
            await logRiskEvent(features, 'allow');
            return res.json({
                message: 'Logged in',
                token,
                user: {
                    id: user._id,
                    email: user.email,
                    isMfaEnabled: user.isMfaEnabled,
                    role: user.role,
                    lastRiskScore: user.lastRiskScore,
                    lastRiskDecision: user.lastRiskDecision,
                    lastRiskReasons: user.lastRiskReasons,
                    riskExplanation: user.riskExplanation
                }
            });
        }

        // Hybrid Decision System - Only applies to non-admin users
        // Auto-deny: Only for extreme cases (>= 90)
        if (scored.decision === 'deny') {
            await logAuditEvent({
                eventType: 'login',
                userId: user._id,
                email: user.email,
                ipAddress: ip,
                userAgent: ua,
                riskScore: scored.risk_score,
                riskDecision: 'deny',
                riskReasons: scored.reasons || [],
                riskExplanation: scored.explanation,
                success: false,
                failureReason: 'Auto-blocked due to extreme risk'
            });
            await logRiskEvent(features, 'deny');
            return res.status(403).json({ 
                message: 'Login blocked due to extreme risk. Please contact support.',
                risk: scored,
                explanation: scored.explanation
            });
        }

        // Manual Review: High risk (70-89) - Queue for admin review
        if (scored.decision === 'review') {
            user.suspiciousActivityCount = (user.suspiciousActivityCount || 0) + 1;
            user.lastSuspiciousActivity = new Date();
            await user.save();

            await logAuditEvent({
                eventType: 'login',
                userId: user._id,
                email: user.email,
                ipAddress: ip,
                userAgent: ua,
                riskScore: scored.risk_score,
                riskDecision: 'review',
                riskReasons: scored.reasons || [],
                riskExplanation: scored.explanation,
                success: false,
                failureReason: 'Pending manual review'
            });
            await logRiskEvent(features, 'review');
            
            return res.status(202).json({
                message: 'Login requires manual review due to high risk. An administrator will review your request shortly.',
                risk: scored,
                explanation: scored.explanation,
                reviewRequired: true
            });
        }

        // MFA Required: Medium-high risk (50-69) or user has MFA enabled
        if (scored.decision === 'mfa' || user.isMfaEnabled) {
            if (!mfaToken) {
                await logAuditEvent({
                    eventType: 'login',
                    userId: user._id,
                    email: user.email,
                    ipAddress: ip,
                    userAgent: ua,
                    riskScore: scored.risk_score,
                    riskDecision: 'mfa',
                    riskReasons: scored.reasons || [],
                    riskExplanation: scored.explanation,
                    success: false,
                    failureReason: 'MFA token required'
                });
                await logRiskEvent(features, 'mfa');
                return res.status(200).json({
                    message: 'MFA Required',
                    mfaRequired: true,
                    email: user.email,
                    reason: scored.reasons?.length ? scored.reasons.join(', ') : 'Policy',
                    risk: scored,
                    explanation: scored.explanation
                });
            }
            const verified = speakeasy.totp.verify({
                secret: user.mfaSecret,
                encoding: 'base32',
                token: mfaToken
            });
            if (!verified) {
                await logAuditEvent({
                    eventType: 'login',
                    userId: user._id,
                    email: user.email,
                    ipAddress: ip,
                    userAgent: ua,
                    riskScore: scored.risk_score,
                    riskDecision: 'deny',
                    riskReasons: [...(scored.reasons || []), 'invalid_mfa_token'],
                    success: false,
                    failureReason: 'Invalid MFA token'
                });
                await logRiskEvent(features, 'deny');
                return res.status(400).json({ message: 'Invalid MFA Token' });
            }
        }

        user.lastLogin = Date.now();
        await user.save();

        // Log successful login
        await logAuditEvent({
            eventType: 'login',
            userId: user._id,
            email: user.email,
            ipAddress: ip,
            userAgent: ua,
            riskScore: scored.risk_score,
            riskDecision: 'allow',
            riskReasons: scored.reasons || [],
            riskExplanation: scored.explanation,
            success: true,
            metadata: {
                deviceFingerprint: fingerprint,
                deviceInfo: deviceInfo
            }
        });

        const token = generateToken(user._id);
        res.cookie('token', token, { 
            httpOnly: true, 
            secure: process.env.NODE_ENV === 'production',
            sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
            maxAge: 30 * 24 * 60 * 60 * 1000 // 30 days
        });
        await logRiskEvent(features, 'allow');
        res.json({
            message: 'Logged in',
            token,
            user: {
                id: user._id,
                email: user.email,
                isMfaEnabled: user.isMfaEnabled,
                role: user.role,
                lastRiskScore: user.lastRiskScore,
                lastRiskDecision: user.lastRiskDecision,
                lastRiskReasons: user.lastRiskReasons,
                riskExplanation: user.riskExplanation
            }
        });

    } catch (error) {
        res.status(500).json({ message: 'Server Error', error: error.message });
    }
};

exports.logout = (req, res) => {
    res.cookie('token', '', { 
        expires: new Date(0),
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax'
    });
    res.json({ message: 'Logged out' });
};

exports.googleCallback = (req, res) => {
    const token = generateToken(req.user._id);
    res.cookie('token', token, { 
        httpOnly: true, 
        secure: process.env.NODE_ENV === 'production',
        sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
        maxAge: 30 * 24 * 60 * 60 * 1000 // 30 days
    });
    res.redirect('http://localhost:5173/dashboard');
};

exports.setupMFA = async (req, res) => {
    try {
        const user = await User.findById(req.user._id);
        if (!user) return res.status(404).json({ message: 'User not found' });
        
        const secret = speakeasy.generateSecret({ name: `AI-Auth (${user.email})` });
        user.mfaSecret = secret.base32;
        await user.save();

        QRCode.toDataURL(secret.otpauth_url, (err, data_url) => {
            if (err) return res.status(500).json({ message: 'QR gen error' });
            res.json({ secret: secret.base32, qrCode: data_url });
        });
    } catch (err) {
        res.status(500).json({ message: 'Server Error', error: err.message });
    }
};

exports.enableMFA = async (req, res) => {
    try {
        const { token } = req.body;
        const user = await User.findById(req.user._id);
        if (!user) return res.status(404).json({ message: 'User not found' });
        if (!user.mfaSecret) return res.status(400).json({ message: 'MFA not set up. Please set up MFA first.' });
        
        const verified = speakeasy.totp.verify({
            secret: user.mfaSecret,
            encoding: 'base32',
            token: token
        });

        if (verified) {
            user.isMfaEnabled = true;
            await user.save();
            res.json({ message: 'MFA Enabled Successfully' });
        } else {
            res.status(400).json({ message: 'Invalid Token' });
        }
    } catch (err) {
        res.status(500).json({ message: 'Server Error', error: err.message });
    }
};

exports.getMe = async (req, res) => {
    try {
        const user = await User.findById(req.user._id).select('-password -mfaSecret -otp');
        if (!user) {
            return res.status(404).json({ message: 'User not found' });
        }
        res.json({
            id: user._id,
            email: user.email,
            role: user.role,
            isVerified: user.isVerified,
            isBlocked: user.isBlocked,
            isMfaEnabled: user.isMfaEnabled,
            lastLogin: user.lastLogin,
            lastRiskScore: user.lastRiskScore,
            lastRiskDecision: user.lastRiskDecision,
            lastRiskReasons: user.lastRiskReasons,
            lastRiskAt: user.lastRiskAt,
            createdAt: user.createdAt
        });
    } catch (error) {
        res.status(500).json({ message: 'Server Error', error: error.message });
    }
};
