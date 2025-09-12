// Cookie Debug Test Script for Agrinova Authentication
// Run this script in browser console after attempting login

console.log('🔍 COOKIE DEBUG TEST STARTING...');

// Test 1: Check current cookies
console.log('📋 Test 1: Current Cookie Status');
console.log('  All cookies:', document.cookie || 'No cookies found');
console.log('  Has session_token:', document.cookie.includes('session_token='));
console.log('  Has user_info:', document.cookie.includes('user_info='));
console.log('  Current domain:', window.location.hostname);
console.log('  Current protocol:', window.location.protocol);
console.log('  Current origin:', window.location.origin);

// Test 2: Test API connectivity
console.log('📡 Test 2: API Connectivity Test');
fetch('http://localhost:3001/health')
  .then(response => {
    console.log('  Health endpoint response:', response.status, response.statusText);
    return response.json();
  })
  .then(data => {
    console.log('  Health data:', data);
  })
  .catch(error => {
    console.error('  Health endpoint error:', error);
  });

// Test 3: Test CORS with credentials
console.log('🌐 Test 3: CORS with Credentials Test');
fetch('http://localhost:3001/api/v1/companies', {
  credentials: 'include',
  headers: {
    'Content-Type': 'application/json',
    'x-platform': 'WEB'
  }
})
  .then(response => {
    console.log('  Companies endpoint response:', response.status, response.statusText);
    console.log('  Response headers:', response.headers);
    return response.json();
  })
  .then(data => {
    console.log('  Companies data:', data);
  })
  .catch(error => {
    console.error('  Companies endpoint error:', error);
  });

// Test 4: Simulate login and monitor cookies
console.log('🔐 Test 4: Login Simulation (Use real credentials)');
console.log('  Run this manually: ');
console.log(`
  fetch('http://localhost:3001/api/v1/auth/login', {
    method: 'POST',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      'x-platform': 'WEB'
    },
    body: JSON.stringify({
      username: 'your-username',
      password: 'your-password',
      platform: 'WEB'
    })
  })
  .then(response => {
    console.log('Login response status:', response.status);
    console.log('Set-Cookie headers:', response.headers.get('set-cookie'));
    return response.json();
  })
  .then(data => {
    console.log('Login response data:', data);
    setTimeout(() => {
      console.log('Cookies after login:', document.cookie);
    }, 500);
  })
  .catch(error => {
    console.error('Login error:', error);
  });
`);

// Test 5: Browser security information
console.log('🛡️ Test 5: Browser Security Information');
console.log('  User Agent:', navigator.userAgent);
console.log('  Cookie Enabled:', navigator.cookieEnabled);
console.log('  Language:', navigator.language);
console.log('  Platform:', navigator.platform);

// Test 6: Network debugging
console.log('🔧 Test 6: Network Configuration');
console.log('  Location hostname:', location.hostname);
console.log('  Location port:', location.port);
console.log('  Location protocol:', location.protocol);
console.log('  Location origin:', location.origin);

// Test 7: Cookie parsing utility
function parseCookies() {
  const cookies = document.cookie.split(';').reduce((prev, current) => {
    const [name, ...value] = current.split('=');
    prev[name.trim()] = value.join('=');
    return prev;
  }, {});
  
  console.log('📋 Parsed Cookies:', cookies);
  return cookies;
}

console.log('🍪 Test 7: Cookie Parser');
parseCookies();

console.log('✅ COOKIE DEBUG TEST COMPLETED');
console.log('📋 SUMMARY:');
console.log('  - Check if session_token cookie is present after login');
console.log('  - Verify API endpoints respond correctly');
console.log('  - Ensure CORS is working with credentials');
console.log('  - Monitor browser console for cookie setting errors');

// Export for manual testing
window.cookieDebugTest = {
  parseCookies,
  testLogin: (username, password) => {
    return fetch('http://localhost:3001/api/v1/auth/login', {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        'x-platform': 'WEB'
      },
      body: JSON.stringify({
        username,
        password,
        platform: 'WEB'
      })
    })
    .then(response => {
      console.log('🔐 Login test response:', response.status);
      console.log('🔐 Set-Cookie headers:', response.headers.get('set-cookie'));
      return response.json();
    })
    .then(data => {
      console.log('🔐 Login test data:', data);
      setTimeout(() => {
        console.log('🍪 Cookies after login test:', document.cookie);
        parseCookies();
      }, 1000);
      return data;
    });
  }
};

console.log('🎮 Manual test functions available:');
console.log('  cookieDebugTest.parseCookies() - Parse current cookies');
console.log('  cookieDebugTest.testLogin(username, password) - Test login flow');