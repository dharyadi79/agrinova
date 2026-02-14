/**
 * Test Current Schema to See What's Available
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
  console.log('🔍 Testing Current Schema Introspection...');

  const introspectionQuery = `
    {
      __schema {
        mutationType {
          fields {
            name
            description
          }
        }
      }
    }
  `;

  try {
    const result = await makeGraphQLRequest(introspectionQuery);

    if (result.data && result.data.__schema && result.data.__schema.mutationType) {
      console.log('✅ Schema introspection successful!');

      const mutations = result.data.__schema.mutationType.fields;
      console.log(`\n📋 Available mutations (${mutations.length}):`);

      mutations.forEach(mutation => {
        console.log(`   - ${mutation.name}: ${mutation.description || 'No description'}`);
      });

      // Look for logout-related mutations
      const logoutMutations = mutations.filter(m =>
        m.name.toLowerCase().includes('logout')
      );

      console.log(`\n🚪 Logout-related mutations (${logoutMutations.length}):`);
      logoutMutations.forEach(mutation => {
        console.log(`   - ${mutation.name}: ${mutation.description || 'No description'}`);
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

async function testUnifiedLogin() {
  console.log('\n🔐 Testing Unified Login...');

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
      }
    }
  `;

  try {
    const result = await makeGraphQLRequest(loginQuery);

    console.log('Web Login Result:', JSON.stringify(result, null, 2));

    if (result.data && result.data.webLogin && result.data.webLogin.success) {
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
  console.log('🚀 Testing Current GraphQL Schema\n');

  // Test what mutations are available
  await testSchemaIntrospection();

  // Test basic login
  await testUnifiedLogin();
}

main().catch(console.error);