const mongoose = require('mongoose');

const deviceFingerprintSchema = new mongoose.Schema({
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true,
        index: true
    },
    fingerprint: {
        type: String,
        required: true,
        unique: true,
        index: true
    },
    deviceName: {
        type: String,
        required: false
    },
    browser: {
        type: String,
        required: false
    },
    os: {
        type: String,
        required: false
    },
    platform: {
        type: String,
        required: false
    },
    isMobile: {
        type: Boolean,
        default: false
    },
    isTrusted: {
        type: Boolean,
        default: false
    },
    firstSeen: {
        type: Date,
        default: Date.now
    },
    lastSeen: {
        type: Date,
        default: Date.now
    },
    loginCount: {
        type: Number,
        default: 0
    },
    ipAddresses: [{
        ip: String,
        firstSeen: Date,
        lastSeen: Date,
        count: Number
    }],
    metadata: {
        type: mongoose.Schema.Types.Mixed,
        default: {}
    }
}, {
    timestamps: true
});

deviceFingerprintSchema.index({ userId: 1, isTrusted: 1 });
deviceFingerprintSchema.index({ fingerprint: 1 });

module.exports = mongoose.model('DeviceFingerprint', deviceFingerprintSchema);
