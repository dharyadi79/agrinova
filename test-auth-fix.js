/**
 * Authentication Fix Test Script
 * This script tests the login process and verifies JWT token fallback
 */

const axios = require('axios');

const API_BASE_URL = 'http://localhost:3001/api/v1';
const WEB_BASE_URL = 'http://localhost:3000';

// Test credentials
const TEST_CREDENTIALS = {
  username: 'admin',
  password: 'demo123',
  rememberMe: false
};

async function testAuthenticationFix() {
  console.log('🧪 Starting Authentication Fix Test');
  console.log('=====================================\n');

  try {
    // Step 1: Test direct API login
    console.log('Step 1: Testing direct API login...');
    const directLoginResponse = await axios.post(`${API_BASE_URL}/auth/web/login`, {
      username: TEST_CREDENTIALS.username,
      password: TEST_CREDENTIALS.password,
      rememberMe: TEST_CREDENTIALS.rememberMe
    }, {
      withCredentials: true,
      headers: {
        'Content-Type': 'application/json',
        'x-platform': 'WEB'
      }
    });

    if (directLoginResponse.data.success) {
      console.log('✅ Direct API login successful');
      console.log('   User:', directLoginResponse.data.user?.name);
      console.log('   Role:', directLoginResponse.data.user?.role);
    } else {
      console.log('❌ Direct API login failed:', directLoginResponse.data.message);
      return;
    }

    // Step 2: Test JWT fallback login
    console.log('\nStep 2: Testing JWT fallback authentication...');
    const jwtLoginResponse = await axios.post(`${API_BASE_URL}/auth/jwt/mobile/login`, {
      username: TEST_CREDENTIALS.username,
      password: TEST_CREDENTIALS.password,
      deviceId: 'test-web-device-' + Date.now(),
      deviceFingerprint: 'test-fingerprint-' + Date.now(),
      rememberDevice: TEST_CREDENTIALS.rememberMe,
      platform: 'WEB_FALLBACK'
    }, {
      headers: {
        'Content-Type': 'application/json',
        'x-platform': 'WEB'
      }
    });

    let jwtToken = null;
    if (jwtLoginResponse.data.success && jwtLoginResponse.data.accessToken) {
      jwtToken = jwtLoginResponse.data.accessToken;
      console.log('✅ JWT fallback authentication successful');
      console.log('   Access Token received:', jwtToken.substring(0, 20) + '...');
    } else {
      console.log('❌ JWT fallback authentication failed:', jwtLoginResponse.data?.message);
      return;
    }

    // Step 3: Test /companies endpoint with JWT token
    console.log('\nStep 3: Testing /companies endpoint with JWT Authorization header...');
    const companiesResponse = await axios.get(`${API_BASE_URL}/companies`, {
      headers: {
        'Authorization': `Bearer ${jwtToken}`,
        'Content-Type': 'application/json',
        'x-platform': 'WEB'
      }
    });

    if (companiesResponse.status === 200) {
      console.log('✅ /companies endpoint successful with JWT token');
      console.log('   Companies returned:', Array.isArray(companiesResponse.data) ? companiesResponse.data.length : 'N/A');
      
      if (Array.isArray(companiesResponse.data) && companiesResponse.data.length > 0) {
        console.log('   First company:', companiesResponse.data[0].name);
      }
    } else {
      console.log('❌ /companies endpoint failed');
    }

    // Step 4: Test user profile endpoint
    console.log('\nStep 4: Testing /auth/web/me endpoint with JWT token...');
    const profileResponse = await axios.get(`${API_BASE_URL}/auth/web/me`, {
      headers: {
        'Authorization': `Bearer ${jwtToken}`,
        'Content-Type': 'application/json',
        'x-platform': 'WEB'
      }
    });

    if (profileResponse.status === 200) {
      console.log('✅ /auth/web/me endpoint successful with JWT token');
      console.log('   User profile:', profileResponse.data.name, '(' + profileResponse.data.role + ')');
    } else {
      console.log('❌ /auth/web/me endpoint failed');
    }

    console.log('\n🎉 Authentication fix test completed successfully!');
    console.log('\nNext steps:');
    console.log('1. Open http://localhost:3000/login in your browser');
    console.log('2. Login with credentials: admin / demo123');
    console.log('3. Check browser console for authentication debug messages');
    console.log('4. Verify redirect to http://localhost:3000/dashboard/super-admin/');
    console.log('5. Check that companies data loads without 401 errors');

  } catch (error) {
    console.error('❌ Authentication test failed:', error.message);
    
    if (error.response) {
      console.error('   Status:', error.response.status);
      console.error('   Data:', error.response.data);
    }
    
    console.log('\n🔧 Troubleshooting suggestions:');
    console.log('- Ensure API server is running on http://localhost:3001');
    console.log('- Ensure web server is running on http://localhost:3000');
    console.log('- Check if credentials are correct in the database');
    console.log('- Verify API endpoints are implemented and working');
  }
}

// Run the test
if (require.main === module) {
  testAuthenticationFix();
}

module.exports = { testAuthenticationFix };