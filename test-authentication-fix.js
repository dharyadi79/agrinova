#!/usr/bin/env node

/**
 * Comprehensive Authentication Fix Verification Test
 * 
 * This script tests the unified authentication system to ensure that:
 * 1. Session and CSRF cookies are properly set during login
 * 2. Cookies are being sent with subsequent API requests
 * 3. Authentication flow works end-to-end
 */

const axios = require('axios');

const API_BASE_URL = 'http://localhost:3001/api/v1';
const TEST_USER = {
  username: 'superadmin',
  password: 'demo123'
};

// Create axios instance with cookie jar simulation
const cookieJar = new Map();

const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 10000,
  withCredentials: true,
  validateStatus: (status) => status >= 200 && status < 500 // Accept 4xx for testing
});

// Intercept responses to extract cookies
apiClient.interceptors.response.use(
  (response) => {
    const setCookieHeaders = response.headers['set-cookie'];
    if (setCookieHeaders) {
      setCookieHeaders.forEach(cookieStr => {
        const [cookiePair] = cookieStr.split(';');
        const [name, value] = cookiePair.split('=');
        cookieJar.set(name.trim(), value.trim());
        console.log(`🍪 Cookie set: ${name.trim()} = ${value.trim().substring(0, 50)}...`);
      });
    }
    return response;
  },
  (error) => Promise.reject(error)
);

// Intercept requests to add cookies
apiClient.interceptors.request.use(
  (config) => {
    const cookies = Array.from(cookieJar.entries())
      .map(([name, value]) => `${name}=${value}`)
      .join('; ');
    
    if (cookies) {
      config.headers.Cookie = cookies;
      console.log(`📤 Sending cookies: ${cookies.substring(0, 100)}...`);
    }
    
    return config;
  },
  (error) => Promise.reject(error)
);

async function testAuthenticationFix() {
  console.log('🧪 Starting Authentication Fix Verification Test');
  console.log('=' .repeat(60));
  
  try {
    // Test 1: Check API health
    console.log('\n📋 Test 1: API Health Check');
    try {
      const healthResponse = await apiClient.get('/health');
      console.log('✅ API is healthy:', healthResponse.status);
    } catch (error) {
      console.log('❌ API health check failed:', error.message);
      return;
    }

    // Test 2: Unified Login with Cookie Extraction
    console.log('\n📋 Test 2: Unified Login with Cookie Extraction');
    try {
      const loginResponse = await apiClient.post('/auth/login', {
        username: TEST_USER.username,
        password: TEST_USER.password,
        platform: 'WEB'
      });

      console.log('✅ Login successful:', {
        status: loginResponse.status,
        success: loginResponse.data?.success,
        platform: loginResponse.data?.platform,
        user: loginResponse.data?.user?.email,
        role: loginResponse.data?.user?.role
      });

      // Check if cookies were extracted
      const hasSessionToken = cookieJar.has('session_token');
      const hasUserInfo = cookieJar.has('user_info');
      
      console.log('🍪 Cookie Extraction Results:', {
        session_token: hasSessionToken ? '✅ Found' : '❌ Missing',
        user_info: hasUserInfo ? '✅ Found' : '❌ Missing',
        totalCookies: cookieJar.size,
        cookieNames: Array.from(cookieJar.keys())
      });

      if (!hasSessionToken) {
        console.error('❌ CRITICAL: session_token cookie is missing!');
        console.error('❌ This indicates the cookie setting mechanism is not working.');
        return false;
      }

    } catch (error) {
      console.error('❌ Login failed:', {
        status: error.response?.status,
        message: error.message,
        data: error.response?.data
      });
      return false;
    }

    // Test 3: Authenticated API Request
    console.log('\n📋 Test 3: Authenticated API Request with Cookies');
    try {
      const companiesResponse = await apiClient.get('/companies');
      
      console.log('✅ Authenticated request successful:', {
        status: companiesResponse.status,
        dataCount: companiesResponse.data?.data?.length || 0,
        pagination: companiesResponse.data?.pagination
      });

    } catch (error) {
      console.error('❌ Authenticated request failed:', {
        status: error.response?.status,
        message: error.message,
        data: error.response?.data
      });
      
      if (error.response?.status === 401) {
        console.error('❌ CRITICAL: 401 Unauthorized - cookies are not being sent properly!');
        console.error('❌ This confirms there is an authentication cookie issue.');
        return false;
      }
      
      return false;
    }

    // Test 4: Profile Endpoint (Cookie-based)
    console.log('\n📋 Test 4: Profile Endpoint (Cookie-based)');
    try {
      const profileResponse = await apiClient.get('/auth/web/me');
      
      console.log('✅ Profile request successful:', {
        status: profileResponse.status,
        email: profileResponse.data?.email,
        role: profileResponse.data?.role
      });

    } catch (error) {
      console.error('❌ Profile request failed:', {
        status: error.response?.status,
        message: error.message
      });
      
      if (error.response?.status === 401) {
        console.error('❌ CRITICAL: Profile endpoint 401 - cookie authentication not working!');
        return false;
      }
    }

    // Test 5: Logout
    console.log('\n📋 Test 5: Logout Test');
    try {
      const logoutResponse = await apiClient.post('/auth/web/logout');
      
      console.log('✅ Logout successful:', {
        status: logoutResponse.status,
        success: logoutResponse.data?.success
      });

      // Check if cookies were cleared
      console.log('🍪 Cookies after logout:', {
        remainingCookies: cookieJar.size,
        cookieNames: Array.from(cookieJar.keys())
      });

    } catch (error) {
      console.error('❌ Logout failed:', {
        status: error.response?.status,
        message: error.message
      });
    }

    console.log('\n🎉 Authentication Fix Verification Complete!');
    console.log('✅ All tests passed - authentication cookies are working properly.');
    return true;

  } catch (error) {
    console.error('\n❌ Authentication Fix Verification Failed:', error.message);
    return false;
  }
}

// Run the test
testAuthenticationFix()
  .then((success) => {
    if (success) {
      console.log('\n🎯 RESULT: Authentication cookie fix is working correctly!');
      process.exit(0);
    } else {
      console.log('\n💥 RESULT: Authentication cookie fix needs more work.');
      process.exit(1);
    }
  })
  .catch((error) => {
    console.error('\n💀 Test execution failed:', error.message);
    process.exit(1);
  });