#!/usr/bin/env node
/**
 * Test script to validate cookie persistence fix
 * Run this after implementing the fixes to test authentication flow
 */

const axios = require('axios');

const API_BASE = 'http://localhost:3001/api/v1';
const TEST_USER = {
  username: 'superadmin',
  password: 'demo123',
  rememberMe: false,
  platform: 'WEB'
};

async function testCookieAuthentication() {
  console.log('🧪 Testing Cookie Authentication Fix...\n');

  // Create axios instance with cookie support
  const client = axios.create({
    baseURL: API_BASE,
    withCredentials: true,
    headers: {
      'Content-Type': 'application/json',
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
      'x-platform': 'WEB'
    },
    timeout: 10000,
  });

  let cookies = '';

  // Step 1: Test login
  try {
    console.log('1️⃣ Testing login...');
    
    const loginResponse = await client.post('/auth/login', TEST_USER);
    
    console.log('✅ Login successful');
    console.log('   Status:', loginResponse.status);
    console.log('   User Role:', loginResponse.data?.data?.user?.role || loginResponse.data?.user?.role);
    console.log('   Success:', loginResponse.data?.success);
    
    // Extract cookies from response
    const setCookieHeaders = loginResponse.headers['set-cookie'] || [];
    console.log('   Set-Cookie Headers:', setCookieHeaders.length);
    
    if (setCookieHeaders.length > 0) {
      cookies = setCookieHeaders.map(cookie => cookie.split(';')[0]).join('; ');
      console.log('   Cookies received:', cookies);
      
      // Check for required cookies
      const hasSessionToken = setCookieHeaders.some(h => h.includes('session_token='));
      const hasUserInfo = setCookieHeaders.some(h => h.includes('user_info='));
      
      console.log('   Has session_token:', hasSessionToken ? '✅' : '❌');
      console.log('   Has user_info:', hasUserInfo ? '✅' : '❌');
      
      if (!hasSessionToken) {
        console.error('❌ CRITICAL: session_token cookie not found in response!');
        return false;
      }
    } else {
      console.error('❌ No Set-Cookie headers found in login response!');
      return false;
    }
    
  } catch (error) {
    console.error('❌ Login failed:', error.message);
    if (error.response) {
      console.error('   Status:', error.response.status);
      console.error('   Data:', error.response.data);
    }
    return false;
  }

  console.log('\n');

  // Step 2: Test authenticated request
  try {
    console.log('2️⃣ Testing authenticated request with cookies...');
    
    const authResponse = await client.get('/auth/web/me', {
      headers: { Cookie: cookies }
    });
    
    console.log('✅ Authenticated request successful');
    console.log('   Status:', authResponse.status);
    console.log('   User ID:', authResponse.data?.id);
    console.log('   User Role:', authResponse.data?.role);
    console.log('   Username:', authResponse.data?.username);
    
  } catch (error) {
    console.error('❌ Authenticated request failed:', error.message);
    if (error.response) {
      console.error('   Status:', error.response.status);
      console.error('   Data:', error.response.data);
    }
    return false;
  }

  console.log('\n');

  // Step 3: Test companies endpoint (this was failing before)
  try {
    console.log('3️⃣ Testing companies endpoint (previously failing)...');
    
    const companiesResponse = await client.get('/companies', {
      headers: { Cookie: cookies }
    });
    
    console.log('✅ Companies endpoint successful');
    console.log('   Status:', companiesResponse.status);
    console.log('   Companies count:', companiesResponse.data?.length || 0);
    
  } catch (error) {
    console.error('❌ Companies request failed:', error.message);
    if (error.response) {
      console.error('   Status:', error.response.status);
      console.error('   Data:', error.response.data);
    }
    return false;
  }

  console.log('\n✅ All tests passed! Cookie authentication is working correctly.');
  return true;
}

// Run the test
testCookieAuthentication()
  .then(success => {
    if (success) {
      console.log('\n🎉 Cookie persistence fix appears to be working!');
      console.log('\nNext steps:');
      console.log('1. Test in browser by logging in and refreshing the page');
      console.log('2. Check browser console for debug messages');
      console.log('3. Verify that session_token cookie appears in Application tab');
    } else {
      console.log('\n❌ Tests failed - cookie authentication still has issues.');
      process.exit(1);
    }
  })
  .catch(error => {
    console.error('\n💥 Test script error:', error.message);
    process.exit(1);
  });