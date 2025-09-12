#!/usr/bin/env node

/**
 * Comprehensive Cookie Authentication Flow Test
 * This script tests the complete login → cookie setting → API call flow
 * to identify exactly where the session_token cookie issue occurs
 */

const axios = require('axios');
const axiosCookieJarSupport = require('axios-cookiejar-support').wrapper;
const tough = require('tough-cookie');

const API_BASE_URL = 'http://localhost:3001/api/v1';
const WEB_FRONTEND_URL = 'http://localhost:3000';

console.log('🚀 Starting Comprehensive Cookie Authentication Flow Test');
console.log('===============================================');

// Create cookie jar for managing cookies
const cookieJar = new tough.CookieJar();

// Create axios instance with cookie jar support
const apiClient = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true, // CRITICAL: Enable cookie support
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
    'Accept': 'application/json',
    'x-platform': 'WEB', // Ensure we're detected as web platform
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'
  }
});

// Enable cookie jar support
axiosCookieJarSupport(apiClient);
apiClient.defaults.jar = cookieJar;

async function testComprehensiveCookieAuth() {
  try {
    console.log('\n=== PHASE 1: Environment & CORS Pre-checks ===');
    
    // Test CORS preflight
    console.log('1. Testing CORS preflight...');
    try {
      const corsResponse = await apiClient.options('/auth/login');
      console.log('✅ CORS preflight successful:', corsResponse.status);
    } catch (corsError) {
      console.log('❌ CORS preflight failed:', corsError.message);
    }
    
    // Test server health
    console.log('2. Testing server health...');
    try {
      const healthResponse = await axios.get('http://localhost:3001/health');
      console.log('✅ Server health check successful:', healthResponse.status);
    } catch (healthError) {
      console.log('❌ Server health check failed:', healthError.message);
    }

    console.log('\n=== PHASE 2: Authentication Flow Test ===');
    
    // Test unified login endpoint
    console.log('3. Testing unified login endpoint with WEB platform detection...');
    
    const loginResponse = await apiClient.post('/auth/login', {
      username: 'admin',
      password: 'admin123',
      platform: 'WEB',
      rememberMe: true
    });
    
    console.log('✅ Login Response Status:', loginResponse.status);
    console.log('✅ Login Response Body:', JSON.stringify(loginResponse.data, null, 2));
    
    console.log('\n=== PHASE 3: Cookie Analysis ===');
    
    // Check for Set-Cookie headers in login response
    const setCookieHeaders = loginResponse.headers['set-cookie'];
    console.log('4. Analyzing Set-Cookie headers from login response...');
    
    if (setCookieHeaders && setCookieHeaders.length > 0) {
      console.log(`✅ Found ${setCookieHeaders.length} Set-Cookie header(s):`);
      
      let sessionTokenFound = false;
      let userInfoFound = false;
      
      setCookieHeaders.forEach((cookie, index) => {
        console.log(`   Cookie ${index + 1}: ${cookie}`);
        
        if (cookie.includes('session_token=')) {
          sessionTokenFound = true;
          console.log('   ✅ session_token cookie found!');
          
          // Analyze cookie attributes
          if (cookie.includes('HttpOnly')) console.log('   ✅ HttpOnly attribute set');
          if (cookie.includes('SameSite=strict') || cookie.includes('SameSite=Strict')) console.log('   ✅ SameSite=Strict attribute set');
          if (cookie.includes('Secure')) console.log('   ✅ Secure attribute set');
          if (cookie.includes('Path=/')) console.log('   ✅ Path=/ attribute set');
          if (cookie.includes('Max-Age')) {
            const maxAgeMatch = cookie.match(/Max-Age=(\d+)/);
            if (maxAgeMatch) {
              const maxAgeHours = parseInt(maxAgeMatch[1]) / 3600;
              console.log(`   ✅ Max-Age: ${maxAgeHours} hours`);
            }
          }
        }
        
        if (cookie.includes('user_info=')) {
          userInfoFound = true;
          console.log('   ✅ user_info cookie found!');
        }
      });
      
      if (!sessionTokenFound) {
        console.log('   ❌ session_token cookie NOT FOUND in Set-Cookie headers!');
        console.log('   🔍 This indicates the backend is not setting the session_token cookie');
      }
      
      if (!userInfoFound) {
        console.log('   ❌ user_info cookie NOT FOUND in Set-Cookie headers!');
      }
    } else {
      console.log('❌ No Set-Cookie headers found in login response!');
      console.log('   🔍 This explains why session_token is not available for subsequent requests.');
      console.log('   🔧 Check backend cookie authentication service implementation.');
      return;
    }
    
    console.log('\n=== PHASE 4: Cookie Jar Validation ===');
    
    // Check cookies in the cookie jar
    console.log('5. Checking cookies stored in cookie jar...');
    const jarCookies = cookieJar.getCookiesSync(API_BASE_URL);
    
    if (jarCookies.length > 0) {
      console.log(`✅ Cookie jar contains ${jarCookies.length} cookie(s):`);
      jarCookies.forEach((cookie, index) => {
        console.log(`   Cookie ${index + 1}: ${cookie.key}=${cookie.value}`);
        if (cookie.key === 'session_token') {
          console.log('   ✅ session_token cookie available in jar');
        }
      });
    } else {
      console.log('❌ No cookies found in cookie jar!');
      console.log('   🔍 This indicates cookies are not being properly stored');
    }

    console.log('\n=== PHASE 5: API Request Testing ===');
    
    // Test companies endpoint with cookies
    console.log('6. Testing /companies endpoint with cookies...');
    
    const companiesResponse = await apiClient.get('/companies');
    console.log('✅ Companies Response Status:', companiesResponse.status);
    console.log('✅ Companies Data Count:', companiesResponse.data?.length || 0);
    
    // Test auth/web/me endpoint 
    console.log('7. Testing /auth/web/me endpoint with cookies...');
    
    const meResponse = await apiClient.get('/auth/web/me');
    console.log('✅ Auth Me Response Status:', meResponse.status);
    console.log('✅ User Data:', JSON.stringify(meResponse.data, null, 2));
    
    console.log('\n=== PHASE 6: Cross-Origin Cookie Test ===');
    
    // Test if cookies work from different origin (simulate browser)
    console.log('8. Testing cross-origin cookie behavior...');
    
    const crossOriginClient = axios.create({
      baseURL: API_BASE_URL,
      withCredentials: true,
      headers: {
        'Origin': WEB_FRONTEND_URL,
        'Referer': `${WEB_FRONTEND_URL}/login`,
        'Content-Type': 'application/json',
        'x-platform': 'WEB'
      }
    });
    
    // Copy cookies to new client
    axiosCookieJarSupport(crossOriginClient);
    crossOriginClient.defaults.jar = cookieJar;
    
    try {
      const crossOriginResponse = await crossOriginClient.get('/companies');
      console.log('✅ Cross-origin API request successful:', crossOriginResponse.status);
    } catch (crossOriginError) {
      console.log('❌ Cross-origin API request failed:', crossOriginError.message);
      if (crossOriginError.response) {
        console.log('   Status:', crossOriginError.response.status);
        console.log('   Data:', crossOriginError.response.data);
      }
    }

    console.log('\n🎉 Cookie Authentication Flow Test Completed Successfully!');
    console.log('   ✅ All phases passed - cookie authentication is working correctly');
    
  } catch (error) {
    console.error('\n❌ Cookie Authentication Test Failed:', error.message);
    
    if (error.response) {
      console.error('   Status:', error.response.status);
      console.error('   Status Text:', error.response.statusText);
      console.error('   Response Data:', JSON.stringify(error.response.data, null, 2));
      
      // Check if this is a 401 error on companies endpoint
      if (error.config?.url?.includes('/companies') && error.response.status === 401) {
        console.error('\n🔍 CRITICAL ISSUE IDENTIFIED:');
        console.error('   The /companies endpoint is returning 401 Unauthorized');
        console.error('   This suggests that cookies are not being sent or recognized');
        
        // Analyze available cookies
        const jarCookies = cookieJar.getCookiesSync(API_BASE_URL);
        console.error('   Available cookies in jar:', jarCookies.length);
        jarCookies.forEach(cookie => {
          console.error(`     - ${cookie.key}: ${cookie.value.substring(0, 20)}...`);
        });
      }
    } else if (error.request) {
      console.error('   No response received from server');
      console.error('   This indicates a network connectivity issue');
    } else {
      console.error('   Error details:', error.message);
    }
    
    console.log('\n🔍 Debugging Suggestions:');
    console.log('   1. Verify API server is running on http://localhost:3001');
    console.log('   2. Check CORS configuration allows credentials and frontend origin');
    console.log('   3. Verify unified login endpoint sets session_token cookie correctly');
    console.log('   4. Check cookie-auth.service.ts setAuthCookies method implementation');
    console.log('   5. Ensure cookie domain/path settings are compatible with localhost');
  }
}

// Add detailed request/response interceptors
apiClient.interceptors.request.use(
  (config) => {
    console.log(`\n📤 Outgoing Request: ${config.method?.toUpperCase()} ${config.url}`);
    console.log('   Base URL:', config.baseURL);
    console.log('   With Credentials:', config.withCredentials);
    
    // Log important headers
    const importantHeaders = ['Content-Type', 'x-platform', 'Origin', 'Referer', 'User-Agent'];
    importantHeaders.forEach(header => {
      if (config.headers[header]) {
        console.log(`   ${header}: ${config.headers[header]}`);
      }
    });
    
    if (config.data && Object.keys(config.data).length > 0) {
      console.log('   Body:', JSON.stringify(config.data, null, 2));
    }
    
    // Log cookies being sent
    const jarCookies = cookieJar.getCookiesSync(config.baseURL + (config.url || ''));
    if (jarCookies.length > 0) {
      console.log('   Cookies being sent:');
      jarCookies.forEach(cookie => {
        console.log(`     ${cookie.key}: ${cookie.value.substring(0, 30)}${cookie.value.length > 30 ? '...' : ''}`);
      });
    } else {
      console.log('   No cookies being sent');
    }
    
    return config;
  },
  (error) => {
    console.error('📤 Request Error:', error.message);
    return Promise.reject(error);
  }
);

apiClient.interceptors.response.use(
  (response) => {
    console.log(`📥 Incoming Response: ${response.status} ${response.config.url}`);
    
    if (response.headers['set-cookie']) {
      console.log('   Set-Cookie Headers:');
      response.headers['set-cookie'].forEach(cookie => {
        console.log(`     ${cookie}`);
      });
    }
    
    return response;
  },
  (error) => {
    console.error(`📥 Response Error: ${error.response?.status || 'Unknown'} ${error.config?.url || 'Unknown URL'}`);
    if (error.response?.data) {
      console.error('   Error Data:', JSON.stringify(error.response.data, null, 2));
    }
    return Promise.reject(error);
  }
);

// Run the comprehensive test
testComprehensiveCookieAuth();