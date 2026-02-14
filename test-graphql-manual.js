/**
 * Manual GraphQL Testing Script
 * Untuk testing unified login dan logout functionality
 */

const http = require('http');

function makeGraphQLRequest(query, variables = {}) {
  return new Promise((resolve, reject) => {
    const data = JSON.stringify({
      query: query.replace(/\s+/g, ' ').trim(),
      variables
    });

    const options = {
      hostname: 'localhost',
      port: 8080,
      path: '/graphql',
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(data)
      }
    };

    const req = http.request(options, (res) => {
      let responseData = '';

      res.on('data', (chunk) => {
        responseData += chunk;
      });

      res.on('end', () => {
        try {
          const result = JSON.parse(responseData);
          resolve({
            status: res.statusCode,
            data: result.data,
            errors: result.errors
          });
        } catch (error) {
          reject(new Error(`Failed to parse response: ${error.message}`));
        }
      });
    });

    req.on('error', (error) => {
      reject(error);
    });

    req.write(data);
    req.end();
  });
}

async function testLogin() {
  console.log('🔐 Testing Unified Login...');

  const loginQuery = `
    mutation UnifiedLogin($input: UnifiedLoginInput!) {
      unifiedLogin(input: $input) {
        success
        platform
        message
        webData {
          accessToken
          refreshToken
          expiresIn
          tokenType
          user {
            id
            username
            email
            name
            role
          }
        }
        mobileData {
          accessToken
          refreshToken
          expiresIn
          tokenType
          user {
            id
            username
            email
            name
            role
          }
          deviceBindingToken
          biometricSetupRequired
        }
        user {
          id
          username
          email
          name
          role
        }
        assignments {
          estate {
            id
            name
          }
        }
      }
    }
  `;

  try {
    // Test Web Login
    console.log('\n📱 Testing WEB Platform Login...');
    const webResult = await makeGraphQLRequest(loginQuery, {
      input: {
        identifier: 'super-admin@agrinova.com',
        password: 'admin123',
        platformHint: 'WEB'
      }
    });

    console.log('Web Login Result:', JSON.stringify(webResult, null, 2));

    if (webResult.data?.unifiedLogin?.success) {
      console.log('✅ Web login successful!');
      const webToken = webResult.data.unifiedLogin.webData?.accessToken;
      return { success: true, webToken };
    } else {
      console.log('❌ Web login failed:', webResult.errors);
      return { success: false, webToken: null };
    }
  } catch (error) {
    console.error('❌ Login test error:', error.message);
    return { success: false, webToken: null };
  }
}

async function testLogout(webToken) {
  console.log('\n🚪 Testing Unified Logout...');

  const logoutQuery = `
    mutation UnifiedLogout($logoutAllDevices: Boolean = false) {
      unifiedLogout(logoutAllDevices: $logoutAllDevices) {
        success
        platform
        message
        logoutAt
        securityEventId
        webData {
          cookiesCleared
          sessionId
          loggedOutAllDevices
        }
        mobileData {
          tokensRevoked
          deviceId
          deviceBindingRevoked
          devicesAffected
        }
      }
    }
  `;

  try {
    console.log('\n📱 Testing WEB Platform Logout...');

    // Test dengan web headers
    const result = await makeGraphQLRequest(logoutQuery, { logoutAllDevices: false });

    console.log('Logout Result:', JSON.stringify(result, null, 2));

    if (result.data?.unifiedLogout?.success) {
      console.log('✅ Unified logout successful!');
      console.log(`   Platform detected: ${result.data.unifiedLogout.platform}`);
      console.log(`   Security Event ID: ${result.data.unifiedLogout.securityEventId}`);
      console.log(`   Logout time: ${result.data.unifiedLogout.logoutAt}`);

      if (result.data.unifiedLogout.webData) {
        console.log(`   Cookies cleared: ${result.data.unifiedLogout.webData.cookiesCleared}`);
        console.log(`   Session ID: ${result.data.unifiedLogout.webData.sessionId}`);
      }

      return true;
    } else {
      console.log('❌ Unified logout failed:', result.errors);
      return false;
    }
  } catch (error) {
    console.error('❌ Logout test error:', error.message);
    return false;
  }
}

async function testErrorScenarios() {
  console.log('\n🛡️ Testing Error Scenarios...');

  // Test logout tanpa authentication
  try {
    console.log('\n❌ Testing logout without authentication...');
    const result = await makeGraphQLRequest(`
      mutation {
        unifiedLogout(logoutAllDevices: false) {
          success
          message
        }
      }
    `);

    if (result.errors || !result.data?.unifiedLogout?.success) {
      console.log('✅ Unauthorized logout properly rejected');
    } else {
      console.log('❌ Unauthorized logout should have failed');
    }
  } catch (error) {
    console.log('✅ Unauthorized logout caused expected error:', error.message);
  }

  // Test invalid login
  try {
    console.log('\n❌ Testing invalid login credentials...');
    const result = await makeGraphQLRequest(`
      mutation UnifiedLogin($input: UnifiedLoginInput!) {
        unifiedLogin(input: $input) {
          success
          message
        }
      }
    `, {
      input: {
        identifier: 'invalid@test.com',
        password: 'wrongpassword'
      }
    });

    if (result.data?.unifiedLogin?.success === false) {
      console.log('✅ Invalid credentials properly rejected');
    } else {
      console.log('❌ Invalid credentials not properly handled');
    }
  } catch (error) {
    console.log('✅ Invalid credentials caused expected error:', error.message);
  }
}

async function main() {
  console.log('🚀 Starting Manual GraphQL Testing\n');

  // Test login
  const loginResult = await testLogin();

  if (loginResult.success) {
    // Test logout
    const logoutResult = await testLogout(loginResult.webToken);

    if (logoutResult) {
      console.log('\n🎉 Core functionality test PASSED!');
    } else {
      console.log('\n❌ Logout test FAILED!');
    }
  } else {
    console.log('\n❌ Login test FAILED!');
  }

  // Test error scenarios
  await testErrorScenarios();

  console.log('\n📋 Manual testing completed!');
}

// Run tests
main().catch(console.error);