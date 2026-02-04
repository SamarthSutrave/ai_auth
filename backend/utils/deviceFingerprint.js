const crypto = require('crypto');
const UserAgent = require('user-agents');

/**
 * Generate device fingerprint from request headers
 */
function generateFingerprint(req) {
    const ua = req.headers['user-agent'] || '';
    const accept = req.headers['accept'] || '';
    const acceptLanguage = req.headers['accept-language'] || '';
    const acceptEncoding = req.headers['accept-encoding'] || '';
    const ip = req.ip || req.connection?.remoteAddress || '127.0.0.1';
    
    // Create fingerprint string
    const fingerprintString = `${ua}|${accept}|${acceptLanguage}|${acceptEncoding}|${ip}`;
    
    // Generate hash
    const hash = crypto.createHash('sha256').update(fingerprintString).digest('hex');
    
    return hash.substring(0, 32); // Use first 32 chars
}

/**
 * Parse user agent for device info
 */
function parseUserAgent(uaString) {
    try {
        const ua = new UserAgent({ userAgent: uaString });
        return {
            browser: ua.browser.name || 'Unknown',
            browserVersion: ua.browser.version || '',
            os: ua.os.name || 'Unknown',
            osVersion: ua.os.version || '',
            device: ua.device.category || 'desktop',
            isMobile: ua.device.category === 'mobile' || ua.device.category === 'tablet',
            platform: ua.platform || 'Unknown'
        };
    } catch (e) {
        return {
            browser: 'Unknown',
            browserVersion: '',
            os: 'Unknown',
            osVersion: '',
            device: 'desktop',
            isMobile: false,
            platform: 'Unknown'
        };
    }
}

/**
 * Extract device name from user agent
 */
function getDeviceName(uaString) {
    const parsed = parseUserAgent(uaString);
    if (parsed.isMobile) {
        return `${parsed.device} - ${parsed.os} ${parsed.osVersion}`;
    }
    return `${parsed.os} ${parsed.osVersion} - ${parsed.browser}`;
}

module.exports = {
    generateFingerprint,
    parseUserAgent,
    getDeviceName
};
