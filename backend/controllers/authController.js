const User = require('../models/User');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const nodemailer = require('nodemailer');
const speakeasy = require('speakeasy');
const QRCode = require('qrcode');
const axios = require('axios'); // Needed for AI call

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

// Start AI Risk Analysis
const analyzeLoginRisk = async (ip, userAgent, failures) => {
    try {
        // Mock data extraction:
        // Hour: from current time
        // Failures: passed in
        // IP: simplistic octet extraction (or mock)

        const hour = new Date().getHours();
        const ip_octet = parseInt(ip.split('.')[0]) || 192; // Default to 192 if parsing fails

        const response = await axios.post('http://localhost:8000/predict-risk', {
            hour,
            failures,
            ip_octet
        });

        return response.data; // { is_anomaly, risk_score, raw_score }
    } catch (error) {
        console.error('AI Engine Error:', error.message);
        return { is_anomaly: false, risk_score: 0 }; // Fallback to safe
    }
};

exports.register = async (req, res) => {
    try {
        const { email, password } = req.body;
        const userExists = await User.findOne({ email });
        if (userExists) return res.status(400).json({ message: 'User already exists' });

        const otp = generateOTP();
        const otpExpires = Date.now() + 10 * 60 * 1000;

        const user = await User.create({ email, password, otp, otpExpires });
        const emailSent = await sendOTPEmail(email, otp);

        // If email is not configured, return OTP in response for development
        const response = {
            message: emailSent 
                ? 'User registered. Check your email for OTP.' 
                : 'User registered. OTP sent (check console if email not configured).',
            userId: user._id
        };

        // In development, include OTP if email is not configured
        if (!emailSent && process.env.NODE_ENV !== 'production') {
            response.otp = otp;
            response.note = 'Email not configured. Use this OTP to verify your account.';
        }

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

        // AI Risk Check
        // In real app, we track login failures in DB/Redis. 
        // For now, we mock failures = 0 unless user doesn't exist (but we can't track that easily without DB)
        // Let's assume passed validation = 0 failures.
        // req.ip might be ::1 (IPv6 localhost), so we handle it.
        let ip = req.ip || req.connection.remoteAddress || '127.0.0.1';
        if (ip === '::1' || ip === '::ffff:127.0.0.1') {
            ip = '127.0.0.1';
        }
        const riskAnalysis = await analyzeLoginRisk(ip, req.headers['user-agent'] || '', 0);
        console.log(`[AI RISK] Score: ${riskAnalysis.risk_score}, Anomalous: ${riskAnalysis.is_anomaly}`);


        if (!user) return res.status(400).json({ message: 'Invalid credentials' });
        if (!user.isVerified) return res.status(401).json({ message: 'Verify email first' });
        if (user.isBlocked) return res.status(403).json({ message: 'Account blocked' });

        if (!user.password) return res.status(400).json({ message: 'Please login with Google' });

        const isMatch = await user.matchPassword(password);
        if (!isMatch) return res.status(400).json({ message: 'Invalid credentials' });

        // Adaptive MFA Policy:
        // If Risk > 70 OR User has MFA enabled -> Require MFA
        const isHighRisk = riskAnalysis.risk_score > 70;

        if (user.isMfaEnabled || isHighRisk) {
            if (!mfaToken) {
                // If high risk and NO MFA setup, we might block or force email OTP.
                // For simplicity here: if high risk but not enabled, we just Log it or trigger "MFA Required" (which might fail if they don't have it).
                // Better UX: If High Risk and no MFA, trigger Email OTP fallback.

                if (isHighRisk && !user.isMfaEnabled) {
                    return res.status(403).json({ message: 'High Risk Login Detected. Access Denied (MFA not set).' });
                }

                return res.status(200).json({
                    message: 'MFA Required',
                    mfaRequired: true,
                    email: user.email,
                    reason: isHighRisk ? 'High Risk Detected' : 'Policy'
                });
            }
            // Verify MFA
            const verified = speakeasy.totp.verify({
                secret: user.mfaSecret,
                encoding: 'base32',
                token: mfaToken
            });
            if (!verified) return res.status(400).json({ message: 'Invalid MFA Token' });
        }

        user.lastLogin = Date.now();
        await user.save();

        const token = generateToken(user._id);
        res.cookie('token', token, { 
            httpOnly: true, 
            secure: process.env.NODE_ENV === 'production',
            sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
            maxAge: 30 * 24 * 60 * 60 * 1000 // 30 days
        });
        res.json({ message: 'Logged in', token, user: { id: user._id, email: user.email, isMfaEnabled: user.isMfaEnabled, role: user.role } });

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
            createdAt: user.createdAt
        });
    } catch (error) {
        res.status(500).json({ message: 'Server Error', error: error.message });
    }
};
