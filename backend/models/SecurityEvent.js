const mongoose = require('mongoose');

const securityEventSchema = new mongoose.Schema({
    severity: {
        type: String,
        enum: ['low', 'medium', 'high', 'critical'],
        required: true,
        index: true
    },
    eventType: {
         type: String,
         enum: ['brute_force', 'suspicious_ip', 'unusual_activity', 'account_takeover_attempt',
             'data_breach_attempt', 'malicious_pattern', 'anomaly_detected', 'fingerprint_conflict'],
        required: true
    },
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: false
    },
    email: {
        type: String,
        required: false
    },
    ipAddress: {
        type: String,
        required: true,
        index: true
    },
    userAgent: {
        type: String,
        required: false
    },
    description: {
        type: String,
        required: true
    },
    riskScore: {
        type: Number,
        required: false
    },
    actionTaken: {
        type: String,
        enum: ['none', 'blocked', 'mfa_required', 'account_locked', 'admin_notified'],
        default: 'none'
    },
    resolved: {
        type: Boolean,
        default: false
    },
    resolvedAt: {
        type: Date,
        required: false
    },
    resolvedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: false
    },
    metadata: {
        type: mongoose.Schema.Types.Mixed,
        default: {}
    },
    createdAt: {
        type: Date,
        default: Date.now,
        index: true
    }
}, {
    timestamps: true
});

// Indexes
securityEventSchema.index({ severity: 1, createdAt: -1 });
securityEventSchema.index({ resolved: 1 });
securityEventSchema.index({ ipAddress: 1, createdAt: -1 });

module.exports = mongoose.model('SecurityEvent', securityEventSchema);
