#!/usr/bin/env node
/**
 * Test script to simulate exactly what the frontend does
 * This will help identify if the issue is with CORS, cookie handling, or request format
 */

const fetch = require('node-fetch');

const testFrontendGraphQLLogin = async () => {
  console.log('🔍 Testing GraphQL WebLogin as frontend would do...\n');
  
  const graphqlUrl = 'http://localhost:8080/graphql';
  
  const query = `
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
  `;
  
  const variables = {
    input: {
      identifier: 'manager',
      password: 'demo123'
    }
  };
  
  const requestBody = {
    query,
    variables
  };
  
  try {
    console.log('📤 Sending request to:', graphqlUrl);
    console.log('📤 Request body:', JSON.stringify(requestBody, null, 2));
    
    const response = await fetch(graphqlUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
        // Simulate browser headers
        'User-Agent': 'Mozilla/5.0 (compatible; Test-Frontend)',
        'Origin': 'http://localhost:3000',
        'Referer': 'http://localhost:3000/login',
      },
      credentials: 'include', // Include cookies like the frontend does
      body: JSON.stringify(requestBody)
    });
    
    console.log('\n📨 Response Status:', response.status, response.statusText);
    console.log('📨 Response Headers:');
    response.headers.forEach((value, key) => {
      console.log(`   ${key}: ${value}`);
    });
    
    const responseData = await response.json();
    
    console.log('\n📨 Response Data:', JSON.stringify(responseData, null, 2));
    
    // Check if the response structure matches what the frontend expects
    if (responseData && responseData.data && responseData.data.webLogin) {
      const webLogin = responseData.data.webLogin;
      
      console.log('\n✅ Success! WebLogin response structure is correct:');
      console.log(`   success: ${webLogin.success}`);
      console.log(`   user: ${webLogin.user ? 'Present' : 'Missing'}`);
      console.log(`   companies: ${webLogin.companies ? 'Present' : 'Missing'}`);
      console.log(`   sessionId: ${webLogin.sessionId || 'Missing'}`);
      console.log(`   message: ${webLogin.message || 'Missing'}`);
      
      if (webLogin.success && webLogin.user) {
        console.log('\n🎉 GraphQL WebLogin is working correctly!');
        console.log('   The issue must be in the frontend Apollo Client configuration.');
      }
    } else {
      console.log('\n❌ Error: Unexpected response structure');
      console.log('   Expected: { data: { webLogin: { ... } } }');
      console.log('   Got:', responseData);
    }
    
  } catch (error) {
    console.error('\n❌ Request failed:', error.message);
    console.error('   This could indicate:');
    console.error('   1. Network connectivity issue');
    console.error('   2. CORS blocking the request');
    console.error('   3. GraphQL server not responding');
    console.error('   4. Invalid request format');
  }
};

// Run the test
testFrontendGraphQLLogin().catch(console.error);