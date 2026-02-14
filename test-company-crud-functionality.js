#!/usr/bin/env node

/**
 * Comprehensive test script for Company CRUD functionality in Agrinova
 * Tests both authentication and create company operations
 */

const http = require('http');

console.log('🧪 Testing Company CRUD Functionality in Agrinova');
console.log('================================================');

// Function to make GraphQL requests
function makeGraphQLRequest(query, variables = {}, cookies = '') {
  return new Promise((resolve, reject) => {
    const postData = JSON.stringify({
      query,
      variables
    });

    const options = {
      hostname: 'localhost',
      port: 8080,
      path: '/graphql',
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(postData),
        ...(cookies && { 'Cookie': cookies })
      }
    };

    const req = http.request(options, (res) => {
      let data = '';
      
      res.on('data', (chunk) => {
        data += chunk;
      });
      
      res.on('end', () => {
        try {
          const response = {
            data: JSON.parse(data),
            statusCode: res.statusCode,
            headers: res.headers
          };
          resolve(response);
        } catch (error) {
          reject(new Error(`Failed to parse response: ${error.message}\nRaw data: ${data}`));
        }
      });
    });

    req.on('error', (error) => {
      reject(error);
    });

    req.write(postData);
    req.end();
  });
}

// Test 1: Authentication (webLogin)
async function testAuthentication() {
  console.log('\n1. Testing Authentication (webLogin)...');
  
  const loginQuery = `
    mutation WebLogin($input: WebLoginInput!) {
      webLogin(input: $input) {
        success
        user {
          id
          username
          nama
          role
        }
        sessionId
        message
      }
    }
  `;
  
  const loginVariables = {
    input: {
      identifier: "superadmin",
      password: "demo123"
    }
  };
  
  try {
    const response = await makeGraphQLRequest(loginQuery, loginVariables);
    
    if (response.data.errors) {
      console.log('❌ Login failed:', response.data.errors[0].message);
      return null;
    }
    
    if (response.data.data.webLogin.success) {
      console.log('✅ Login successful');
      console.log(`   User: ${response.data.data.webLogin.user.username} (${response.data.data.webLogin.user.role})`);
      console.log(`   Session ID: ${response.data.data.webLogin.sessionId}`);
      
      // Extract cookies from response headers
      const setCookieHeaders = response.headers['set-cookie'] || [];
      const cookies = setCookieHeaders.map(cookie => cookie.split(';')[0]).join('; ');
      console.log(`   Cookies: ${cookies}`);
      
      return cookies;
    } else {
      console.log('❌ Login failed:', response.data.data.webLogin.message);
      return null;
    }
  } catch (error) {
    console.log('❌ Login error:', error.message);
    return null;
  }
}

// Test 2: Get existing companies
async function testGetCompanies(cookies) {
  console.log('\n2. Testing Get Companies...');
  
  const companiesQuery = `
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
  `;
  
  try {
    const response = await makeGraphQLRequest(companiesQuery, {}, cookies);
    
    if (response.data.errors) {
      console.log('❌ Get companies failed:', response.data.errors[0].message);
      return false;
    }
    
    const companies = response.data.data.companies;
    console.log(`✅ Retrieved ${companies.length} companies`);
    
    if (companies.length > 0) {
      console.log('   Sample company:', {
        id: companies[0].id,
        nama: companies[0].nama,
        status: companies[0].status,
        users: companies[0].users.length,
        estates: companies[0].estates.length
      });
    }
    
    return true;
  } catch (error) {
    console.log('❌ Get companies error:', error.message);
    return false;
  }
}

// Test 3: Create new company
async function testCreateCompany(cookies) {
  console.log('\n3. Testing Create Company...');
  
  const createCompanyMutation = `
    mutation CreateCompany($input: CreateCompanyInput!) {
      createCompany(input: $input) {
        id
        nama
        alamat
        telepon
        status
        createdAt
        updatedAt
      }
    }
  `;
  
  const companyInput = {
    input: {
      nama: "Test Company " + Date.now(),
      alamat: "Test Address, Test City",
      telepon: "+6281234567890",
      status: "ACTIVE"
    }
  };
  
  try {
    const response = await makeGraphQLRequest(createCompanyMutation, companyInput, cookies);
    
    if (response.data.errors) {
      console.log('❌ Create company failed:', response.data.errors[0].message);
      console.log('   Full error details:', JSON.stringify(response.data.errors, null, 2));
      return null;
    }
    
    const newCompany = response.data.data.createCompany;
    console.log('✅ Company created successfully');
    console.log('   Company details:', {
      id: newCompany.id,
      nama: newCompany.nama,
      alamat: newCompany.alamat,
      telepon: newCompany.telepon,
      status: newCompany.status,
      createdAt: newCompany.createdAt
    });
    
    return newCompany.id;
  } catch (error) {
    console.log('❌ Create company error:', error.message);
    return null;
  }
}

// Test 4: Verify created company
async function testVerifyCreatedCompany(cookies, companyId) {
  console.log('\n4. Testing Verify Created Company...');
  
  const getCompanyQuery = `
    query GetCompany($id: ID!) {
      company(id: $id) {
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
  `;
  
  try {
    const response = await makeGraphQLRequest(getCompanyQuery, { id: companyId }, cookies);
    
    if (response.data.errors) {
      console.log('❌ Get company failed:', response.data.errors[0].message);
      return false;
    }
    
    const company = response.data.data.company;
    if (company) {
      console.log('✅ Created company verified successfully');
      console.log('   Company details:', {
        id: company.id,
        nama: company.nama,
        alamat: company.alamat,
        telepon: company.telepon,
        status: company.status
      });
      return true;
    } else {
      console.log('❌ Created company not found');
      return false;
    }
  } catch (error) {
    console.log('❌ Verify company error:', error.message);
    return false;
  }
}

// Test 5: Frontend accessibility check
async function testFrontendAccessibility() {
  console.log('\n5. Testing Frontend Accessibility...');
  
  return new Promise((resolve) => {
    const options = {
      hostname: 'localhost',
      port: 3000,
      path: '/dashboard/companies',
      method: 'GET',
      timeout: 5000
    };

    const req = http.request(options, (res) => {
      if (res.statusCode === 200) {
        console.log('✅ Frontend companies page accessible (HTTP 200)');
        resolve(true);
      } else {
        console.log(`❌ Frontend companies page returned HTTP ${res.statusCode}`);
        resolve(false);
      }
    });

    req.on('error', (error) => {
      console.log('❌ Frontend accessibility error:', error.message);
      resolve(false);
    });

    req.on('timeout', () => {
      console.log('❌ Frontend accessibility timeout');
      req.destroy();
      resolve(false);
    });

    req.end();
  });
}

// Main test execution
async function runTests() {
  console.log('Starting comprehensive Company CRUD tests...\n');
  
  let testResults = {
    authentication: false,
    getCompanies: false,
    createCompany: false,
    verifyCompany: false,
    frontendAccessible: false
  };
  
  // Test 1: Authentication
  const cookies = await testAuthentication();
  testResults.authentication = !!cookies;
  
  if (!cookies) {
    console.log('\n❌ Cannot proceed without authentication');
    return testResults;
  }
  
  // Test 2: Get Companies
  testResults.getCompanies = await testGetCompanies(cookies);
  
  // Test 3: Create Company
  const newCompanyId = await testCreateCompany(cookies);
  testResults.createCompany = !!newCompanyId;
  
  // Test 4: Verify Created Company
  if (newCompanyId) {
    testResults.verifyCompany = await testVerifyCreatedCompany(cookies, newCompanyId);
  }
  
  // Test 5: Frontend Accessibility
  testResults.frontendAccessible = await testFrontendAccessibility();
  
  // Summary
  console.log('\n' + '='.repeat(50));
  console.log('TEST RESULTS SUMMARY');
  console.log('='.repeat(50));
  
  const totalTests = Object.keys(testResults).length;
  const passedTests = Object.values(testResults).filter(result => result).length;
  
  console.log(`Authentication:        ${testResults.authentication ? '✅ PASS' : '❌ FAIL'}`);
  console.log(`Get Companies:         ${testResults.getCompanies ? '✅ PASS' : '❌ FAIL'}`);
  console.log(`Create Company:        ${testResults.createCompany ? '✅ PASS' : '❌ FAIL'}`);
  console.log(`Verify Company:        ${testResults.verifyCompany ? '✅ PASS' : '❌ FAIL'}`);
  console.log(`Frontend Accessible:   ${testResults.frontendAccessible ? '✅ PASS' : '❌ FAIL'}`);
  
  console.log(`\nOVERALL: ${passedTests}/${totalTests} tests passed`);
  
  if (testResults.createCompany) {
    console.log('\n🎉 GOOD NEWS: Create New Company functionality is working!');
    console.log('\nTo use the functionality:');
    console.log('1. Login at http://localhost:3000/login with superadmin/demo123');
    console.log('2. Navigate to http://localhost:3000/dashboard/companies');
    console.log('3. Click "Add Company" button');
    console.log('4. Fill in the form and click "Create Company"');
  } else {
    console.log('\n❌ Create New Company functionality needs investigation');
  }
  
  return testResults;
}

// Run the tests
runTests().catch(console.error);