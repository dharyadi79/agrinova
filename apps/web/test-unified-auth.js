#!/usr/bin/env node

/**
 * Test Unified Authentication Endpoint
 * 
 * This script tests the updated web authentication to ensure it works
 * with the new unified /auth/login endpoint.
 * 
 * Usage: node test-unified-auth.js
 */

const http = require('http');

const API_BASE = 'http://localhost:3001/api/v1';

async function makeRequest(path, method = 'GET', data = null, headers = {}) {
  return new Promise((resolve, reject) => {
    const url = new URL(path, API_BASE);
    const options = {
      hostname: url.hostname,
      port: url.port,
      path: url.pathname,
      method,
      headers: {
        'Content-Type': 'application/json',
        'x-platform': 'WEB',
        ...headers,
      },
    };

    const req = http.request(options, (res) => {
      let body = '';
      res.on('data', (chunk) => {
        body += chunk;
      });
      
      res.on('end', () => {
        try {
          const response = {
            status: res.statusCode,
            headers: res.headers,
            data: body ? JSON.parse(body) : null,
          };
          resolve(response);
        } catch (error) {
          resolve({
            status: res.statusCode,
            headers: res.headers,
            data: body,
          });
        }
      });
    });

    req.on('error', (error) => {
      reject(error);
    });

    if (data) {
      req.write(JSON.stringify(data));
    }

    req.end();
  });
}

async function testUnifiedAuth() {
  console.log('🚀 Testing Unified Authentication Endpoint');
  console.log('==========================================');

  try {
    // Test 1: Health check
    console.log('\n1. Testing API health...');
    const healthResponse = await makeRequest('/health');
    
    if (healthResponse.status === 200) {
      console.log('✅ API is healthy');
    } else {
      console.log('❌ API health check failed:', healthResponse.status);
      return;
    }

    // Test 2: Test unified login endpoint
    console.log('\n2. Testing unified login endpoint...');
    const loginResponse = await makeRequest('/auth/login', 'POST', {
      username: 'admin',
      password: 'demo123',
      rememberMe: false,
      platform: 'WEB',
    });

    console.log('Login response status:', loginResponse.status);
    console.log('Login response body:', JSON.stringify(loginResponse.data, null, 2));

    if (loginResponse.status === 200 && loginResponse.data?.success) {
      console.log('✅ Unified login endpoint working');
      
      // Check if web-specific fields are present
      if (loginResponse.data.csrfToken) {
        console.log('✅ CSRF token present in response');
      } else {
        console.log('⚠️ CSRF token missing from response');
      }
      
      if (loginResponse.data.user) {
        console.log('✅ User data present in response');
        console.log('   User role:', loginResponse.data.user.role);
      } else {
        console.log('⚠️ User data missing from response');
      }
      
      if (loginResponse.data.platform === 'WEB') {
        console.log('✅ Platform correctly detected as WEB');
      } else {
        console.log('⚠️ Platform detection issue:', loginResponse.data.platform);
      }
      
    } else {
      console.log('❌ Unified login endpoint failed');
      console.log('   Status:', loginResponse.status);
      console.log('   Response:', loginResponse.data);
    }

    // Test 3: Test with missing platform (should auto-detect)
    console.log('\n3. Testing auto-detection without explicit platform...');
    const autoDetectResponse = await makeRequest('/auth/login', 'POST', {
      username: 'admin',
      password: 'demo123',
      rememberMe: false,
      // No explicit platform field
    });

    console.log('Auto-detect response status:', autoDetectResponse.status);
    
    if (autoDetectResponse.status === 200 && autoDetectResponse.data?.success) {
      console.log('✅ Platform auto-detection working');
      console.log('   Detected platform:', autoDetectResponse.data.platform);
    } else {
      console.log('⚠️ Platform auto-detection issue');
      console.log('   Response:', autoDetectResponse.data);
    }

    // Test 4: Test invalid credentials
    console.log('\n4. Testing error handling with invalid credentials...');
    const errorResponse = await makeRequest('/auth/login', 'POST', {
      username: 'invalid',
      password: 'invalid',
      platform: 'WEB',
    });

    if (errorResponse.status === 401) {
      console.log('✅ Error handling working correctly');
      console.log('   Error message:', errorResponse.data?.message);
    } else {
      console.log('⚠️ Unexpected error response status:', errorResponse.status);
    }

  } catch (error) {
    console.error('❌ Test failed with error:', error.message);
  }

  console.log('\n🏁 Test completed');
}

// Run the test
testUnifiedAuth();