const mongoose = require('mongoose');

const auditLogSchema = new mongoose.Schema({
    eventType: {
        type: String,
        enum: ['login', 'signup', 'logout', 'password_change', 'mfa_enabled', 'mfa_disabled', 
               'account_blocked', 'account_unblocked', 'role_changed', 'admin_action'],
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
        required: false
    },
    userAgent: {
        type: String,
        required: false
    },
    riskScore: {
        type: Number,
        required: false
    },
    riskDecision: {
        type: String,
        enum: ['allow', 'mfa', 'review', 'deny'],
        required: false
    },
    riskReasons: {
        type: [String],
        default: []
    },
    riskExplanation: {
        type: mongoose.Schema.Types.Mixed,
        required: false
    },
    success: {
        type: Boolean,
        default: true
    },
    failureReason: {
        type: String,
        required: false
    },
    metadata: {
        type: mongoose.Schema.Types.Mixed,
        default: {}
    },
    adminId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: false
    },
    createdAt: {
        type: Date,
        default: Date.now,
        index: true
    }
}, {
    timestamps: true
});

// Indexes for efficient querying
auditLogSchema.index({ userId: 1, createdAt: -1 });
auditLogSchema.index({ eventType: 1, createdAt: -1 });
auditLogSchema.index({ riskScore: 1 });
auditLogSchema.index({ ipAddress: 1 });

module.exports = mongoose.model('AuditLog', auditLogSchema);
