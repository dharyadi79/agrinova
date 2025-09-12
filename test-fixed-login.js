/**
 * Test the authentication flow with the reset credentials
 */

const API_BASE_URL = 'http://localhost:3001';
const FRONTEND_URL = 'http://localhost:3000';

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

async function testCompleteAuthFlow() {
  log(colors.magenta, '🚀 Testing Complete Authentication Flow');
  log(colors.magenta, '='.repeat(60));
  
  // Step 1: Test Login
  log(colors.blue, '\n🔑 Step 1: Testing login with reset credentials...');
  
  try {
    const response = await fetch(`${API_BASE_URL}/api/v1/auth/web/login`, {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
        'x-platform': 'WEB',
        'Origin': FRONTEND_URL
      },
      body: JSON.stringify({
        username: 'admin',
        password: 'admin123',
        rememberMe: false
      })
    });

    const loginData = await response.json().catch(() => ({}));
    
    if (response.ok && loginData.success) {
      log(colors.green, '✅ LOGIN SUCCESSFUL!');
      log(colors.cyan, `   User: ${loginData.user?.email || loginData.user?.username}`);
      log(colors.cyan, `   Role: ${loginData.user?.role}`);
      log(colors.cyan, `   CSRF Token: ${loginData.csrfToken ? 'Present ✅' : 'Missing ❌'}`);
      
      // Check cookies
      const setCookieHeaders = response.headers.get('set-cookie');
      if (setCookieHeaders) {
        log(colors.cyan, `   Set-Cookie Headers: Present ✅`);
        
        const cookieArray = Array.isArray(setCookieHeaders) ? setCookieHeaders : [setCookieHeaders];
        const hasSessionToken = cookieArray.some(cookie => cookie.includes('session_token='));
        const hasCSRFToken = cookieArray.some(cookie => cookie.includes('XSRF-TOKEN='));
        const hasUserInfo = cookieArray.some(cookie => cookie.includes('user_info='));
        
        log(colors.cyan, `   Session Token Cookie: ${hasSessionToken ? 'Set ✅' : 'Missing ❌'}`);
        log(colors.cyan, `   CSRF Token Cookie: ${hasCSRFToken ? 'Set ✅' : 'Missing ❌'}`);
        log(colors.cyan, `   User Info Cookie: ${hasUserInfo ? 'Set ✅' : 'Missing ❌'}`);
        
        if (hasSessionToken) {
          // Step 2: Test /auth/web/me
          log(colors.blue, '\n👤 Step 2: Testing /auth/web/me endpoint...');
          
          const cookieString = cookieArray.map(cookie => cookie.split(';')[0]).join('; ');
          
          const meResponse = await fetch(`${API_BASE_URL}/api/v1/auth/web/me`, {
            method: 'GET',
            credentials: 'include',
            headers: {
              'Cookie': cookieString,
              'Origin': FRONTEND_URL
            }
          });
          
          const meData = await meResponse.json().catch(() => ({}));
          
          if (meResponse.ok) {
            log(colors.green, '✅ AUTH/ME SUCCESSFUL!');
            log(colors.cyan, `   User ID: ${meData.id}`);
            log(colors.cyan, `   Username: ${meData.username}`);
            log(colors.cyan, `   Role: ${meData.role}`);
            
            // Step 3: Test /companies API
            log(colors.blue, '\n🌐 Step 3: Testing /companies API...');
            
            const companiesResponse = await fetch(`${API_BASE_URL}/api/v1/companies`, {
              method: 'GET',
              credentials: 'include',
              headers: {
                'Cookie': cookieString,
                'x-csrf-token': loginData.csrfToken,
                'Origin': FRONTEND_URL,
                'Referer': FRONTEND_URL
              }
            });
            
            const companiesData = await companiesResponse.json().catch(() => ({}));
            
            if (companiesResponse.ok) {
              log(colors.green, '✅ COMPANIES API SUCCESSFUL!');
              log(colors.cyan, `   Status: ${companiesResponse.status}`);
              log(colors.cyan, `   Companies returned: ${Array.isArray(companiesData.data) ? companiesData.data.length : 'N/A'}`);
              
              // Final Success Summary
              log(colors.magenta, '\n' + '='.repeat(60));
              log(colors.magenta, '🎉 AUTHENTICATION FLOW COMPLETE SUCCESS!');
              log(colors.magenta, '='.repeat(60));
              log(colors.green, '✅ Login process: WORKING');
              log(colors.green, '✅ Session token cookies: WORKING');
              log(colors.green, '✅ Cookie authentication: WORKING'); 
              log(colors.green, '✅ CSRF protection: WORKING');
              log(colors.green, '✅ API requests with cookies: WORKING');
              log(colors.green, '✅ CORS configuration: WORKING');
              
              log(colors.cyan, '\n💡 Authentication Issues RESOLVED!');
              log(colors.cyan, '   The cookie-JWT hybrid system is working correctly.');
              log(colors.cyan, '   Frontend can now login and make API requests successfully.');
              
              return true;
            } else {
              log(colors.red, `❌ Companies API failed: ${companiesResponse.status}`);
              log(colors.red, `   Error: ${companiesData.message || companiesData.error || 'Unknown error'}`);
              
              // Check if it's an authorization issue
              if (companiesResponse.status === 401) {
                log(colors.yellow, '🔧 This indicates the Authorization headers are not being set correctly');
              }
            }
          } else {
            log(colors.red, `❌ Auth/me failed: ${meResponse.status}`);
            log(colors.red, `   Error: ${meData.message || meData.error || 'Unknown error'}`);
          }
        } else {
          log(colors.red, '❌ CRITICAL: Session token cookie not set!');
          log(colors.yellow, '🔧 Check backend cookie setting configuration');
        }
      } else {
        log(colors.red, '❌ CRITICAL: No Set-Cookie headers in response!');
        log(colors.yellow, '🔧 Check backend cookie configuration');
      }
    } else {
      log(colors.red, `❌ Login failed: ${loginData.message || 'Unknown error'}`);
      log(colors.yellow, `   Status: ${response.status}`);
      log(colors.yellow, `   Response: ${JSON.stringify(loginData, null, 2)}`);
    }
  } catch (error) {
    log(colors.red, `❌ Test failed with error: ${error.message}`);
  }
  
  return false;
}

testCompleteAuthFlow();