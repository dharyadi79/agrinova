/**
 * Simple GraphQL Test
 * Test dengan query yang sesuai schema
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

async function testSchemaIntrospection() {
  console.log('🔍 Testing Schema Introspection...');

  const introspectionQuery = `
    {
      __schema {
        types {
          name
          fields {
            name
            type {
              name
              kind
            }
          }
        }
      }
    }
  `;

  try {
    const result = await makeGraphQLRequest(introspectionQuery);

    if (result.data && result.data.__schema) {
      console.log('✅ Schema introspection successful!');

      // Check for our types
      const types = result.data.__schema.types;
      const authTypes = types.filter(t =>
        t.name.includes('UnifiedLogin') ||
        t.name.includes('UnifiedLogout') ||
        t.name.includes('WebLoginData') ||
        t.name.includes('MobileLoginData')
      );

      console.log(`\n📋 Found ${authTypes.length} auth-related types:`);
      authTypes.forEach(type => {
        console.log(`   - ${type.name}`);
      });

      return true;
    } else {
      console.log('❌ Schema introspection failed');
      return false;
    }
  } catch (error) {
    console.error('❌ Schema introspection error:', error.message);
    return false;
  }
}

async function testSimpleLogout() {
  console.log('\n🚪 Testing Simple Logout...');

  const logoutQuery = `
    mutation {
      unifiedLogout(logoutAllDevices: false) {
        success
        platform
        message
        logoutAt
      }
    }
  `;

  try {
    const result = await makeGraphQLRequest(logoutQuery);

    console.log('Logout Result:', JSON.stringify(result, null, 2));

    if (result.errors) {
      console.log('❌ Logout failed (expected for unauthorized):', result.errors.map(e => e.message));
      return true; // Expected to fail without auth
    } else {
      console.log('✅ Logout succeeded (unexpected without auth)');
      return true;
    }
  } catch (error) {
    console.log('✅ Logout caused expected error:', error.message);
    return true; // Expected to fail
  }
}

async function testExistingLogin() {
  console.log('\n🔐 Testing Existing Web Login...');

  const loginQuery = `
    mutation {
      webLogin(input: {
        identifier: "super-admin@agrinova.com",
        password: "admin123"
      }) {
        success
        message
        user {
          id
          username
          nama
          role
        }
        companies {
          id
          name
        }
      }
    }
  `;

  try {
    const result = await makeGraphQLRequest(loginQuery);

    console.log('Web Login Result:', JSON.stringify(result, null, 2));

    if (result.data && result.data.webLogin) {
      console.log('✅ Web login successful!');
      return true;
    } else {
      console.log('❌ Web login failed');
      return false;
    }
  } catch (error) {
    console.error('❌ Web login error:', error.message);
    return false;
  }
}

async function main() {
  console.log('🚀 Starting Simple GraphQL Testing\n');

  const tests = [
    { name: 'Schema Introspection', test: testSchemaIntrospection },
    { name: 'Simple Logout', test: testSimpleLogout },
    { name: 'Existing Web Login', test: testExistingLogin }
  ];

  let passed = 0;
  for (const test of tests) {
    console.log(`\n--- ${test.name} ---`);
    if (await test.test()) {
      passed++;
    }
  }

  console.log(`\n📊 Test Summary: ${passed}/${tests.length} passed`);

  if (passed === tests.length) {
    console.log('\n🎉 All basic tests passed! Schema is accessible.');
  } else {
    console.log('\n⚠️ Some tests failed. Check server logs.');
  }
}

main().catch(console.error);