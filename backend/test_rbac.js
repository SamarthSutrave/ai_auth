const axios = require('axios');

const BASE_URL = 'http://localhost:5000/api';
let ADMIN_COOKIE = '';
let USER_COOKIE = '';

async function login(email, password) {
    try {
        const res = await axios.post(`${BASE_URL}/auth/login`, { email, password });
        return res.headers['set-cookie'][0];
    } catch (error) {
        console.error(`Login failed for ${email}:`, error.response?.data?.message);
        return null;
    }
}

async function testAccess() {
    console.log('--- Testing RBAC ---');

    // 1. Login Admin
    console.log('Logging in Admin...');
    ADMIN_COOKIE = await login('admin@example.com', 'adminpassword123');

    // 2. Login User
    console.log('Logging in User...');
    USER_COOKIE = await login('testuser3@example.com', 'password123'); // From Phase 1

    if (!ADMIN_COOKIE || !USER_COOKIE) {
        console.log('One of the logins failed. Aborting.');
        return;
    }

    // 3. User tries Admin Route
    console.log('\n[TEST] Normal User accessing Admin Users list...');
    try {
        await axios.get(`${BASE_URL}/admin/users`, { headers: { Cookie: USER_COOKIE } });
        console.log('FAIL: User was able to access admin route!');
    } catch (error) {
        if (error.response?.status === 403) {
            console.log('PASS: User denied access (403).');
        } else {
            console.log(`FAIL: Expected 403, got ${error.response?.status}`);
        }
    }

    // 4. Admin tries Admin Route
    console.log('\n[TEST] Admin accessing Admin Users list...');
    try {
        const res = await axios.get(`${BASE_URL}/admin/users`, { headers: { Cookie: ADMIN_COOKIE } });
        console.log(`PASS: Admin accessed users list. Count: ${res.data.length}`);
    } catch (error) {
        console.log('FAIL: Admin denied access:', error.message);
    }
}

testAccess();
