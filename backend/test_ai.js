const axios = require('axios');

const BASE_URL = 'http://localhost:5000/api/auth';
const EMAIL = 'testuser3@example.com';
const PASSWORD = 'password123';

async function login() {
    try {
        console.log('Logging in to trigger AI Risk Check...');
        const res = await axios.post(`${BASE_URL}/login`, {
            email: EMAIL,
            password: PASSWORD
        });
        console.log('Login Result:', res.data);
    } catch (error) {
        // We expect this to succeed or fail based on current risk/MFA settings
        // But mainly we want to see backend logs of AI scoring.
        console.error('Login Failed:', error.response?.data || error.message);
    }
}

login();
