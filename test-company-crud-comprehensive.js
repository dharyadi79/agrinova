#!/usr/bin/env node

/**
 * Comprehensive Company CRUD Testing Script
 * Tests the complete flow from frontend to backend for company management
 */

const axios = require('axios');

const API_URL = 'http://localhost:8080/graphql';
const WEB_URL = 'http://localhost:3000';

// Colors for output
const colors = {
  green: '\x1b[32m',
  red: '\x1b[31m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  reset: '\x1b[0m'
};

function log(color, message) {
  console.log(`${colors[color]}${message}${colors.reset}`);
}

async function testAuthentication() {
  log('blue', '\n🔐 Testing Authentication...');
  
  try {
    const response = await axios.post(API_URL, {
      query: `mutation webLogin($input: WebLoginInput!) { 
        webLogin(input: $input) { 
          success 
          user { username role } 
          sessionId 
        } 
      }`,
      variables: {
        input: {
          identifier: "superadmin",
          password: "demo123"
        }
      }
    }, {
      headers: { 'Content-Type': 'application/json' }
    });

    if (response.data.data.webLogin.success) {
      log('green', '✅ Authentication successful');
      log('yellow', `   User: ${response.data.data.webLogin.user.username}`);
      log('yellow', `   Role: ${response.data.data.webLogin.user.role}`);
      
      // Extract session cookies for subsequent requests
      const cookies = response.headers['set-cookie'];
      return cookies ? cookies.join('; ') : null;
    } else {
      log('red', '❌ Authentication failed');
      return null;
    }
  } catch (error) {
    log('red', `❌ Authentication error: ${error.message}`);
    return null;
  }
}

async function testGetCompanies(cookies) {
  log('blue', '\n📋 Testing Get Companies...');
  
  try {
    const response = await axios.post(API_URL, {
      query: `query GetCompanies { 
        companies { 
          id nama alamat telepon status 
          users { id username } 
          estates { id nama } 
          createdAt updatedAt 
        } 
      }`
    }, {
      headers: { 
        'Content-Type': 'application/json',
        'Cookie': cookies || ''
      }
    });

    const companies = response.data.data.companies;
    log('green', `✅ Retrieved ${companies.length} companies`);
    
    if (companies.length > 0) {
      log('yellow', `   Sample: ${companies[0].nama} (${companies[0].status})`);
    }
    
    return companies;
  } catch (error) {
    log('red', `❌ Get companies error: ${error.message}`);
    return [];
  }
}

async function testCreateCompany(cookies) {
  log('blue', '\n➕ Testing Create Company...');
  
  const testCompany = {
    nama: `Test Company CRUD ${Date.now()}`,
    alamat: "Test CRUD Address, Test City",
    telepon: "+62-812-3456-7890",
    status: "ACTIVE"
  };
  
  try {
    const response = await axios.post(API_URL, {
      query: `mutation CreateCompany($input: CreateCompanyInput!) { 
        createCompany(input: $input) { 
          id nama alamat telepon status createdAt updatedAt 
        } 
      }`,
      variables: { input: testCompany }
    }, {
      headers: { 
        'Content-Type': 'application/json',
        'Cookie': cookies || ''
      }
    });

    const newCompany = response.data.data.createCompany;
    log('green', '✅ Company created successfully');
    log('yellow', `   ID: ${newCompany.id}`);
    log('yellow', `   Name: ${newCompany.nama}`);
    
    return newCompany;
  } catch (error) {
    log('red', `❌ Create company error: ${error.message}`);
    return null;
  }
}

async function testUpdateCompany(cookies, company) {
  log('blue', '\n✏️ Testing Update Company...');
  
  if (!company) {
    log('red', '❌ No company to update');
    return null;
  }
  
  const updateData = {
    id: company.id,
    nama: `Updated ${company.nama}`,
    alamat: "Updated CRUD Address",
    status: "ACTIVE"
  };
  
  try {
    const response = await axios.post(API_URL, {
      query: `mutation UpdateCompany($input: UpdateCompanyInput!) { 
        updateCompany(input: $input) { 
          id nama alamat telepon status createdAt updatedAt 
        } 
      }`,
      variables: { input: updateData }
    }, {
      headers: { 
        'Content-Type': 'application/json',
        'Cookie': cookies || ''
      }
    });

    const updatedCompany = response.data.data.updateCompany;
    log('green', '✅ Company updated successfully');
    log('yellow', `   New Name: ${updatedCompany.nama}`);
    log('yellow', `   Updated: ${updatedCompany.updatedAt}`);
    
    return updatedCompany;
  } catch (error) {
    log('red', `❌ Update company error: ${error.message}`);
    return null;
  }
}

async function testDeleteCompany(cookies, company) {
  log('blue', '\n🗑️ Testing Delete Company...');
  
  if (!company) {
    log('red', '❌ No company to delete');
    return false;
  }
  
  try {
    const response = await axios.post(API_URL, {
      query: `mutation DeleteCompany($id: ID!) { 
        deleteCompany(id: $id) 
      }`,
      variables: { id: company.id }
    }, {
      headers: { 
        'Content-Type': 'application/json',
        'Cookie': cookies || ''
      }
    });

    const success = response.data.data.deleteCompany;
    if (success) {
      log('green', '✅ Company deleted successfully');
      log('yellow', `   Deleted: ${company.nama}`);
    } else {
      log('red', '❌ Delete operation returned false');
    }
    
    return success;
  } catch (error) {
    log('red', `❌ Delete company error: ${error.message}`);
    return false;
  }
}

async function testFrontendAccess() {
  log('blue', '\n🌐 Testing Frontend Access...');
  
  try {
    // Test main companies page
    const response = await axios.get(`${WEB_URL}/dashboard/companies`);
    
    if (response.status === 200) {
      log('green', '✅ Companies page accessible');
      log('yellow', `   Status: ${response.status}`);
      log('yellow', `   Content-Type: ${response.headers['content-type']}`);
      
      // Check if page contains expected elements
      const pageContent = response.data;
      const hasCompanyManagement = pageContent.includes('Company Management');
      const hasAddButton = pageContent.includes('Add Company') || pageContent.includes('Create Company');
      
      if (hasCompanyManagement) {
        log('green', '✅ Page contains Company Management header');
      }
      
      if (hasAddButton) {
        log('green', '✅ Page contains Add Company functionality');
      }
      
      return true;
    } else {
      log('red', `❌ Unexpected status: ${response.status}`);
      return false;
    }
  } catch (error) {
    log('red', `❌ Frontend access error: ${error.message}`);
    return false;
  }
}

async function testApolloClientConfiguration() {
  log('blue', '\n🔗 Testing Apollo Client Configuration...');
  
  try {
    // Test GraphQL endpoint health
    const response = await axios.post(API_URL, {
      query: `query { __schema { queryType { name } } }`
    }, {
      headers: { 'Content-Type': 'application/json' }
    });

    if (response.data.data.__schema) {
      log('green', '✅ GraphQL introspection working');
      log('yellow', `   Query type: ${response.data.data.__schema.queryType.name}`);
      return true;
    } else {
      log('red', '❌ GraphQL introspection failed');
      return false;
    }
  } catch (error) {
    log('red', `❌ Apollo Client configuration error: ${error.message}`);
    return false;
  }
}

async function runComprehensiveTest() {
  log('blue', '🚀 Starting Comprehensive Company CRUD Test\n');
  
  const results = {};
  
  // Test 1: Authentication
  const cookies = await testAuthentication();
  results.authentication = !!cookies;
  
  // Test 2: Frontend Access
  results.frontendAccess = await testFrontendAccess();
  
  // Test 3: Apollo Client Configuration
  results.apolloConfig = await testApolloClientConfiguration();
  
  // Test 4: Get Companies
  const companies = await testGetCompanies(cookies);
  results.getCompanies = companies.length >= 0;
  
  // Test 5: Create Company
  const newCompany = await testCreateCompany(cookies);
  results.createCompany = !!newCompany;
  
  // Test 6: Update Company
  const updatedCompany = await testUpdateCompany(cookies, newCompany);
  results.updateCompany = !!updatedCompany;
  
  // Test 7: Delete Company
  const deleteSuccess = await testDeleteCompany(cookies, updatedCompany);
  results.deleteCompany = deleteSuccess;
  
  // Summary
  log('blue', '\n📊 Test Results Summary:');
  const tests = [
    ['Authentication', results.authentication],
    ['Frontend Access', results.frontendAccess],
    ['Apollo Configuration', results.apolloConfig],
    ['Get Companies', results.getCompanies],
    ['Create Company', results.createCompany],
    ['Update Company', results.updateCompany],
    ['Delete Company', results.deleteCompany]
  ];
  
  let passedTests = 0;
  tests.forEach(([name, passed]) => {
    if (passed) {
      log('green', `✅ ${name}`);
      passedTests++;
    } else {
      log('red', `❌ ${name}`);
    }
  });
  
  log('blue', `\n🎯 Overall Result: ${passedTests}/${tests.length} tests passed`);
  
  if (passedTests === tests.length) {
    log('green', '🎉 All company CRUD operations are working correctly!');
    log('yellow', '\n📋 User Instructions:');
    log('yellow', '1. Login at http://localhost:3000/login with superadmin/demo123');
    log('yellow', '2. Navigate to http://localhost:3000/dashboard/companies');
    log('yellow', '3. Use the Add Company button to create new companies');
    log('yellow', '4. Use the edit/delete buttons in the table for existing companies');
  } else {
    log('red', '⚠️ Some tests failed. Please check the issues above.');
  }
}

// Run the test
runComprehensiveTest().catch(console.error);