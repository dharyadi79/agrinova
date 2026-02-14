#!/usr/bin/env node

// Test script untuk debug masalah company management
// Menguji authentication dan GraphQL operations secara berurutan

const graphqlUrl = 'http://localhost:8080/graphql';

// Helper untuk fetch dengan error handling
async function makeGraphQLRequest(query, variables = {}, cookies = '') {
  try {
    const response = await fetch(graphqlUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
        ...(cookies && { 'Cookie': cookies })
      },
      body: JSON.stringify({ query, variables })
    });

    const result = await response.json();
    
    console.log('🔍 GraphQL Response:', {
      status: response.status,
      hasData: !!result.data,
      hasErrors: !!result.errors,
      setCookie: response.headers.get('set-cookie')
    });

    if (result.errors) {
      console.log('❌ GraphQL Errors:', result.errors);
    }

    return {
      data: result.data,
      errors: result.errors,
      cookies: response.headers.get('set-cookie')
    };
  } catch (error) {
    console.error('❌ Request Error:', error.message);
    return { error: error.message };
  }
}

async function testCompanyDebug() {
  console.log('🚀 Testing Company Management Debug');
  console.log('=====================================\n');

  let sessionCookies = '';

  // Step 1: Test webLogin
  console.log('📝 Step 1: Testing webLogin mutation');
  const loginQuery = `
    mutation {
      webLogin(input: { 
        identifier: "superadmin", 
        password: "demo123" 
      }) {
        success
        user {
          username
          role
        }
        companies {
          id
          nama
        }
        message
        sessionId
      }
    }
  `;

  const loginResult = await makeGraphQLRequest(loginQuery);
  
  if (loginResult.data?.webLogin?.success) {
    console.log('✅ Login successful');
    console.log('👤 User:', loginResult.data.webLogin.user);
    console.log('🏢 Companies count:', loginResult.data.webLogin.companies.length);
    
    // Extract cookies from login response
    if (loginResult.cookies) {
      sessionCookies = loginResult.cookies;
      console.log('🍪 Session cookies received:', sessionCookies.substring(0, 100) + '...');
    }
  } else {
    console.log('❌ Login failed:', loginResult.data?.webLogin?.message || 'Unknown error');
    return;
  }

  console.log('\n');

  // Step 2: Test currentUser query dengan cookies
  console.log('📝 Step 2: Testing currentUser query with session cookies');
  const currentUserQuery = `
    query {
      currentUser {
        success
        user {
          username
          role
        }
        companies {
          id
          nama
        }
      }
    }
  `;

  const currentUserResult = await makeGraphQLRequest(currentUserQuery, {}, sessionCookies);
  
  if (currentUserResult.data?.currentUser?.success) {
    console.log('✅ currentUser query successful');
    console.log('👤 User verified:', currentUserResult.data.currentUser.user);
  } else {
    console.log('❌ currentUser query failed');
  }

  console.log('\n');

  // Step 3: Test companies query dengan cookies
  console.log('📝 Step 3: Testing companies query with session cookies');
  const companiesQuery = `
    query {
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
      }
    }
  `;

  const companiesResult = await makeGraphQLRequest(companiesQuery, {}, sessionCookies);
  
  if (companiesResult.data?.companies) {
    console.log('✅ Companies query successful');
    console.log('🏢 Companies found:', companiesResult.data.companies.length);
    console.log('📋 Sample companies:', companiesResult.data.companies.slice(0, 3).map(c => ({ id: c.id, nama: c.nama })));
  } else {
    console.log('❌ Companies query failed');
    if (companiesResult.errors) {
      console.log('❌ Errors:', companiesResult.errors);
    }
  }

  console.log('\n');

  // Step 4: Test createCompany mutation dengan cookies
  console.log('📝 Step 4: Testing createCompany mutation with session cookies');
  const createCompanyQuery = `
    mutation {
      createCompany(input: {
        nama: "Test Company Debug ${Date.now()}"
        alamat: "Test Address Debug"
        telepon: "081234567890"
      }) {
        id
        nama
        alamat
        status
        createdAt
      }
    }
  `;

  const createResult = await makeGraphQLRequest(createCompanyQuery, {}, sessionCookies);
  
  if (createResult.data?.createCompany) {
    console.log('✅ Create company successful');
    console.log('🏢 Created company:', createResult.data.createCompany);
  } else {
    console.log('❌ Create company failed');
    if (createResult.errors) {
      console.log('❌ Errors:', createResult.errors);
    }
  }

  console.log('\n');

  // Step 5: Test companies query lagi untuk memverifikasi data baru
  console.log('📝 Step 5: Re-testing companies query to verify new data');
  const companiesResult2 = await makeGraphQLRequest(companiesQuery, {}, sessionCookies);
  
  if (companiesResult2.data?.companies) {
    console.log('✅ Companies query successful (after create)');
    console.log('🏢 Total companies now:', companiesResult2.data.companies.length);
    
    const newCompanies = companiesResult2.data.companies.filter(c => c.nama.includes('Test Company Debug'));
    console.log('🆕 New test companies:', newCompanies.length);
  }

  console.log('\n=====================================');
  console.log('🎯 SUMMARY:');
  console.log('- Login:', loginResult.data?.webLogin?.success ? '✅ Working' : '❌ Failed');
  console.log('- CurrentUser:', currentUserResult.data?.currentUser?.success ? '✅ Working' : '❌ Failed');
  console.log('- Companies Query:', companiesResult.data?.companies ? '✅ Working' : '❌ Failed');
  console.log('- Create Company:', createResult.data?.createCompany ? '✅ Working' : '❌ Failed');
  
  if (sessionCookies) {
    console.log('🍪 Session cookies:', sessionCookies ? '✅ Present' : '❌ Missing');
  }
}

// Run the test
testCompanyDebug().catch(console.error);