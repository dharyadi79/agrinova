const fs = require('fs');
const path = require('path');

async function testDirectFetch() {
  console.log('🔍 Testing direct fetch to GraphQL server...');
  
  try {
    // Use the same exact query structure as Apollo Client
    const query = {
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
            sessionId
            message
          }
        }
      `,
      variables: {
        input: {
          identifier: "asisten",
          password: "demo123"
        }
      }
    };

    console.log('🔍 Request payload:', JSON.stringify(query, null, 2));

    const response = await fetch('http://localhost:8080/graphql', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
        'Origin': 'http://localhost:3000',
        'User-Agent': 'Mozilla/5.0 (compatible; Test-Frontend)',
      },
      credentials: 'include',
      body: JSON.stringify(query)
    });

    console.log('🔍 Response status:', response.status);
    console.log('🔍 Response headers:', Object.fromEntries(response.headers));

    const result = await response.json();
    console.log('🔍 Response body:', JSON.stringify(result, null, 2));

    if (result.data && result.data.webLogin) {
      console.log('✅ Direct fetch SUCCESS');
      console.log('✅ User:', result.data.webLogin.user.nama, '-', result.data.webLogin.user.role);
    } else {
      console.log('❌ Direct fetch FAILED');
      if (result.errors) {
        console.log('❌ GraphQL Errors:', result.errors);
      }
    }

    return result;
  } catch (error) {
    console.error('❌ Direct fetch ERROR:', error.message);
    return null;
  }
}

// Test function for Apollo Client-style request
async function testApolloStyleRequest() {
  console.log('\n🔍 Testing Apollo Client-style request...');
  
  try {
    // Exactly what Apollo Client would send
    const apolloQuery = {
      operationName: 'WebLogin',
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
            sessionId
            message
          }
        }
      `,
      variables: {
        input: {
          identifier: "asisten",
          password: "demo123"
        }
      }
    };

    console.log('🔍 Apollo-style request payload:', JSON.stringify(apolloQuery, null, 2));

    const response = await fetch('http://localhost:8080/graphql', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
        'Origin': 'http://localhost:3000',
        'User-Agent': 'Mozilla/5.0 (compatible; Apollo-Test)',
      },
      credentials: 'include',
      mode: 'cors',
      body: JSON.stringify(apolloQuery)
    });

    console.log('🔍 Apollo-style Response status:', response.status);
    console.log('🔍 Apollo-style Response headers:', Object.fromEntries(response.headers));

    const result = await response.json();
    console.log('🔍 Apollo-style Response body:', JSON.stringify(result, null, 2));

    if (result.data && result.data.webLogin) {
      console.log('✅ Apollo-style SUCCESS');
      console.log('✅ User:', result.data.webLogin.user.nama, '-', result.data.webLogin.user.role);
    } else {
      console.log('❌ Apollo-style FAILED');
      if (result.errors) {
        console.log('❌ GraphQL Errors:', result.errors);
      }
    }

    return result;
  } catch (error) {
    console.error('❌ Apollo-style ERROR:', error.message);
    return null;
  }
}

async function main() {
  console.log('🚀 Starting GraphQL connectivity tests...\n');

  // Test 1: Direct fetch (should work)
  const directResult = await testDirectFetch();

  // Test 2: Apollo Client style (debugging actual frontend issue)
  const apolloResult = await testApolloStyleRequest();

  // Compare results
  console.log('\n📊 COMPARISON RESULTS:');
  console.log('Direct fetch success:', !!(directResult && directResult.data));
  console.log('Apollo style success:', !!(apolloResult && apolloResult.data));
  console.log('Results match:', JSON.stringify(directResult?.data) === JSON.stringify(apolloResult?.data));

  if (directResult && apolloResult) {
    if (JSON.stringify(directResult.data) === JSON.stringify(apolloResult.data)) {
      console.log('✅ Both methods work identically - Apollo Client configuration issue');
    } else {
      console.log('⚠️  Different results - may indicate request format issue');
    }
  } else {
    console.log('❌ One or both methods failed - network or server issue');
  }
}

if (require.main === module) {
  main().catch(console.error);
}