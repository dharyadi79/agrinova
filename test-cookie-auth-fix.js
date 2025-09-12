#!/usr/bin/env node

/**
 * Test script to verify cookie authentication flow for Agrinova
 * This script tests the complete login → cookie setting → API call flow
 */

const axios = require('axios');
const axiosCookieJarSupport = require('axios-cookiejar-support').wrapper;
const tough = require('tough-cookie');

const API_BASE_URL = 'http://localhost:3001/api/v1';

// Create cookie jar for managing cookies
const cookieJar = new tough.CookieJar();

// Create axios instance with cookie jar support
const apiClient = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true, // CRITICAL: Enable cookie support
  timeout: 10000,
});

// Enable cookie jar support
axiosCookieJarSupport(apiClient);
apiClient.defaults.jar = cookieJar;

console.log('🚀 Starting Cookie Authentication Flow Test for Agrinova');
console.log('===============================================');

async function testCookieAuth() {
  try {
    console.log('\n1. Testing unified login endpoint with super admin credentials...');
    
    const loginResponse = await apiClient.post('/auth/login', {
      username: 'admin',
      password: 'admin123',
      platform: 'WEB'
    });
    
    console.log('✅ Login Response Status:', loginResponse.status);
    console.log('✅ Login Response Data:', JSON.stringify(loginResponse.data, null, 2));
    
    // Check for Set-Cookie headers
    const setCookieHeaders = loginResponse.headers['set-cookie'];
    console.log('\n2. Checking Set-Cookie headers from login response...');
    
    if (setCookieHeaders && setCookieHeaders.length > 0) {
      console.log('✅ Set-Cookie headers found:', setCookieHeaders.length);
      setCookieHeaders.forEach((cookie, index) => {
        console.log(`   Cookie ${index + 1}: ${cookie}`);
        
        // Check if session_token cookie is present
        if (cookie.includes('session_token=')) {
          console.log('✅ session_token cookie found!');
        }
        
        // Check cookie attributes
        if (cookie.includes('HttpOnly')) console.log('   ✅ HttpOnly attribute set');
        if (cookie.includes('SameSite=Strict') || cookie.includes('SameSite=strict')) console.log('   ✅ SameSite=Strict attribute set');
        if (cookie.includes('Secure')) console.log('   ✅ Secure attribute set');
        if (cookie.includes('Path=/')) console.log('   ✅ Path=/ attribute set');
      });
    } else {
      console.log('❌ No Set-Cookie headers found in login response!');
      console.log('   This explains why session_token is not available for subsequent requests.');
      return;
    }
    
    // Test /companies endpoint
    console.log('\n3. Testing /companies endpoint with cookies...');
    
    const companiesResponse = await apiClient.get('/companies');
    
    console.log('✅ Companies Response Status:', companiesResponse.status);
    console.log('✅ Companies Data Count:', companiesResponse.data?.length || 0);
    
    // Test auth/web/me endpoint (cookie-based)
    console.log('\n4. Testing /auth/web/me endpoint with cookies...');
    
    const meResponse = await apiClient.get('/auth/web/me');
    
    console.log('✅ Auth Me Response Status:', meResponse.status);
    console.log('✅ User Data:', JSON.stringify(meResponse.data, null, 2));
    
    console.log('\n🎉 All cookie authentication tests passed!');
    console.log('   The cookie authentication flow is working correctly.');
    
  } catch (error) {
    console.error('\n❌ Cookie Authentication Test Failed:', error.message);
    
    if (error.response) {
      console.error('   Status:', error.response.status);
      console.error('   Status Text:', error.response.statusText);
      console.error('   Response Data:', JSON.stringify(error.response.data, null, 2));
      console.error('   Response Headers:', JSON.stringify(error.response.headers, null, 2));
    } else if (error.request) {
      console.error('   No response received from server');
      console.error('   Request details:', error.request);
    } else {
      console.error('   Error details:', error.message);
    }
    
    // Provide debugging hints
    console.log('\n🔍 Debugging Suggestions:');
    console.log('   1. Ensure API server is running on http://localhost:3001');
    console.log('   2. Check if CORS is properly configured with credentials: true');
    console.log('   3. Verify cookie-auth.service.ts is setting cookies correctly');
    console.log('   4. Check if the unified login endpoint is working');
  }
}

// Add request interceptor to log outgoing requests
apiClient.interceptors.request.use(
  (config) => {
    console.log(`\n📤 Outgoing Request: ${config.method?.toUpperCase()} ${config.url}`);
    console.log('   Headers:', JSON.stringify(config.headers, null, 2));
    if (config.data) {
      console.log('   Body:', JSON.stringify(config.data, null, 2));
    }
    return config;
  },
  (error) => {
    console.error('📤 Request Error:', error.message);
    return Promise.reject(error);
  }
);

// Add response interceptor to log incoming responses
apiClient.interceptors.response.use(
  (response) => {
    console.log(`📥 Incoming Response: ${response.status} ${response.config.url}`);
    if (response.headers['set-cookie']) {
      console.log('   Set-Cookie Headers:', response.headers['set-cookie']);
    }
    return response;
  },
  (error) => {
    console.error(`📥 Response Error: ${error.response?.status || 'Unknown'} ${error.config?.url || 'Unknown URL'}`);
    return Promise.reject(error);
  }
);

// Run the test
testCookieAuth();