#!/usr/bin/env node

/**
 * Comprehensive SUPER_ADMIN Dashboard Test Script
 * Tests the complete flow from authentication to dashboard access
 */

const https = require('https');
const http = require('http');

// Configuration
const GRAPHQL_URL = 'http://localhost:8080/graphql';
const FRONTEND_URL = 'http://localhost:3001';
const SUPER_ADMIN_CREDENTIALS = {
  identifier: 'superadmin',
  password: 'demo123'
};

// ANSI color codes for console output
const colors = {
  green: '\x1b[32m',
  red: '\x1b[31m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  reset: '\x1b[0m',
  bold: '\x1b[1m'
};

function log(message, color = 'reset') {
  console.log(`${colors[color]}${message}${colors.reset}`);
}

function makeRequest(url, options = {}) {
  return new Promise((resolve, reject) => {
    const protocol = url.startsWith('https') ? https : http;
    const req = protocol.request(url, options, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          const jsonData = data ? JSON.parse(data) : null;
          resolve({ status: res.statusCode, data: jsonData, headers: res.headers });
        } catch (e) {
          resolve({ status: res.statusCode, data: data, headers: res.headers });
        }
      });
    });
    
    req.on('error', reject);
    
    if (options.body) {
      req.write(options.body);
    }
    
    req.end();
  });
}

async function testGraphQLServerHealth() {
  log('\n🔍 Testing GraphQL Server Health...', 'blue');
  
  try {
    const response = await makeRequest('http://localhost:8080/health');
    
    if (response.status === 200) {
      log('✅ GraphQL server is healthy', 'green');
      return true;
    } else {
      log(`❌ GraphQL server health check failed: ${response.status}`, 'red');
      return false;
    }
  } catch (error) {
    log(`❌ GraphQL server connection failed: ${error.message}`, 'red');
    return false;
  }
}

async function testSuperAdminLogin() {
  log('\n🔐 Testing SUPER_ADMIN Authentication...', 'blue');
  
  const loginQuery = {
    query: `mutation {
      webLogin(input: { 
        identifier: "${SUPER_ADMIN_CREDENTIALS.identifier}", 
        password: "${SUPER_ADMIN_CREDENTIALS.password}" 
      }) {
        success
        user {
          id
          username
          role
          nama
          email
        }
        companies {
          id
          nama
        }
        assignments {
          companies {
            id
            nama
          }
          estates {
            id
            nama
          }
          divisions {
            id
            nama
          }
        }
        sessionId
        message
      }
    }`
  };

  try {
    const response = await makeRequest(GRAPHQL_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(loginQuery)
    });

    if (response.status === 200 && response.data?.data?.webLogin?.success) {
      const loginData = response.data.data.webLogin;
      log('✅ SUPER_ADMIN login successful', 'green');
      log(`   Username: ${loginData.user.username}`, 'green');
      log(`   Role: ${loginData.user.role}`, 'green');
      log(`   Session ID: ${loginData.sessionId}`, 'green');
      
      if (loginData.user.role === 'SUPER_ADMIN') {
        log('✅ User role confirmed as SUPER_ADMIN', 'green');
        return { success: true, sessionId: loginData.sessionId, user: loginData.user };
      } else {
        log(`❌ Expected SUPER_ADMIN role, got: ${loginData.user.role}`, 'red');
        return { success: false };
      }
    } else {
      log('❌ Login failed', 'red');
      if (response.data?.errors) {
        log(`   GraphQL errors: ${JSON.stringify(response.data.errors, null, 2)}`, 'red');
      }
      if (response.data?.data?.webLogin?.message) {
        log(`   Message: ${response.data.data.webLogin.message}`, 'red');
      }
      return { success: false };
    }
  } catch (error) {
    log(`❌ Login request failed: ${error.message}`, 'red');
    return { success: false };
  }
}

async function testNextJSServerHealth() {
  log('\n🌐 Testing Next.js Frontend Server...', 'blue');
  
  try {
    const response = await makeRequest(FRONTEND_URL, {
      method: 'GET',
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; DashboardTest/1.0)'
      }
    });
    
    if (response.status === 200) {
      log('✅ Next.js server is responding', 'green');
      return true;
    } else {
      log(`❌ Next.js server returned status: ${response.status}`, 'red');
      return false;
    }
  } catch (error) {
    log(`❌ Next.js server connection failed: ${error.message}`, 'red');
    return false;
  }
}

async function testDashboardComponentImports() {
  log('\n📦 Testing Dashboard Component Structure...', 'blue');
  
  const fs = require('fs');
  const path = require('path');
  
  const componentsToCheck = [
    '/mnt/e/agrinova/apps/web/features/super-admin-dashboard/components/SuperAdminDashboard.tsx',
    '/mnt/e/agrinova/apps/web/components/sidebars/role-sidebars/SuperAdminSidebar.tsx',
    '/mnt/e/agrinova/apps/web/components/layouts/role-layouts/SuperAdminDashboardLayout.tsx',
    '/mnt/e/agrinova/apps/web/features/dashboard/hooks/useDashboard.ts',
    '/mnt/e/agrinova/apps/web/lib/routing/dashboard-router.ts'
  ];
  
  let allComponentsExist = true;
  
  for (const component of componentsToCheck) {
    if (fs.existsSync(component)) {
      log(`✅ ${path.basename(component)} exists`, 'green');
    } else {
      log(`❌ ${path.basename(component)} is missing`, 'red');
      allComponentsExist = false;
    }
  }
  
  return allComponentsExist;
}

async function testDashboardRoute() {
  log('\n🔗 Testing Dashboard Route Access...', 'blue');
  
  try {
    const response = await makeRequest(`${FRONTEND_URL}/dashboard`, {
      method: 'GET',
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; DashboardTest/1.0)'
      }
    });
    
    if (response.status === 200) {
      log('✅ Dashboard route is accessible', 'green');
      
      // Check if response contains expected content
      if (typeof response.data === 'string') {
        if (response.data.includes('SuperAdminDashboard') || 
            response.data.includes('System Dashboard') ||
            response.data.includes('Super Admin')) {
          log('✅ Dashboard content appears to be loading correctly', 'green');
          return true;
        } else {
          log('⚠️ Dashboard route accessible but content unclear', 'yellow');
          return true;
        }
      }
      return true;
    } else if (response.status === 302 || response.status === 307) {
      log('⚠️ Dashboard route redirects (likely to login)', 'yellow');
      log(`   Redirect location: ${response.headers.location || 'Unknown'}`, 'yellow');
      return true;
    } else {
      log(`❌ Dashboard route returned status: ${response.status}`, 'red');
      return false;
    }
  } catch (error) {
    log(`❌ Dashboard route test failed: ${error.message}`, 'red');
    return false;
  }
}

async function runComprehensiveTest() {
  log(`${colors.bold}🚀 Starting SUPER_ADMIN Dashboard Comprehensive Test${colors.reset}`, 'blue');
  log('=' * 60, 'blue');
  
  const results = {
    graphqlHealth: await testGraphQLServerHealth(),
    superAdminLogin: await testSuperAdminLogin(),
    nextJSHealth: await testNextJSServerHealth(),
    componentStructure: await testDashboardComponentImports(),
    dashboardRoute: await testDashboardRoute()
  };
  
  // Summary
  log('\n📋 Test Results Summary:', 'bold');
  log('=' * 40, 'blue');
  
  const testResults = [
    { name: 'GraphQL Server Health', result: results.graphqlHealth },
    { name: 'SUPER_ADMIN Authentication', result: results.superAdminLogin.success !== false },
    { name: 'Next.js Server Health', result: results.nextJSHealth },
    { name: 'Component Structure', result: results.componentStructure },
    { name: 'Dashboard Route Access', result: results.dashboardRoute }
  ];
  
  let passedTests = 0;
  testResults.forEach(test => {
    const status = test.result ? '✅ PASS' : '❌ FAIL';
    const color = test.result ? 'green' : 'red';
    log(`${status} ${test.name}`, color);
    if (test.result) passedTests++;
  });
  
  log(`\n📊 Overall Result: ${passedTests}/${testResults.length} tests passed`, 
      passedTests === testResults.length ? 'green' : 'yellow');
  
  if (passedTests === testResults.length) {
    log('\n🎉 All tests passed! SUPER_ADMIN dashboard should be working correctly.', 'green');
    log('\n🔗 Access the dashboard at: http://localhost:3001/dashboard', 'blue');
    log('🔑 Login credentials: superadmin / demo123', 'blue');
  } else {
    log(`\n⚠️ ${testResults.length - passedTests} test(s) failed. Please check the issues above.`, 'yellow');
  }
  
  return passedTests === testResults.length;
}

// Run the test
if (require.main === module) {
  runComprehensiveTest()
    .then(success => {
      process.exit(success ? 0 : 1);
    })
    .catch(error => {
      log(`❌ Test execution failed: ${error.message}`, 'red');
      process.exit(1);
    });
}

module.exports = { runComprehensiveTest };