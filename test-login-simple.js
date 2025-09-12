/**
 * Simple Login Test with Multiple Credentials
 */

const API_BASE_URL = 'http://localhost:3001';
const FRONTEND_URL = 'http://localhost:3000';

const TEST_CREDENTIALS = [
  { username: 'superadmin', password: 'superadmin123' },
  { username: 'admin', password: 'admin123' },
  { username: 'mandor1', password: 'password123' },
  { username: 'asisten1', password: 'password123' },
  { username: 'manager1', password: 'password123' },
  { username: 'satpam1', password: 'password123' },
  // Common admin credentials
  { username: 'admin', password: 'admin' },
  { username: 'admin', password: 'password' },
  { username: 'superadmin', password: 'admin' },
  { username: 'superadmin', password: 'password' },
];

async function testLogin(username, password) {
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
        username,
        password,
        rememberMe: false
      })
    });

    const data = await response.json().catch(() => ({}));
    
    return {
      success: response.ok && data.success,
      status: response.status,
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

async function testAllCredentials() {
  console.log('🔑 Testing multiple credential combinations...\n');
  
  for (const creds of TEST_CREDENTIALS) {
    process.stdout.write(`Testing ${creds.username}/${creds.password}... `);
    
    const result = await testLogin(creds.username, creds.password);
    
    if (result.success) {
      console.log('✅ SUCCESS!');
      console.log(`   User: ${result.data.user?.email || result.data.user?.username}`);
      console.log(`   Role: ${result.data.user?.role}`);
      console.log(`   Cookies: ${result.cookies ? 'Set' : 'None'}`);
      
      // If successful, test the companies endpoint
      if (result.cookies) {
        console.log('\n🌐 Testing /companies endpoint...');
        const cookieString = result.cookies.split(';')[0];
        
        try {
          const companiesResponse = await fetch(`${API_BASE_URL}/api/v1/companies`, {
            method: 'GET',
            credentials: 'include',
            headers: {
              'Cookie': cookieString,
              'x-csrf-token': result.data.csrfToken,
              'Origin': FRONTEND_URL
            }
          });
          
          const companiesData = await companiesResponse.json().catch(() => ({}));
          
          if (companiesResponse.ok) {
            console.log('✅ Companies endpoint successful');
            console.log(`   Companies count: ${Array.isArray(companiesData.data) ? companiesData.data.length : 'N/A'}`);
          } else {
            console.log(`❌ Companies endpoint failed: ${companiesResponse.status}`);
            console.log(`   Error: ${companiesData.message || 'Unknown error'}`);
          }
        } catch (error) {
          console.log(`❌ Companies request error: ${error.message}`);
        }
      }
      
      return true; // Stop after first success
    } else {
      console.log('❌');
      // Only show detailed error for first few attempts
      if (TEST_CREDENTIALS.indexOf(creds) < 3) {
        console.log(`      Status: ${result.status}, Error: ${result.data?.message || result.error}`);
      }
    }
  }
  
  console.log('\n❌ None of the test credentials worked');
  console.log('🔧 This suggests either:');
  console.log('   1. Database needs to be seeded with test users');
  console.log('   2. Different credentials are required');
  console.log('   3. Authentication service has an issue');
  
  return false;
}

testAllCredentials();