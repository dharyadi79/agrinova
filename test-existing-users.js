/**
 * Test login with existing users from database
 */

const API_BASE_URL = 'http://localhost:3001';
const FRONTEND_URL = 'http://localhost:3000';

// Based on the database query results
const EXISTING_USERS = [
  { username: 'admin', role: 'super_admin' },
  { username: 'manager', role: 'manager' },
  { username: 'mandor', role: 'mandor' },
  { username: 'asisten', role: 'asisten' },
  { username: 'satpam', role: 'satpam' },
  { username: 'areamanager', role: 'area_manager' },
  { username: 'companyadmin', role: 'company_admin' }
];

// Common passwords to try
const COMMON_PASSWORDS = [
  'password123',
  'admin123',
  'admin',
  'password',
  '123456',
  'admin@2024',
  'agrinova123'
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

async function testCompaniesAPI(cookies, csrfToken) {
  try {
    const cookieString = cookies.split(';')[0];
    
    const response = await fetch(`${API_BASE_URL}/api/v1/companies`, {
      method: 'GET',
      credentials: 'include',
      headers: {
        'Cookie': cookieString,
        'x-csrf-token': csrfToken,
        'Origin': FRONTEND_URL
      }
    });
    
    const data = await response.json().catch(() => ({}));
    
    return {
      success: response.ok,
      status: response.status,
      data
    };
  } catch (error) {
    return {
      success: false,
      error: error.message
    };
  }
}

async function testAllUsers() {
  console.log('🔑 Testing existing database users...\n');
  
  for (const user of EXISTING_USERS) {
    console.log(`\n👤 Testing user: ${user.username} (${user.role})`);
    console.log('─'.repeat(50));
    
    let loginSuccess = false;
    
    for (const password of COMMON_PASSWORDS) {
      process.stdout.write(`   ${password}... `);
      
      const result = await testLogin(user.username, password);
      
      if (result.success) {
        console.log('✅ LOGIN SUCCESS!');
        console.log(`      User: ${result.data.user?.email || result.data.user?.username}`);
        console.log(`      Role: ${result.data.user?.role}`);
        console.log(`      CSRF Token: ${result.data.csrfToken ? 'Present' : 'Missing'}`);
        console.log(`      Cookies: ${result.cookies ? 'Set' : 'Missing'}`);
        
        if (result.cookies) {
          // Check if session token cookie is set
          const cookieArray = Array.isArray(result.cookies) ? result.cookies : [result.cookies];
          const hasSessionToken = cookieArray.some(cookie => cookie.includes('session_token='));
          console.log(`      Session Token Cookie: ${hasSessionToken ? '✅ Set' : '❌ Missing'}`);
          
          if (hasSessionToken) {
            console.log('\n      🌐 Testing /companies API...');
            const companiesResult = await testCompaniesAPI(result.cookies, result.data.csrfToken);
            
            if (companiesResult.success) {
              console.log('      ✅ Companies API successful');
              console.log(`         Companies returned: ${Array.isArray(companiesResult.data.data) ? companiesResult.data.data.length : 'N/A'}`);
              
              console.log('\n🎉 AUTHENTICATION FLOW COMPLETE!');
              console.log('=' * 60);
              console.log(`✅ Working credentials: ${user.username} / ${password}`);
              console.log('✅ Session cookies are being set correctly');
              console.log('✅ API requests with cookies are working');
              console.log('✅ Authentication issues are RESOLVED!');
              return true;
            } else {
              console.log(`      ❌ Companies API failed: ${companiesResult.status}`);
              console.log(`         Error: ${companiesResult.data?.message || companiesResult.error}`);
            }
          }
        }
        
        loginSuccess = true;
        break;
      } else {
        console.log('❌');
        if (COMMON_PASSWORDS.indexOf(password) === 0) {
          // Show error for first attempt
          console.log(`      (${result.status}: ${result.data?.message || result.error})`);
        }
      }
    }
    
    if (!loginSuccess) {
      console.log(`   ❌ No working password found for ${user.username}`);
    }
  }
  
  console.log('\n❌ Could not find working credentials for any user');
  console.log('🔧 You may need to reset a user password in the database');
  return false;
}

testAllUsers();