/**
 * Test Existing Logout Mutations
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

async function testExistingLogout() {
  console.log('🚪 Testing Existing Logout Mutations...');

  // Test basic logout (without auth - should fail)
  try {
    console.log('\n1️⃣ Testing basic logout (without auth)...');
    const result = await makeGraphQLRequest(`
      mutation {
        logout {
          success
          message
        }
      }
    `);

    console.log('Basic Logout Result:', JSON.stringify(result, null, 2));

    if (result.errors) {
      console.log('✅ Basic logout properly requires authentication');
    } else {
      console.log('❌ Basic logout should require authentication');
    }
  } catch (error) {
    console.log('❌ Basic logout error:', error.message);
  }

  // Test logoutAllDevices (without auth - should fail)
  try {
    console.log('\n2️⃣ Testing logoutAllDevices (without auth)...');
    const result = await makeGraphQLRequest(`
      mutation {
        logoutAllDevices {
          success
          message
          devicesAffected
        }
      }
    `);

    console.log('Logout All Devices Result:', JSON.stringify(result, null, 2));

    if (result.errors) {
      console.log('✅ LogoutAllDevices properly requires authentication');
    } else {
      console.log('❌ LogoutAllDevices should require authentication');
    }
  } catch (error) {
    console.log('❌ LogoutAllDevices error:', error.message);
  }
}

async function testUnifiedLogin() {
  console.log('\n🔐 Testing Unified Login...');

  // Try different credentials
  const credentials = [
    { identifier: 'super-admin@agrinova.com', password: 'admin123' },
    { identifier: 'admin', password: 'admin123' },
    { identifier: 'manager', password: 'admin123' }
  ];

  for (const creds of credentials) {
    try {
      console.log(`\n🔑 Trying: ${creds.identifier} / ${creds.password}`);
      const result = await makeGraphQLRequest(`
        mutation {
          webLogin(input: {
            identifier: "${creds.identifier}",
            password: "${creds.password}"
          }) {
            success
            message
            user {
              id
              username
              nama
              role
            }
          }
        }
      `);

      if (result.data?.webLogin?.success) {
        console.log('✅ Login successful with:', creds.identifier);
        console.log('User:', JSON.stringify(result.data.webLogin.user, null, 2));
        return { success: true, user: result.data.webLogin.user };
      } else {
        console.log('❌ Login failed:', result.data?.webLogin?.message);
      }
    } catch (error) {
      console.log('❌ Login error:', error.message);
    }
  }

  return { success: false, user: null };
}

async function main() {
  console.log('🚀 Testing Existing Logout Implementation\n');

  // Test existing logout functionality
  await testExistingLogout();

  // Try to get a valid login session
  const loginResult = await testUnifiedLogin();

  if (loginResult.success) {
    console.log('\n✅ Successfully authenticated - you can now test logout with proper session');
  } else {
    console.log('\n⚠️ Could not authenticate - check database credentials');
  }

  console.log('\n📝 Summary:');
  console.log('- The server has logout mutations but no unifiedLogout');
  console.log('- Our unifiedLogout implementation exists in the resolver');
  console.log('- Need to restart server to pick up schema changes');
}

main().catch(console.error);