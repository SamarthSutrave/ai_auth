const axios = require('axios');

const BASE_URL = 'http://localhost:5000/api/auth';
const EMAIL = 'testuser3@example.com';
const PASSWORD = 'password123';

const action = process.argv[2];
const arg1 = process.argv[3];

async function register() {
    try {
        console.log('Registering...');
        const res = await axios.post(`${BASE_URL}/register`, {
            email: EMAIL,
            password: PASSWORD
        });
        console.log('Register Success:', res.data);
    } catch (error) {
        console.error('Register Failed:', error.response?.data || error.message);
    }
}

async function verify(otp) {
    try {
        console.log(`Verifying with OTP: ${otp}...`);
        const res = await axios.post(`${BASE_URL}/verify-otp`, {
            email: EMAIL,
            otp: otp
        });
        console.log('Verify Success:', res.data);
    } catch (error) {
        console.error('Verify Failed:', error.response?.data || error.message);
    }
}

async function login() {
    try {
        console.log('Logging in...');
        const res = await axios.post(`${BASE_URL}/login`, {
            email: EMAIL,
            password: PASSWORD
        });
        console.log('Login Success:', res.data);
    } catch (error) {
        console.error('Login Failed:', error.response?.data || error.message);
    }
}

if (action === 'register') {
    register();
} else if (action === 'verify') {
    verify(arg1);
} else if (action === 'login') {
    login();
} else {
    console.log('Usage: node test_auth.js [register|verify <otp>|login]');
}
