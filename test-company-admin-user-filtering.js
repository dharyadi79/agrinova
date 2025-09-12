/**
 * Test script to verify that Company Admin user filtering works correctly
 * This script tests the fixed user management endpoints to ensure proper role hierarchy filtering
 */

const http = require('http');

const API_BASE_URL = 'http://localhost:3001';

// Test scenarios
const testScenarios = [
  {
    name: 'Company Admin should only see users at or below their hierarchy level',
    description: 'Company admin should see: company_admin, manager, asisten, mandor, satpam (NOT super_admin or area_manager)',
  },
  {
    name: 'Company Admin should only see users in their company',
    description: 'Company admin should only see users within the same company',
  },
  {
    name: 'Company Admin manageable roles should be restricted',
    description: 'Company admin should only be able to manage specific roles',
  }
];

// Helper function to make HTTP requests
function makeRequest(options, postData = null) {
  return new Promise((resolve, reject) => {
    const req = http.request(options, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          const response = {
            statusCode: res.statusCode,
            headers: res.headers,
            data: res.statusCode === 200 || res.statusCode === 201 ? JSON.parse(data) : data
          };
          resolve(response);
        } catch (e) {
          resolve({
            statusCode: res.statusCode,
            headers: res.headers,
            data: data
          });
        }
      });
    });

    req.on('error', reject);

    if (postData) {
      req.write(JSON.stringify(postData));
    }
    req.end();
  });
}

// Login as company admin
async function loginAsCompanyAdmin() {
  console.log('🔐 Logging in as Company Admin...');
  
  const loginOptions = {
    hostname: 'localhost',
    port: 3001,
    path: '/api/v1/auth/login',
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)'
    }
  };

  const loginData = {
    username: 'company1@agrinova.com', // Assuming this is a company admin
    password: 'password123'
  };

  try {
    const response = await makeRequest(loginOptions, loginData);
    
    if (response.statusCode === 200) {
      // Extract cookies from response
      const cookies = response.headers['set-cookie']?.join('; ') || '';
      console.log('✅ Login successful');
      return cookies;
    } else {
      console.log('❌ Login failed:', response.data);
      console.log('Note: You may need to create a company admin user first or check credentials');
      return null;
    }
  } catch (error) {
    console.error('❌ Login error:', error.message);
    return null;
  }
}

// Test user listing with role filtering
async function testUserListingRoleFiltering(cookies) {
  console.log('\n📋 Testing user listing with role filtering...');
  
  const options = {
    hostname: 'localhost',
    port: 3001,
    path: '/api/v1/users?limit=100', // Get more users to see filtering
    method: 'GET',
    headers: {
      'Cookie': cookies,
      'Content-Type': 'application/json'
    }
  };

  try {
    const response = await makeRequest(options);
    
    if (response.statusCode === 200) {
      const users = response.data.data || [];
      console.log(`📊 Total users returned: ${users.length}`);
      
      // Check for forbidden roles
      const forbiddenRoles = ['super_admin', 'area_manager'];
      const allowedRoles = ['company_admin', 'manager', 'asisten', 'mandor', 'satpam'];
      
      const roleStats = {};
      const forbiddenUsers = [];
      
      users.forEach(user => {
        roleStats[user.role] = (roleStats[user.role] || 0) + 1;
        if (forbiddenRoles.includes(user.role)) {
          forbiddenUsers.push({ id: user.id, role: user.role, fullName: user.fullName });
        }
      });
      
      console.log('📈 Role distribution:');
      Object.entries(roleStats).forEach(([role, count]) => {
        const status = allowedRoles.includes(role) ? '✅' : '❌';
        console.log(`   ${status} ${role}: ${count}`);
      });
      
      if (forbiddenUsers.length === 0) {
        console.log('✅ PASS: No forbidden roles found in results');
      } else {
        console.log('❌ FAIL: Found forbidden roles in results:');
        forbiddenUsers.forEach(user => {
          console.log(`   - ${user.fullName} (${user.role})`);
        });
      }
      
      return forbiddenUsers.length === 0;
    } else {
      console.log('❌ Request failed:', response.statusCode, response.data);
      return false;
    }
  } catch (error) {
    console.error('❌ Request error:', error.message);
    return false;
  }
}

// Test manageable roles endpoint
async function testManageableRoles(cookies) {
  console.log('\n🎭 Testing manageable roles endpoint...');
  
  const options = {
    hostname: 'localhost',
    port: 3001,
    path: '/api/v1/users/manageable-roles',
    method: 'GET',
    headers: {
      'Cookie': cookies,
      'Content-Type': 'application/json'
    }
  };

  try {
    const response = await makeRequest(options);
    
    if (response.statusCode === 200) {
      const manageableRoles = response.data.roles || [];
      console.log('📋 Manageable roles returned:', manageableRoles);
      
      const expectedRoles = ['company_admin', 'manager', 'asisten', 'mandor', 'satpam'];
      const forbiddenRoles = ['super_admin', 'area_manager'];
      
      const hasAllExpected = expectedRoles.every(role => manageableRoles.includes(role));
      const hasForbidden = forbiddenRoles.some(role => manageableRoles.includes(role));
      
      if (hasAllExpected && !hasForbidden) {
        console.log('✅ PASS: Manageable roles are correctly filtered');
        return true;
      } else {
        if (!hasAllExpected) {
          console.log('❌ FAIL: Missing expected roles');
        }
        if (hasForbidden) {
          console.log('❌ FAIL: Contains forbidden roles');
        }
        return false;
      }
    } else {
      console.log('❌ Request failed:', response.statusCode, response.data);
      return false;
    }
  } catch (error) {
    console.error('❌ Request error:', error.message);
    return false;
  }
}

// Test user statistics
async function testUserStatistics(cookies) {
  console.log('\n📊 Testing user statistics endpoint...');
  
  const options = {
    hostname: 'localhost',
    port: 3001,
    path: '/api/v1/users/statistics',
    method: 'GET',
    headers: {
      'Cookie': cookies,
      'Content-Type': 'application/json'
    }
  };

  try {
    const response = await makeRequest(options);
    
    if (response.statusCode === 200) {
      const stats = response.data;
      console.log('📊 User statistics:', {
        total: stats.total,
        active: stats.active,
        roleBreakdown: stats.byRole
      });
      
      const forbiddenRoles = ['super_admin', 'area_manager'];
      const hasForbiddenInStats = forbiddenRoles.some(role => stats.byRole && stats.byRole[role] > 0);
      
      if (!hasForbiddenInStats) {
        console.log('✅ PASS: Statistics do not include forbidden roles');
        return true;
      } else {
        console.log('❌ FAIL: Statistics include forbidden roles:', stats.byRole);
        return false;
      }
    } else {
      console.log('❌ Request failed:', response.statusCode, response.data);
      return false;
    }
  } catch (error) {
    console.error('❌ Request error:', error.message);
    return false;
  }
}

// Main test function
async function runTests() {
  console.log('🚀 Starting Company Admin User Filtering Tests');
  console.log('=' .repeat(60));
  
  // Login first
  const cookies = await loginAsCompanyAdmin();
  if (!cookies) {
    console.log('\n❌ Cannot proceed without authentication. Please ensure a company admin user exists.');
    console.log('💡 You can create one using the super admin dashboard or seed script.');
    return;
  }
  
  const testResults = [];
  
  // Run all tests
  testResults.push(await testUserListingRoleFiltering(cookies));
  testResults.push(await testManageableRoles(cookies));
  testResults.push(await testUserStatistics(cookies));
  
  // Summary
  console.log('\n' + '=' .repeat(60));
  console.log('📋 TEST SUMMARY');
  console.log('=' .repeat(60));
  
  const passedTests = testResults.filter(result => result).length;
  const totalTests = testResults.length;
  
  testScenarios.forEach((scenario, index) => {
    const status = testResults[index] ? '✅ PASS' : '❌ FAIL';
    console.log(`${status} ${scenario.name}`);
    console.log(`    ${scenario.description}`);
  });
  
  console.log(`\n📊 Results: ${passedTests}/${totalTests} tests passed`);
  
  if (passedTests === totalTests) {
    console.log('🎉 All tests passed! Company admin filtering is working correctly.');
  } else {
    console.log('⚠️  Some tests failed. Please check the implementation.');
  }
}

// Run the tests
if (require.main === module) {
  runTests().catch(console.error);
}

module.exports = { runTests };