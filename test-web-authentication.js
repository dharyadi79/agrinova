/**
 * Test Web Authentication with webLogin Mutation
 * This script tests the web login process to verify if webLogin mutation is working correctly
 */

const testWebAuthentication = async () => {
  const GRAPHQL_ENDPOINT = 'http://localhost:8080/graphql';
  
  console.log('🔍 Testing Web Authentication with webLogin mutation...');
  
  try {
    // Test 1: Check GraphQL server health
    console.log('\n1. Testing GraphQL server health...');
    const healthResponse = await fetch(GRAPHQL_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        query: '{ __typename }'
      })
    });
    
    if (!healthResponse.ok) {
      throw new Error(`GraphQL server not responding: ${healthResponse.status}`);
    }
    
    console.log('✅ GraphQL server is responding');
    
    // Test 2: Check if webLogin mutation exists in schema
    console.log('\n2. Checking if webLogin mutation exists...');
    const schemaResponse = await fetch(GRAPHQL_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        query: `
          query {
            __schema {
              mutationType {
                fields {
                  name
                  type {
                    name
                  }
                }
              }
            }
          }
        `
      })
    });
    
    const schemaData = await schemaResponse.json();
    const mutations = schemaData.data?.__schema?.mutationType?.fields || [];
    const hasWebLogin = mutations.some(field => field.name === 'webLogin');
    
    if (hasWebLogin) {
      console.log('✅ webLogin mutation found in GraphQL schema');
    } else {
      console.log('❌ webLogin mutation NOT found in schema');
      console.log('Available mutations:', mutations.map(f => f.name).join(', '));
    }
    
    // Test 3: Test webLogin mutation with demo credentials
    console.log('\n3. Testing webLogin mutation with demo credentials...');
    const loginResponse = await fetch(GRAPHQL_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      credentials: 'include', // Important for cookies
      body: JSON.stringify({
        query: `
          mutation WebLogin($input: WebLoginInput!) {
            webLogin(input: $input) {
              success
              user {
                id
                username
                nama
                email
                role
                companyId
                company {
                  id
                  nama
                  status
                }
              }
              companies {
                id
                nama
                status
              }
              assignments {
                estates {
                  id
                  nama
                }
                divisions {
                  id
                  nama
                  estateId
                }
                companies {
                  id
                  nama
                }
              }
              sessionId
              message
            }
          }
        `,
        variables: {
          input: {
            identifier: "superadmin",
            password: "demo123"
          }
        }
      })
    });
    
    const loginData = await loginResponse.json();
    console.log('Login response:', JSON.stringify(loginData, null, 2));
    
    if (loginData.data?.webLogin?.success) {
      console.log('✅ webLogin mutation successful!');
      console.log(`✅ Logged in as: ${loginData.data.webLogin.user.nama} (${loginData.data.webLogin.user.role})`);
      console.log(`✅ Session ID: ${loginData.data.webLogin.sessionId}`);
      console.log(`✅ Companies: ${loginData.data.webLogin.companies?.length || 0}`);
    } else {
      console.log('❌ webLogin failed:', loginData.data?.webLogin?.message || 'Unknown error');
      if (loginData.errors) {
        console.log('GraphQL Errors:', loginData.errors);
      }
    }
    
    // Test 4: Check if cookies were set
    console.log('\n4. Checking for authentication cookies...');
    if (loginResponse.headers.get('set-cookie')) {
      console.log('✅ Server sent cookies in response');
      console.log('Cookies:', loginResponse.headers.get('set-cookie'));
    } else {
      console.log('⚠️ No cookies found in response headers');
    }
    
  } catch (error) {
    console.error('❌ Test failed:', error.message);
    console.error('This may indicate:');
    console.error('  1. GraphQL server is not running on localhost:8080');
    console.error('  2. webLogin mutation is not implemented');
    console.error('  3. Network connectivity issues');
    console.error('  4. CORS configuration problems');
  }
};

// Run the test
testWebAuthentication();