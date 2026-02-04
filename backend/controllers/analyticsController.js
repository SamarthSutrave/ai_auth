const AuditLog = require('../models/AuditLog');
const SecurityEvent = require('../models/SecurityEvent');
const User = require('../models/User');
const DeviceFingerprint = require('../models/DeviceFingerprint');

/**
 * Get comprehensive security analytics
 */
exports.getSecurityAnalytics = async (req, res) => {
    try {
        const now = new Date();
        const last24h = new Date(now - 24 * 60 * 60 * 1000);
        const last7d = new Date(now - 7 * 24 * 60 * 60 * 1000);
        const last30d = new Date(now - 30 * 24 * 60 * 60 * 1000);

        // Login statistics
        const totalLogins = await AuditLog.countDocuments({ eventType: 'login', success: true });
        const failedLogins = await AuditLog.countDocuments({ eventType: 'login', success: false });
        const logins24h = await AuditLog.countDocuments({ 
            eventType: 'login', 
            success: true, 
            createdAt: { $gte: last24h } 
        });
        const logins7d = await AuditLog.countDocuments({ 
            eventType: 'login', 
            success: true, 
            createdAt: { $gte: last7d } 
        });

        // Risk score distribution
        const riskDistribution = await AuditLog.aggregate([
            {
                $match: { riskScore: { $exists: true } }
            },
            {
                $group: {
                    _id: {
                        $switch: {
                            branches: [
                                { case: { $lt: ['$riskScore', 20] }, then: 'low' },
                                { case: { $lt: ['$riskScore', 40] }, then: 'low-medium' },
                                { case: { $lt: ['$riskScore', 60] }, then: 'medium' },
                                { case: { $lt: ['$riskScore', 80] }, then: 'high' },
                                { case: { $gte: ['$riskScore', 80] }, then: 'critical' }
                            ],
                            default: 'unknown'
                        }
                    },
                    count: { $sum: 1 },
                    avgRisk: { $avg: '$riskScore' }
                }
            }
        ]);

        // Decision breakdown
        const decisionBreakdown = await AuditLog.aggregate([
            {
                $match: { riskDecision: { $exists: true } }
            },
            {
                $group: {
                    _id: '$riskDecision',
                    count: { $sum: 1 }
                }
            }
        ]);

        // Security events by severity
        const securityEvents = await SecurityEvent.aggregate([
            {
                $group: {
                    _id: '$severity',
                    count: { $sum: 1 },
                    resolved: {
                        $sum: { $cond: ['$resolved', 1, 0] }
                    }
                }
            }
        ]);

        // Top risk factors
        const topRiskFactors = await AuditLog.aggregate([
            {
                $match: { riskReasons: { $exists: true, $ne: [] } }
            },
            {
                $unwind: '$riskReasons'
            },
            {
                $group: {
                    _id: '$riskReasons',
                    count: { $sum: 1 }
                }
            },
            {
                $sort: { count: -1 }
            },
            {
                $limit: 10
            }
        ]);

        // Hourly login pattern
        const hourlyPattern = await AuditLog.aggregate([
            {
                $match: { 
                    eventType: 'login',
                    createdAt: { $gte: last7d }
                }
            },
            {
                $group: {
                    _id: { $hour: '$createdAt' },
                    count: { $sum: 1 },
                    avgRisk: { $avg: '$riskScore' }
                }
            },
            {
                $sort: { _id: 1 }
            }
        ]);

        // IP address analysis
        const topIPs = await AuditLog.aggregate([
            {
                $match: { 
                    ipAddress: { $exists: true },
                    createdAt: { $gte: last7d }
                }
            },
            {
                $group: {
                    _id: '$ipAddress',
                    count: { $sum: 1 },
                    avgRisk: { $avg: '$riskScore' },
                    uniqueUsers: { $addToSet: '$userId' }
                }
            },
            {
                $project: {
                    ipAddress: '$_id',
                    count: 1,
                    avgRisk: { $ifNull: ['$avgRisk', 0] },
                    uniqueUsers: { $size: '$uniqueUsers' }
                }
            },
            {
                $sort: { count: -1 }
            },
            {
                $limit: 20
            }
        ]);

        // Device fingerprint statistics
        const deviceStats = await DeviceFingerprint.aggregate([
            {
                $group: {
                    _id: null,
                    totalDevices: { $sum: 1 },
                    trustedDevices: {
                        $sum: { $cond: ['$isTrusted', 1, 0] }
                    },
                    mobileDevices: {
                        $sum: { $cond: ['$isMobile', 1, 0] }
                    }
                }
            }
        ]);

        res.json({
            overview: {
                totalLogins,
                failedLogins,
                logins24h,
                logins7d,
                successRate: totalLogins > 0 ? ((totalLogins / (totalLogins + failedLogins)) * 100).toFixed(2) : 0
            },
            riskDistribution: riskDistribution.map(r => ({
                level: r._id,
                count: r.count,
                avgRisk: r.avgRisk ? r.avgRisk.toFixed(2) : 0
            })),
            decisionBreakdown: decisionBreakdown.map(d => ({
                decision: d._id,
                count: d.count
            })),
            securityEvents: securityEvents.map(e => ({
                severity: e._id,
                total: e.count,
                resolved: e.resolved,
                unresolved: e.count - e.resolved
            })),
            topRiskFactors: topRiskFactors.map(f => ({
                factor: f._id,
                occurrences: f.count
            })),
            hourlyPattern: hourlyPattern.map(h => ({
                hour: h._id,
                logins: h.count,
                avgRisk: h.avgRisk ? h.avgRisk.toFixed(2) : 0
            })),
            topIPs: topIPs.map(ip => ({
                ipAddress: ip.ipAddress,
                loginAttempts: ip.count,
                avgRisk: ip.avgRisk.toFixed(2),
                uniqueUsers: ip.uniqueUsers
            })),
            deviceStats: deviceStats[0] || {
                totalDevices: 0,
                trustedDevices: 0,
                mobileDevices: 0
            }
        });
    } catch (error) {
        res.status(500).json({ message: 'Server Error', error: error.message });
    }
};

/**
 * Get pending review requests
 */
exports.getPendingReviews = async (req, res) => {
    try {
        const pendingReviews = await AuditLog.find({
            riskDecision: 'review',
            success: false
        })
        .populate('userId', 'email role')
        .sort({ createdAt: -1 })
        .limit(100);

        res.json(pendingReviews);
    } catch (error) {
        res.status(500).json({ message: 'Server Error', error: error.message });
    }
};

/**
 * Approve or reject review request
 */
exports.handleReview = async (req, res) => {
    try {
        const { reviewId, action } = req.body; // action: 'approve' or 'reject'
        
        if (!['approve', 'reject'].includes(action)) {
            return res.status(400).json({ message: 'Invalid action. Use "approve" or "reject"' });
        }

        const review = await AuditLog.findById(reviewId);
        if (!review) {
            return res.status(404).json({ message: 'Review not found' });
        }

        if (action === 'approve') {
            // Create a new audit log entry for approved login
            const approvedLog = new AuditLog({
                ...review.toObject(),
                _id: undefined,
                riskDecision: 'allow',
                success: true,
                adminId: req.user._id,
                metadata: {
                    ...review.metadata,
                    approvedBy: req.user.email,
                    approvedAt: new Date()
                }
            });
            await approvedLog.save();

            review.metadata = {
                ...review.metadata,
                resolved: true,
                resolvedBy: req.user._id,
                resolvedAt: new Date(),
                action: 'approved'
            };
            await review.save();

            res.json({ message: 'Review approved', review: approvedLog });
        } else {
            review.metadata = {
                ...review.metadata,
                resolved: true,
                resolvedBy: req.user._id,
                resolvedAt: new Date(),
                action: 'rejected'
            };
            await review.save();

            res.json({ message: 'Review rejected', review });
        }
    } catch (error) {
        res.status(500).json({ message: 'Server Error', error: error.message });
    }
};

/**
 * Get security events
 */
exports.getSecurityEvents = async (req, res) => {
    try {
        const { severity, resolved, limit = 100 } = req.query;
        
        const query = {};
        if (severity) query.severity = severity;
        if (resolved !== undefined) query.resolved = resolved === 'true';

        const events = await SecurityEvent.find(query)
            .populate('userId', 'email role')
            .populate('resolvedBy', 'email')
            .sort({ createdAt: -1 })
            .limit(parseInt(limit));

        res.json(events);
    } catch (error) {
        res.status(500).json({ message: 'Server Error', error: error.message });
    }
};

/**
 * Resolve security event
 */
exports.resolveSecurityEvent = async (req, res) => {
    try {
        const { eventId } = req.params;
        
        const event = await SecurityEvent.findById(eventId);
        if (!event) {
            return res.status(404).json({ message: 'Event not found' });
        }

        event.resolved = true;
        event.resolvedAt = new Date();
        event.resolvedBy = req.user._id;
        await event.save();

        res.json({ message: 'Security event resolved', event });
    } catch (error) {
        res.status(500).json({ message: 'Server Error', error: error.message });
    }
};

/**
 * Get user risk profile
 */
exports.getUserRiskProfile = async (req, res) => {
    try {
        const { userId } = req.params;
        
        const user = await User.findById(userId).select('-password -mfaSecret');
        if (!user) {
            return res.status(404).json({ message: 'User not found' });
        }

        const auditLogs = await AuditLog.find({ userId })
            .sort({ createdAt: -1 })
            .limit(50);

        const securityEvents = await SecurityEvent.find({ userId })
            .sort({ createdAt: -1 })
            .limit(20);

        const devices = await DeviceFingerprint.find({ userId });

        res.json({
            user: {
                id: user._id,
                email: user.email,
                role: user.role,
                lastRiskScore: user.lastRiskScore,
                lastRiskDecision: user.lastRiskDecision,
                lastRiskReasons: user.lastRiskReasons,
                riskExplanation: user.riskExplanation,
                suspiciousActivityCount: user.suspiciousActivityCount,
                lastSuspiciousActivity: user.lastSuspiciousActivity,
                loginHistory: user.loginHistory?.slice(-20) || []
            },
            auditLogs,
            securityEvents,
            devices: devices.map(d => ({
                id: d._id,
                deviceName: d.deviceName,
                browser: d.browser,
                os: d.os,
                isTrusted: d.isTrusted,
                isMobile: d.isMobile,
                firstSeen: d.firstSeen,
                lastSeen: d.lastSeen,
                loginCount: d.loginCount,
                ipAddresses: d.ipAddresses
            }))
        });
    } catch (error) {
        res.status(500).json({ message: 'Server Error', error: error.message });
    }
};
