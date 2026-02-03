const axios = require('axios');

const BASE_URL = 'http://localhost:5000/api/auth';
const EMAIL = 'testuser3@example.com';
const PASSWORD = 'password123';
let COOKIE = '';

const action = process.argv[2];
const arg1 = process.argv[3];

async function login() {
    try {
        console.log('Logging in...');
        const res = await axios.post(`${BASE_URL}/login`, {
            email: EMAIL,
            password: PASSWORD
        });
        console.log('Login Success:', res.data);
        if (res.headers['set-cookie']) {
            COOKIE = res.headers['set-cookie'][0];
            console.log('Cookie captured');
        }
        return res.data;
    } catch (error) {
        console.error('Login Failed:', error.response?.data || error.message);
    }
}

async function setupMfaRun() {
    await login(); // Login to get cookie
    if (!COOKIE) return;

    try {
        console.log('Requesting MFA Setup...');
        const res = await axios.get(`${BASE_URL}/mfa/setup`, {
            headers: { Cookie: COOKIE }
        });
        console.log('MFA Setup Data:', res.data);
    } catch (error) {
        console.error('MFA Setup Failed:', error.response?.data || error.message);
    }
}

if (action === 'login') {
    login();
} else if (action === 'mfa-setup') {
    setupMfaRun();
} else {
    console.log('Usage: node test_auth_v2.js [login|mfa-setup]');
}
