/**
 * Frontend Companies Page Debug Script
 * Test the frontend company functionality at localhost:3000/dashboard/companies
 */

// Configuration
const GRAPHQL_URL = 'http://localhost:8080/graphql';
const FRONTEND_URL = 'http://localhost:3000';
const CREDENTIALS = {
  identifier: 'superadmin',
  password: 'demo123'
};

/**
 * Test backend authentication and get session cookies
 */
async function testBackendAuth() {
  console.log('🔐 Testing backend authentication...');
  
  const response = await fetch(GRAPHQL_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      query: `
        mutation WebLogin($input: WebLoginInput!) {
          webLogin(input: $input) {
            success
            user {
              id
              username
              role
            }
            companies {
              id
              nama
            }
            sessionId
            message
          }
        }
      `,
      variables: {
        input: CREDENTIALS
      }
    })
  });

  const data = await response.json();
  
  if (data.errors) {
    console.error('❌ Backend auth errors:', data.errors);
    return null;
  }

  console.log('✅ Backend authentication successful');
  console.log('👤 User:', data.data.webLogin.user);
  console.log('🏢 Companies:', data.data.webLogin.companies?.length || 0);
  
  return data.data.webLogin;
}

/**
 * Test frontend page accessibility
 */
async function testFrontendAccess() {
  console.log('\n🌐 Testing frontend companies page...');
  
  try {
    const response = await fetch(`${FRONTEND_URL}/dashboard/companies`);
    
    if (!response.ok) {
      console.error(`❌ Frontend access failed: ${response.status} ${response.statusText}`);
      return false;
    }
    
    const html = await response.text();
    
    // Check for key elements in the HTML
    const checks = {
      'React App': html.includes('__next'),
      'Companies Component': html.includes('companies') || html.includes('Company'),
      'Dashboard Layout': html.includes('dashboard'),
      'Error Boundary': html.includes('error') && html.includes('boundary'),
      'Scripts Loading': html.includes('_next/static')
    };
    
    console.log('📋 Frontend page checks:');
    Object.entries(checks).forEach(([check, passed]) => {
      console.log(`  ${passed ? '✅' : '❌'} ${check}`);
    });
    
    // Check if there are any obvious errors in the HTML
    if (html.includes('404') || html.includes('not found')) {
      console.error('❌ Page returns 404 Not Found');
      return false;
    }
    
    if (html.includes('500') || html.includes('Internal Server Error')) {
      console.error('❌ Page returns 500 Internal Server Error');
      return false;
    }
    
    console.log('✅ Frontend page accessible');
    return true;
    
  } catch (error) {
    console.error('❌ Frontend access error:', error.message);
    return false;
  }
}

/**
 * Test companies GraphQL query from frontend perspective
 */
async function testFrontendGraphQL() {
  console.log('\n🔗 Testing frontend GraphQL integration...');
  
  // Simulate a frontend request to the GraphQL endpoint
  // This tests if the frontend can successfully query companies
  try {
    const response = await fetch(GRAPHQL_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        // Note: This won't have session cookies unless we log in first
      },
      body: JSON.stringify({
        query: `
          query GetCompanies {
            companies {
              id
              nama
              alamat
              telepon
              status
              users {
                id
                username
              }
              estates {
                id
                nama
              }
              createdAt
              updatedAt
            }
          }
        `
      })
    });
    
    const data = await response.json();
    
    if (data.errors) {
      console.log('⚠️ GraphQL requires authentication (expected)');
      console.log('   Error:', data.errors[0].message);
      return { requiresAuth: true, error: data.errors[0].message };
    }
    
    console.log('✅ GraphQL query successful (unexpected - should require auth)');
    return { requiresAuth: false, data: data.data };
    
  } catch (error) {
    console.error('❌ GraphQL query error:', error.message);
    return { error: error.message };
  }
}

/**
 * Test the authentication flow that frontend should use
 */
async function testFrontendAuthFlow() {
  console.log('\n🔄 Testing frontend authentication flow...');
  
  // Step 1: Login via GraphQL
  const loginResponse = await fetch(GRAPHQL_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      query: `
        mutation WebLogin($input: WebLoginInput!) {
          webLogin(input: $input) {
            success
            sessionId
          }
        }
      `,
      variables: {
        input: CREDENTIALS
      }
    })
  });
  
  // Extract cookies from login response
  const cookies = loginResponse.headers.get('set-cookie');
  
  if (!cookies) {
    console.error('❌ No cookies received from login');
    return false;
  }
  
  console.log('✅ Login successful, cookies received');
  
  // Step 2: Use cookies to query companies
  const companiesResponse = await fetch(GRAPHQL_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Cookie': cookies
    },
    body: JSON.stringify({
      query: `
        query GetCompanies {
          companies {
            id
            nama
            status
          }
        }
      `
    })
  });
  
  const companiesData = await companiesResponse.json();
  
  if (companiesData.errors) {
    console.error('❌ Companies query failed with cookies:', companiesData.errors);
    return false;
  }
  
  console.log('✅ Companies query successful with authentication');
  console.log(`📊 Found ${companiesData.data.companies.length} companies`);
  
  return true;
}

/**
 * Check Next.js server status
 */
async function checkNextJSServer() {
  console.log('\n🔧 Checking Next.js server status...');
  
  try {
    const response = await fetch(`${FRONTEND_URL}/_next/static/chunks`);
    console.log(`📡 Next.js server status: ${response.status}`);
    
    if (response.status === 404) {
      console.log('✅ Next.js server is running (404 expected for chunks route)');
      return true;
    }
    
    return response.ok;
    
  } catch (error) {
    console.error('❌ Next.js server error:', error.message);
    return false;
  }
}

/**
 * Check if user needs to log in to frontend first
 */
async function checkLoginRequirement() {
  console.log('\n🔐 Checking if login is required...');
  
  try {
    // Try to access a protected route
    const response = await fetch(`${FRONTEND_URL}/dashboard`);
    const html = await response.text();
    
    if (html.includes('login') || html.includes('signin') || html.includes('authentication')) {
      console.log('⚠️ Dashboard requires login - user needs to login at /login first');
      return true;
    }
    
    if (html.includes('companies') || html.includes('dashboard')) {
      console.log('✅ Dashboard accessible without explicit login');
      return false;
    }
    
    console.log('❓ Dashboard access status unclear');
    return null;
    
  } catch (error) {
    console.error('❌ Error checking login requirement:', error.message);
    return null;
  }
}

/**
 * Run comprehensive frontend tests
 */
async function runFrontendTests() {
  console.log('🚀 Starting Frontend Companies Tests...\n');
  
  try {
    // Test 1: Backend Authentication
    const auth = await testBackendAuth();
    
    // Test 2: Next.js Server
    const serverOk = await checkNextJSServer();
    
    // Test 3: Frontend Page Access
    const pageOk = await testFrontendAccess();
    
    // Test 4: Login Requirement
    const needsLogin = await checkLoginRequirement();
    
    // Test 5: GraphQL Integration
    const graphqlResult = await testFrontendGraphQL();
    
    // Test 6: Full Auth Flow
    const authFlowOk = await testFrontendAuthFlow();
    
    // Summary
    console.log('\n📋 Test Summary:');
    console.log(`✅ Backend GraphQL: ${auth ? 'Working' : 'Failed'}`);
    console.log(`✅ Next.js Server: ${serverOk ? 'Running' : 'Failed'}`);
    console.log(`✅ Companies Page: ${pageOk ? 'Accessible' : 'Failed'}`);
    console.log(`⚠️ Login Required: ${needsLogin ? 'Yes' : needsLogin === false ? 'No' : 'Unknown'}`);
    console.log(`✅ GraphQL Auth: ${authFlowOk ? 'Working' : 'Failed'}`);
    
    // Recommendations
    console.log('\n💡 Recommendations:');
    if (needsLogin) {
      console.log('   1. User must login at http://localhost:3000/login first');
      console.log('   2. Use credentials: superadmin / demo123');
      console.log('   3. Then access http://localhost:3000/dashboard/companies');
    }
    
    if (!authFlowOk) {
      console.log('   1. Check Apollo Client configuration');
      console.log('   2. Verify cookie handling in frontend');
      console.log('   3. Check CORS settings');
    }
    
  } catch (error) {
    console.error('💥 Test failed:', error.message);
  }
}

// Run the tests
runFrontendTests();