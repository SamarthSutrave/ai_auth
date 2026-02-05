const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema({
    email: {
        type: String,
        required: true,
        unique: true,
        match: [/.+\@.+\..+/, 'Please fill a valid email address']
    },
    name: {
        type: String,
        required: false
    },
    password: {
        type: String,
        required: function () { return !this.googleId; }
    },
    googleId: {
        type: String,
        unique: true,
        sparse: true
    },
    role: {
        type: String,
        enum: ['user', 'admin', 'superadmin'],
        default: 'user'
    },
    isBlocked: {
        type: Boolean,
        default: false
    },
    isVerified: {
        type: Boolean,
        default: false
    },
    isMfaEnabled: {
        type: Boolean,
        default: false
    },
    mfaSecret: {
        type: String
    },
    otp: {
        type: String
    },
    otpExpires: {
        type: Date
    },
    lastLogin: {
        type: Date
    },
    lastRiskScore: {
        type: Number
    },
    lastRiskDecision: {
        type: String,
        enum: ['allow', 'mfa', 'review', 'deny']
    },
    riskExplanation: {
        type: mongoose.Schema.Types.Mixed,
        required: false
    },
    loginHistory: [{
        ipAddress: String,
        userAgent: String,
        riskScore: Number,
        riskDecision: String,
        timestamp: Date,
        success: Boolean
    }],
    deviceFingerprints: [{
        type: mongoose.Schema.Types.ObjectId,
        ref: 'DeviceFingerprint'
    }],
    suspiciousActivityCount: {
        type: Number,
        default: 0
    },
    lastSuspiciousActivity: {
        type: Date,
        required: false
    },
    lastRiskReasons: {
        type: [String],
        default: []
    },
    lastRiskAt: {
        type: Date
    },
    createdAt: {
        type: Date,
        default: Date.now
    }
});

// Hash password before saving
userSchema.pre('save', async function (next) {
    if (!this.isModified('password')) {
        next();
    }
    if (this.password) {
        const salt = await bcrypt.genSalt(10);
        this.password = await bcrypt.hash(this.password, salt);
    }
    next();
});

// Match password
userSchema.methods.matchPassword = async function (enteredPassword) {
    if (!this.password) return false;
    return await bcrypt.compare(enteredPassword, this.password);
};

module.exports = mongoose.model('User', userSchema);
