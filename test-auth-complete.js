/**
 * Comprehensive Authentication Flow Test
 * Tests the complete authentication flow from login to API requests
 */

const API_BASE_URL = 'http://localhost:3001';
const FRONTEND_URL = 'http://localhost:3000';

// Test credentials
const TEST_CREDENTIALS = {
  username: 'superadmin',
  password: 'superadmin123'
};

// Colors for console output
const colors = {
  green: '\x1b[32m',
  red: '\x1b[31m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  reset: '\x1b[0m',
  cyan: '\x1b[36m',
  magenta: '\x1b[35m'
};

function log(color, message) {
  console.log(`${color}${message}${colors.reset}`);
}

async function makeRequest(url, options = {}) {
  try {
    const response = await fetch(url, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
        'x-platform': 'WEB',
        'Origin': FRONTEND_URL,
        ...options.headers
      }
    });

    const data = await response.json().catch(() => ({}));
    
    return {
      success: response.ok,
      status: response.status,
      headers: Object.fromEntries(response.headers.entries()),
      data,
      cookies: response.headers.get('set-cookie')
    };
  } catch (error) {
    return {
      success: false,
      error: error.message
    };
  }
}

async function testCORSPreflight() {
  log(colors.blue, '\n🔍 Testing CORS Preflight...');
  
  const result = await makeRequest(`${API_BASE_URL}/api/v1/auth/web/login`, {
    method: 'OPTIONS',
    headers: {
      'Origin': FRONTEND_URL,
      'Access-Control-Request-Method': 'POST',
      'Access-Control-Request-Headers': 'content-type,x-platform'
    }
  });

  if (result.success) {
    log(colors.green, '✅ CORS preflight successful');
    log(colors.cyan, `   Access-Control-Allow-Origin: ${result.headers['access-control-allow-origin']}`);
    log(colors.cyan, `   Access-Control-Allow-Credentials: ${result.headers['access-control-allow-credentials']}`);
    log(colors.cyan, `   Access-Control-Allow-Methods: ${result.headers['access-control-allow-methods']}`);
  } else {
    log(colors.red, `❌ CORS preflight failed: ${result.error || result.status}`);
  }
  
  return result.success;
}

async function testLogin() {
  log(colors.blue, '\n🔑 Testing Web Login...');
  
  const result = await makeRequest(`${API_BASE_URL}/api/v1/auth/web/login`, {
    method: 'POST',
    credentials: 'include',
    body: JSON.stringify({
      username: TEST_CREDENTIALS.username,
      password: TEST_CREDENTIALS.password,
      rememberMe: false
    })
  });

  if (result.success && result.data.success) {
    log(colors.green, '✅ Login successful');
    log(colors.cyan, `   User: ${result.data.user?.email || result.data.user?.username}`);
    log(colors.cyan, `   Role: ${result.data.user?.role}`);
    log(colors.cyan, `   CSRF Token: ${result.data.csrfToken ? 'Present' : 'Missing'}`);
    
    // Check cookies
    const setCookieHeaders = result.cookies;
    if (setCookieHeaders) {
      log(colors.cyan, `   Set-Cookie Headers: ${Array.isArray(setCookieHeaders) ? setCookieHeaders.length : 1}`);
      const cookieArray = Array.isArray(setCookieHeaders) ? setCookieHeaders : [setCookieHeaders];
      
      const hasSessionToken = cookieArray.some(cookie => cookie.includes('session_token='));
      const hasCSRFToken = cookieArray.some(cookie => cookie.includes('XSRF-TOKEN='));
      const hasUserInfo = cookieArray.some(cookie => cookie.includes('user_info='));
      
      log(colors.cyan, `   Session Token Cookie: ${hasSessionToken ? 'Set' : 'Missing'}`);
      log(colors.cyan, `   CSRF Token Cookie: ${hasCSRFToken ? 'Set' : 'Missing'}`);
      log(colors.cyan, `   User Info Cookie: ${hasUserInfo ? 'Set' : 'Missing'}`);
      
      if (!hasSessionToken) {
        log(colors.red, '❌ CRITICAL: session_token cookie not set in response!');
        log(colors.yellow, '🔧 Check backend cookie setting logic');
      }
      
      return {
        success: true,
        cookies: cookieArray,
        csrfToken: result.data.csrfToken,
        user: result.data.user
      };
    } else {
      log(colors.red, '❌ CRITICAL: No Set-Cookie headers in login response!');
      return { success: false, error: 'No cookies set' };
    }
  } else {
    log(colors.red, `❌ Login failed: ${result.data?.message || result.error || result.status}`);
    log(colors.yellow, `   Response status: ${result.status}`);
    log(colors.yellow, `   Response data: ${JSON.stringify(result.data, null, 2)}`);
    if (result.data?.errors) {
      Object.entries(result.data.errors).forEach(([field, messages]) => {
        log(colors.red, `   ${field}: ${Array.isArray(messages) ? messages.join(', ') : messages}`);
      });
    }
    return { success: false };
  }
}

async function testAPIWithCookies(cookies, csrfToken) {
  log(colors.blue, '\n🌐 Testing API Request with Cookies...');
  
  // Parse cookies for the request
  const cookieString = Array.isArray(cookies) 
    ? cookies.map(cookie => cookie.split(';')[0]).join('; ')
    : cookies.split(';')[0];
  
  const result = await makeRequest(`${API_BASE_URL}/api/v1/companies`, {
    method: 'GET',
    credentials: 'include',
    headers: {
      'Cookie': cookieString,
      'x-csrf-token': csrfToken,
      'Origin': FRONTEND_URL,
      'Referer': FRONTEND_URL
    }
  });

  if (result.success && result.data.success) {
    log(colors.green, '✅ Companies API request successful');
    log(colors.cyan, `   Companies returned: ${Array.isArray(result.data.data) ? result.data.data.length : 'N/A'}`);
    return true;
  } else {
    log(colors.red, `❌ Companies API request failed: ${result.data?.message || result.error || result.status}`);
    log(colors.yellow, '🔧 This indicates the authentication flow is not working properly');
    
    // Additional debugging info
    if (result.status === 401) {
      log(colors.yellow, '   - Check if cookies are being sent correctly');
      log(colors.yellow, '   - Check if backend is validating session cookies');
      log(colors.yellow, '   - Check CORS credentials configuration');
    }
    
    return false;
  }
}

async function testAuthMe(cookies) {
  log(colors.blue, '\n👤 Testing /auth/web/me endpoint...');
  
  const cookieString = Array.isArray(cookies) 
    ? cookies.map(cookie => cookie.split(';')[0]).join('; ')
    : cookies.split(';')[0];
    
  const result = await makeRequest(`${API_BASE_URL}/api/v1/auth/web/me`, {
    method: 'GET',
    credentials: 'include',
    headers: {
      'Cookie': cookieString,
      'Origin': FRONTEND_URL
    }
  });

  if (result.success) {
    log(colors.green, '✅ /auth/web/me successful');
    log(colors.cyan, `   User ID: ${result.data?.id}`);
    log(colors.cyan, `   Username: ${result.data?.username}`);
    log(colors.cyan, `   Role: ${result.data?.role}`);
    return true;
  } else {
    log(colors.red, `❌ /auth/web/me failed: ${result.status} - ${result.data?.message || result.error}`);
    return false;
  }
}

async function runComprehensiveTest() {
  log(colors.magenta, '🚀 Starting Comprehensive Authentication Flow Test');
  log(colors.magenta, '='.repeat(60));
  
  let passedTests = 0;
  let totalTests = 4;
  
  // Test 1: CORS Preflight
  const corsPass = await testCORSPreflight();
  if (corsPass) passedTests++;
  
  // Test 2: Login
  const loginResult = await testLogin();
  if (loginResult.success) {
    passedTests++;
    
    // Test 3: Auth Me endpoint
    const authMePass = await testAPIWithCookies ? await testAuthMe(loginResult.cookies) : false;
    if (authMePass) passedTests++;
    
    // Test 4: Companies API
    const companiesPass = await testAPIWithCookies(loginResult.cookies, loginResult.csrfToken);
    if (companiesPass) passedTests++;
  } else {
    log(colors.yellow, '⏭️ Skipping API tests due to login failure');
  }
  
  // Summary
  log(colors.magenta, '\n' + '='.repeat(60));
  log(colors.magenta, '📊 Test Summary');
  log(colors.magenta, '='.repeat(60));
  
  if (passedTests === totalTests) {
    log(colors.green, `🎉 All tests passed! (${passedTests}/${totalTests})`);
    log(colors.green, '✅ Authentication flow is working correctly');
  } else {
    log(colors.red, `❌ ${totalTests - passedTests} tests failed (${passedTests}/${totalTests} passed)`);
    log(colors.yellow, '\n🔧 Troubleshooting Steps:');
    
    if (!corsPass) {
      log(colors.yellow, '   1. Check CORS_ORIGIN environment variable matches frontend URL');
      log(colors.yellow, '   2. Ensure CORS_CREDENTIALS=true in backend configuration');
    }
    
    if (!loginResult.success) {
      log(colors.yellow, '   3. Verify test credentials are correct');
      log(colors.yellow, '   4. Check backend authentication service');
    } else if (passedTests < totalTests) {
      log(colors.yellow, '   5. Check cookie setting in backend response');
      log(colors.yellow, '   6. Verify session token extraction in frontend');
      log(colors.yellow, '   7. Ensure Authorization headers are being sent');
    }
  }
  
  log(colors.cyan, '\n💡 Tip: Check browser Network tab and API server logs for detailed debugging');
}

// Run the test
runComprehensiveTest().catch(console.error);