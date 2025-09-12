#!/usr/bin/env node

/**
 * Test script for login persistence fixes
 * This script tests the authentication flow and session persistence
 */

const { execSync } = require('child_process');
const fs = require('fs');

console.log('🧪 Testing Login Persistence Fixes');
console.log('===================================\n');

// Test configuration
const API_BASE = 'http://localhost:3001/api/v1';
const WEB_BASE = 'http://localhost:3000';
const COOKIE_FILE = '/tmp/agrinova_test_cookies.txt';

// Clean up any existing cookie files
try {
  if (fs.existsSync(COOKIE_FILE)) {
    fs.unlinkSync(COOKIE_FILE);
  }
} catch (e) {
  // Ignore cleanup errors
}

function runTest(testName, testFn) {
  console.log(`🔍 Running: ${testName}`);
  try {
    const result = testFn();
    console.log(`✅ PASS: ${testName}`);
    return result;
  } catch (error) {
    console.log(`❌ FAIL: ${testName}`);
    console.log(`   Error: ${error.message}`);
    return null;
  }
}

function testApiHealth() {
  const response = execSync(`curl -s "${API_BASE}/health" || echo "API_NOT_RESPONDING"`).toString().trim();
  if (response === 'API_NOT_RESPONDING') {
    throw new Error('API server not responding');
  }
  return response;
}

function testWebHealth() {
  const response = execSync(`curl -s -I "${WEB_BASE}" | head -n1 || echo "WEB_NOT_RESPONDING"`).toString().trim();
  if (response.includes('WEB_NOT_RESPONDING') || !response.includes('200')) {
    throw new Error('Web server not responding properly');
  }
  return response;
}

function testLoginEndpoint() {
  // Try to get CSRF token first
  try {
    const csrfResponse = execSync(`curl -s -c "${COOKIE_FILE}" "${API_BASE}/auth/csrf" || echo "CSRF_FAILED"`).toString();
    console.log('   CSRF response:', csrfResponse.substring(0, 100) + '...');
  } catch (e) {
    console.log('   CSRF endpoint not available, proceeding without CSRF token');
  }

  // Test login with common credentials
  const credentials = [
    { username: 'admin', password: 'admin123' },
    { username: 'super_admin', password: 'admin123' },
    { username: 'admin@agrinova.com', password: 'admin123' },
  ];

  for (const cred of credentials) {
    try {
      const loginResponse = execSync(`curl -s -b "${COOKIE_FILE}" -c "${COOKIE_FILE}" -X POST "${API_BASE}/auth/login" ` +
        `-H "Content-Type: application/json" ` +
        `-d '{"username":"${cred.username}","password":"${cred.password}","rememberMe":false,"platform":"WEB"}'`
      ).toString();

      console.log(`   Tried ${cred.username}:`, loginResponse.substring(0, 200) + '...');
      
      // Check if login was successful (not 401/403)
      if (!loginResponse.includes('"statusCode":401') && !loginResponse.includes('"statusCode":403')) {
        console.log(`   ✅ Login successful with ${cred.username}`);
        return { username: cred.username, response: loginResponse };
      }
    } catch (e) {
      console.log(`   Failed to test ${cred.username}:`, e.message);
    }
  }
  
  throw new Error('No valid credentials found for login test');
}

function testSessionPersistence() {
  // Test if session cookies are set
  if (!fs.existsSync(COOKIE_FILE)) {
    throw new Error('No cookie file found after login');
  }

  const cookies = fs.readFileSync(COOKIE_FILE, 'utf8');
  console.log('   Cookies saved:', cookies.split('\n').filter(line => !line.startsWith('#') && line.trim()).length);

  // Test session validation
  const sessionValidation = execSync(`curl -s -b "${COOKIE_FILE}" "${API_BASE}/auth/me" || echo "SESSION_CHECK_FAILED"`).toString();
  
  if (sessionValidation.includes('SESSION_CHECK_FAILED') || sessionValidation.includes('"statusCode":401')) {
    throw new Error('Session validation failed - cookies not persisting');
  }

  console.log('   Session validation response:', sessionValidation.substring(0, 100) + '...');
  return sessionValidation;
}

function testWebDashboardAccess() {
  // Test if we can access protected dashboard routes with cookies
  const dashboardResponse = execSync(`curl -s -b "${COOKIE_FILE}" "${WEB_BASE}/dashboard/super-admin" || echo "DASHBOARD_FAILED"`).toString();
  
  if (dashboardResponse.includes('DASHBOARD_FAILED')) {
    throw new Error('Cannot access dashboard with session cookies');
  }

  // Check if we got redirected to login (indication of session failure)
  if (dashboardResponse.includes('<title>Login') || dashboardResponse.includes('login-form')) {
    throw new Error('Dashboard access redirected to login - session not persisting');
  }

  console.log('   Dashboard access successful (HTML length:', dashboardResponse.length, 'chars)');
  return dashboardResponse.length > 1000; // Expect substantial HTML content
}

// Run all tests
console.log('🚀 Starting authentication persistence tests...\n');

const results = {
  apiHealth: runTest('API Server Health Check', testApiHealth),
  webHealth: runTest('Web Server Health Check', testWebHealth),
  loginTest: runTest('Login Endpoint Test', testLoginEndpoint),
  sessionPersistence: runTest('Session Persistence Test', testSessionPersistence),
  dashboardAccess: runTest('Dashboard Access with Session', testWebDashboardAccess),
};

// Summary
console.log('\n📊 Test Results Summary:');
console.log('========================');

const passedTests = Object.values(results).filter(result => result !== null).length;
const totalTests = Object.keys(results).length;

console.log(`✅ Passed: ${passedTests}/${totalTests} tests`);
console.log(`❌ Failed: ${totalTests - passedTests}/${totalTests} tests`);

if (passedTests === totalTests) {
  console.log('\n🎉 All tests passed! Login persistence is working correctly.');
  process.exit(0);
} else {
  console.log('\n⚠️  Some tests failed. Check the output above for details.');
  console.log('\nNext steps:');
  console.log('1. Ensure both API and Web servers are running');
  console.log('2. Check database connection and user credentials');
  console.log('3. Verify cookie and session configuration');
  process.exit(1);
}