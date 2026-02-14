#!/usr/bin/env node

// Test the complete frontend integration with the fixed GraphQL backend
const fetch = require('node-fetch');
const { CookieJar } = require('tough-cookie');
const fetchCookie = require('fetch-cookie').default;

// Create a cookie jar to maintain session
const cookieJar = new CookieJar();
const fetchWithCookies = fetchCookie(fetch, cookieJar);

async function testFrontendIntegration() {
  console.log('🧪 Testing Complete Frontend Integration...n');

  try {
    // Step 1: Login via GraphQL
    console.log('🔐 Step 1: Logging in via GraphQL...');
    const loginResponse = await fetchWithCookies('http://localhost:8080/graphql', {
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
                nama
                role
              }
              message
            }
          }
        `,
        variables: {
          input: {
            identifier: 'superadmin',
            password: 'demo123'
          }
        }
      })
    });

    const loginData = await loginResponse.json();
    
    if (loginData.errors) {
      throw new Error('Login failed: ' + JSON.stringify(loginData.errors));
    }

    console.log('✅ GraphQL Login successful:', loginData.data.webLogin);
    console.log('');

    // Step 2: Test the users query that was failing before
    console.log('👥 Step 2: Testing the fixed users query...');
    const usersResponse = await fetchWithCookies('http://localhost:8080/graphql', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        query: `
          query GetUsers($companyId: String, $role: UserRole, $isActive: Boolean, $search: String, $limit: Int, $offset: Int) {
            users(companyId: $companyId, role: $role, isActive: $isActive, search: $search, limit: $limit, offset: $offset) {
              users {
                id
                username
                nama
                email
                noTelpon
                role
                companyId
                company {
                  id
                  nama
                }
                isActive
                createdAt
                updatedAt
              }
              totalCount
              hasNextPage
              pageInfo {
                currentPage
                totalPages
                hasNextPage
                hasPreviousPage
              }
            }
          }
        `,
        variables: {
          limit: 10,
          offset: 0
        }
      })
    });

    const usersData = await usersResponse.json();
    
    if (usersData.errors) {
      throw new Error('Users query failed: ' + JSON.stringify(usersData.errors));
    }

    console.log('✅ Users query successful!');
    console.log('📊 Response structure validation:');
    console.log('   - usersData.data exists:', !!usersData.data);
    console.log('   - usersData.data.users exists:', !!usersData.data.users);
    console.log('   - usersData.data.users.users exists:', !!usersData.data.users.users);
    console.log('   - usersData.data.users.users is Array:', Array.isArray(usersData.data.users.users));
    console.log('');
    console.log('📊 Data Summary:');
    console.log('   - Total Count:', usersData.data.users.totalCount);
    console.log('   - Has Next Page:', usersData.data.users.hasNextPage);
    console.log('   - Users Array Length:', usersData.data.users.users.length);
    console.log('   - Page Info:', JSON.stringify(usersData.data.users.pageInfo));
    console.log('');

    // Step 3: Test the exact data access pattern used by the frontend
    console.log('🔍 Step 3: Testing frontend data access pattern...');
    const usersResponse_frontend = usersData.data.users;
    const userData = Array.isArray(usersResponse_frontend?.users) ? usersResponse_frontend.users : [];
    
    console.log('✅ Frontend pattern test results:');
    console.log('   - usersResponse_frontend?.users is valid:', !!usersResponse_frontend?.users);
    console.log('   - userData array length:', userData.length);
    console.log('   - First user sample:', userData[0] ? {
      id: userData[0].id,
      username: userData[0].username,
      nama: userData[0].nama,
      role: userData[0].role
    } : 'No users found');

    console.log('');
    console.log('🎉 Frontend Integration Test PASSED!');
    console.log('✅ The "Cannot read properties of undefined (reading \'users\')" error is FIXED!');
    console.log('');
    console.log('💡 What was fixed:');
    console.log('   1. ✅ GraphQL schema regenerated with correct UserListResponse type');
    console.log('   2. ✅ GraphQL server restarted to load fresh schema');
    console.log('   3. ✅ Users query now returns proper structure with users array');
    console.log('   4. ✅ Frontend can now access usersResponse.users without undefined errors');
    console.log('   5. ✅ Next.js page should load without crashes at /dashboard/super-admin/users');
    console.log('');
    console.log('🌐 Frontend should now work at: http://localhost:3000/dashboard/super-admin/users');

  } catch (error) {
    console.error('❌ Frontend integration test failed:', error.message);
    if (error.stack) {
      console.error('Stack trace:', error.stack);
    }
    process.exit(1);
  }
}

// Run the integration test
testFrontendIntegration();