#!/usr/bin/env node

/**
 * Test Mobile GraphQL Connectivity
 * 
 * This script tests the GraphQL server connectivity that the Flutter mobile app would use.
 * It simulates both Android emulator (10.0.2.2) and localhost access patterns.
 */

const http = require('http');

// Test configurations that the mobile app would use
const testConfigs = [
  {
    name: 'Localhost (iOS Simulator / ADB Reverse)',
    host: 'localhost',
    port: 8080
  },
  {
    name: 'Android Emulator (10.0.2.2)',
    host: '10.0.2.2', 
    port: 8080
  }
];

// Test GraphQL query
const graphqlQuery = {
  query: `query TestConnection { __typename }`
};

/**
 * Test HTTP health endpoint
 */
async function testHealthEndpoint(config) {
  return new Promise((resolve) => {
    const req = http.request({
      hostname: config.host,
      port: config.port,
      path: '/health',
      method: 'GET',
      timeout: 5000
    }, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        resolve({
          success: res.statusCode === 200,
          statusCode: res.statusCode,
          data: data,
          error: null
        });
      });
    });

    req.on('error', (error) => {
      resolve({
        success: false,
        statusCode: null,
        data: null,
        error: error.message
      });
    });

    req.on('timeout', () => {
      req.destroy();
      resolve({
        success: false,
        statusCode: null,
        data: null,
        error: 'Connection timeout'
      });
    });

    req.end();
  });
}

/**
 * Test GraphQL endpoint
 */
async function testGraphQLEndpoint(config) {
  return new Promise((resolve) => {
    const postData = JSON.stringify(graphqlQuery);
    
    const req = http.request({
      hostname: config.host,
      port: config.port,
      path: '/graphql',
      method: 'POST',
      timeout: 5000,
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(postData)
      }
    }, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          const jsonData = JSON.parse(data);
          resolve({
            success: res.statusCode === 200 && !jsonData.errors,
            statusCode: res.statusCode,
            data: jsonData,
            error: jsonData.errors ? jsonData.errors[0].message : null
          });
        } catch (e) {
          resolve({
            success: false,
            statusCode: res.statusCode,
            data: data,
            error: `JSON parse error: ${e.message}`
          });
        }
      });
    });

    req.on('error', (error) => {
      resolve({
        success: false,
        statusCode: null,
        data: null,
        error: error.message
      });
    });

    req.on('timeout', () => {
      req.destroy();
      resolve({
        success: false,
        statusCode: null,
        data: null,
        error: 'Connection timeout'
      });
    });

    req.write(postData);
    req.end();
  });
}

/**
 * Test mobile login mutation (simulates actual mobile app request)
 */
async function testMobileLogin(config) {
  const loginMutation = {
    query: `
      mutation MobileLogin($input: MobileLoginInput!) {
        mobileLogin(input: $input) {
          accessToken
          refreshToken
          offlineToken
          tokenType
          expiresIn
          expiresAt
          offlineExpiresAt
          user {
            id
            username
            role
            nama
            companyId
          }
        }
      }
    `,
    variables: {
      input: {
        identifier: "satpam",
        password: "demo123",
        platform: "ANDROID"
      }
    }
  };

  return new Promise((resolve) => {
    const postData = JSON.stringify(loginMutation);
    
    const req = http.request({
      hostname: config.host,
      port: config.port,
      path: '/graphql',
      method: 'POST',
      timeout: 10000,
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(postData),
        'User-Agent': 'Agrinova-Mobile/1.0.0 (Flutter)',
        'x-platform': 'ANDROID',
        'x-device-id': 'test-device-connectivity',
        'x-device-fingerprint': 'test-fingerprint'
      }
    }, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          const jsonData = JSON.parse(data);
          const hasLoginData = jsonData.data && jsonData.data.mobileLogin;
          resolve({
            success: res.statusCode === 200 && hasLoginData && !jsonData.errors,
            statusCode: res.statusCode,
            data: jsonData,
            error: jsonData.errors ? jsonData.errors[0].message : null,
            hasToken: hasLoginData && jsonData.data.mobileLogin.accessToken
          });
        } catch (e) {
          resolve({
            success: false,
            statusCode: res.statusCode,
            data: data,
            error: `JSON parse error: ${e.message}`,
            hasToken: false
          });
        }
      });
    });

    req.on('error', (error) => {
      resolve({
        success: false,
        statusCode: null,
        data: null,
        error: error.message,
        hasToken: false
      });
    });

    req.on('timeout', () => {
      req.destroy();
      resolve({
        success: false,
        statusCode: null,
        data: null,
        error: 'Connection timeout',
        hasToken: false
      });
    });

    req.write(postData);
    req.end();
  });
}

/**
 * Format test result
 */
function formatResult(testName, result) {
  const status = result.success ? '✅ PASS' : '❌ FAIL';
  console.log(`\n${status} ${testName}`);
  
  if (result.success) {
    console.log(`   Status: ${result.statusCode}`);
    if (result.hasToken !== undefined) {
      console.log(`   Token: ${result.hasToken ? 'Received' : 'Not received'}`);
    }
  } else {
    console.log(`   Error: ${result.error || 'Unknown error'}`);
    if (result.statusCode) {
      console.log(`   Status: ${result.statusCode}`);
    }
  }
}

/**
 * Main test runner
 */
async function runConnectivityTests() {
  console.log('🔍 Mobile GraphQL Connectivity Test');
  console.log('=====================================');
  console.log('Testing GraphQL server connectivity from mobile app perspective\n');

  let totalTests = 0;
  let passedTests = 0;

  for (const config of testConfigs) {
    console.log(`\n📱 Testing: ${config.name} (${config.host}:${config.port})`);
    console.log('─'.repeat(60));

    // Test 1: Health endpoint
    totalTests++;
    const healthResult = await testHealthEndpoint(config);
    formatResult('Health Endpoint', healthResult);
    if (healthResult.success) passedTests++;

    // Test 2: GraphQL introspection
    totalTests++;
    const graphqlResult = await testGraphQLEndpoint(config);
    formatResult('GraphQL Introspection', graphqlResult);
    if (graphqlResult.success) passedTests++;

    // Test 3: Mobile login (only if previous tests pass)
    if (healthResult.success && graphqlResult.success) {
      totalTests++;
      const loginResult = await testMobileLogin(config);
      formatResult('Mobile Login Mutation', loginResult);
      if (loginResult.success) passedTests++;
    } else {
      console.log('\n⚠️  SKIP Mobile Login (previous tests failed)');
    }
  }

  // Summary
  console.log('\n' + '='.repeat(60));
  console.log('📊 Test Summary');
  console.log('='.repeat(60));
  console.log(`Total Tests: ${totalTests}`);
  console.log(`Passed: ${passedTests}`);
  console.log(`Failed: ${totalTests - passedTests}`);
  console.log(`Success Rate: ${((passedTests / totalTests) * 100).toFixed(1)}%`);

  if (passedTests === totalTests) {
    console.log('\n✅ All connectivity tests passed!');
    console.log('   The mobile app should be able to connect to the GraphQL server.');
  } else {
    console.log('\n❌ Some connectivity tests failed.');
    console.log('   Check the GraphQL server status and network configuration.');
  }

  // Recommendations
  console.log('\n💡 Recommendations for mobile app:');
  console.log('──────────────────────────────────');
  
  const localhostWorking = testConfigs[0].name.includes('Localhost');
  const emulatorWorking = testConfigs[1].name.includes('Android');
  
  if (passedTests > 0) {
    console.log('• Use ADB reverse tunneling for USB-connected Android devices:');
    console.log('  adb reverse tcp:8080 tcp:8080');
    console.log('• Android emulator should use 10.0.2.2:8080 automatically');
    console.log('• iOS simulator should use localhost:8080 automatically');
    console.log('• For Wi-Fi connected devices, use manual IP configuration');
  } else {
    console.log('• Ensure GraphQL server is running on port 8080');
    console.log('• Check firewall settings');
    console.log('• Verify network connectivity');
  }
}

// Run the tests
runConnectivityTests().catch(console.error);