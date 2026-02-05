const AuditLog = require('../models/AuditLog');
const SecurityEvent = require('../models/SecurityEvent');

/**
 * Log audit event
 */
async function logAuditEvent(eventData) {
    try {
        const auditLog = new AuditLog({
            eventType: eventData.eventType,
            userId: eventData.userId,
            email: eventData.email,
            ipAddress: eventData.ipAddress,
            userAgent: eventData.userAgent,
            riskScore: eventData.riskScore,
            riskDecision: eventData.riskDecision,
            riskReasons: eventData.riskReasons || [],
            riskExplanation: eventData.riskExplanation,
            success: eventData.success !== false,
            failureReason: eventData.failureReason,
            // Strip sensitive fields from metadata before saving
            metadata: sanitizeMetadata(eventData.metadata || {}),
            adminId: eventData.adminId
        });
        
        await auditLog.save();
        
        // Create security event if high risk
        if (eventData.riskScore >= 70 || eventData.riskDecision === 'deny' || eventData.riskDecision === 'review') {
            await createSecurityEvent({
                severity: eventData.riskScore >= 90 ? 'critical' : eventData.riskScore >= 80 ? 'high' : 'medium',
                eventType: determineSecurityEventType(eventData),
                userId: eventData.userId,
                email: eventData.email,
                ipAddress: eventData.ipAddress,
                userAgent: eventData.userAgent,
                description: generateSecurityDescription(eventData),
                riskScore: eventData.riskScore,
                actionTaken: eventData.riskDecision === 'deny' ? 'blocked' : 
                           eventData.riskDecision === 'mfa' ? 'mfa_required' : 'admin_notified',
                metadata: sanitizeMetadata(eventData.metadata || {})
            });
        }
        
        return auditLog;
    } catch (error) {
        // Fail-safe: do not throw from logger
        console.error('Error logging audit event:', error);
        return null;
    }
}

function sanitizeMetadata(metadata) {
    const copy = { ...metadata };
    // Remove or mask known sensitive keys
    if (copy.password) delete copy.password;
    if (copy.rawPassword) delete copy.rawPassword;
    if (copy.otp) delete copy.otp;
    if (copy.authorization) delete copy.authorization;
    return copy;
}

/**
 * Create security event
 */
async function createSecurityEvent(eventData) {
    try {
        const securityEvent = new SecurityEvent({
            severity: eventData.severity,
            eventType: eventData.eventType,
            userId: eventData.userId,
            email: eventData.email,
            ipAddress: eventData.ipAddress,
            userAgent: eventData.userAgent,
            description: eventData.description,
            riskScore: eventData.riskScore,
            actionTaken: eventData.actionTaken || 'none',
            metadata: eventData.metadata || {}
        });
        
        await securityEvent.save();
        return securityEvent;
    } catch (error) {
        console.error('Error creating security event:', error);
        return null;
    }
}

/**
 * Determine security event type from audit data
 */
function determineSecurityEventType(eventData) {
    if (eventData.riskReasons?.includes('many_recent_failures')) {
        return 'brute_force';
    }
    if (eventData.riskReasons?.includes('unusual_ip_range')) {
        return 'suspicious_ip';
    }
    if (eventData.riskReasons?.includes('unusual_login_time')) {
        return 'unusual_activity';
    }
    if (eventData.riskScore >= 90) {
        return 'account_takeover_attempt';
    }
    return 'anomaly_detected';
}

/**
 * Generate security event description
 */
function generateSecurityDescription(eventData) {
    const reasons = eventData.riskReasons || [];
    let desc = `High risk ${eventData.eventType} attempt`;
    
    if (reasons.length > 0) {
        desc += ` detected. Risk factors: ${reasons.join(', ')}`;
    }
    
    if (eventData.riskScore) {
        desc += ` Risk score: ${eventData.riskScore.toFixed(1)}/100`;
    }
    
    return desc;
}

module.exports = {
    logAuditEvent,
    createSecurityEvent
};
