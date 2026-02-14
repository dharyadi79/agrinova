const fetch = require('node-fetch');

// Test the GraphQL endpoint directly
async function testDirectGraphQL() {
  const endpoint = 'http://localhost:8080/graphql';

  // Test with proper identifier field
  const query = `
    mutation WebLogin($input: WebLoginInput!) {
      webLogin(input: $input) {
        success
        message
        user {
          id
          username
          email
          role
        }
      }
    }
  `;

  const variables = {
    input: {
      identifier: 'superadmin',  // This should work
      password: 'demo123'
    }
  };

  try {
    console.log('🔍 Testing GraphQL endpoint directly...');
    console.log('🔍 Endpoint:', endpoint);
    console.log('🔍 Query:', query.trim());
    console.log('🔍 Variables:', JSON.stringify(variables, null, 2));

    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        query,
        variables
      })
    });

    console.log('🔍 Response status:', response.status);
    console.log('🔍 Response headers:', response.headers.raw());

    const responseText = await response.text();
    console.log('🔍 Response body:', responseText);

    if (response.ok) {
      const data = JSON.parse(responseText);
      console.log('✅ GraphQL request successful!');
      console.log('✅ Data:', JSON.stringify(data, null, 2));
    } else {
      console.error('❌ GraphQL request failed:', response.status, response.statusText);
    }

  } catch (error) {
    console.error('❌ Test failed:', error.message);
  }
}

// Run tests
async function runTests() {
  await testDirectGraphQL();
}

runTests();
