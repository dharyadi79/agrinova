#!/usr/bin/env node

const fetch = require('node-fetch');

async function testGraphQLAuthentication() {
  const url = 'http://localhost:8080/graphql';
  
  // Test login with a demo user
  const loginMutation = {
    query: `
      mutation Login($input: LoginInput!) {
        login(input: $input) {
          accessToken
          refreshToken
          user {
            id
            username
            nama
            role
            company {
              id
              nama
            }
          }
          expiresIn
          expiresAt
        }
      }
    `,
    variables: {
      input: {
        identifier: "mandor1",
        password: "demo123",
        platform: "WEB"
      }
    }
  };

  try {
    console.log("🔐 Testing GraphQL authentication fix...");
    console.log("📡 Sending login request to:", url);
    
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(loginMutation)
    });

    const result = await response.json();
    
    if (result.errors) {
      console.error("❌ GraphQL errors:", JSON.stringify(result.errors, null, 2));
      return false;
    }

    if (result.data && result.data.login) {
      console.log("✅ Authentication successful!");
      console.log("👤 User:", result.data.login.user.username);
      console.log("🏢 Company:", result.data.login.user.company?.nama || "No company");
      console.log("🎭 Role:", result.data.login.user.role);
      console.log("⏰ Token expires in:", result.data.login.expiresIn, "seconds");
      
      // Test the token by calling getMe
      const meQuery = {
        query: `
          query GetMe {
            me {
              id
              username
              nama
              role
              company {
                id
                nama
              }
            }
          }
        `
      };

      console.log("\n🔍 Testing token with 'me' query...");
      const meResponse = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${result.data.login.accessToken}`
        },
        body: JSON.stringify(meQuery)
      });

      const meResult = await meResponse.json();
      
      if (meResult.errors) {
        console.error("❌ Me query errors:", JSON.stringify(meResult.errors, null, 2));
        return false;
      }

      if (meResult.data && meResult.data.me) {
        console.log("✅ Token validation successful!");
        console.log("👤 Me query result:", meResult.data.me.username);
        return true;
      }
    }

    console.error("❌ Unexpected response:", JSON.stringify(result, null, 2));
    return false;

  } catch (error) {
    console.error("❌ Network error:", error.message);
    return false;
  }
}

// Run the test
testGraphQLAuthentication().then(success => {
  if (success) {
    console.log("\n🎉 GraphQL authentication fix is working correctly!");
    console.log("The issue with 'user_passwords' table has been resolved.");
    process.exit(0);
  } else {
    console.log("\n💥 GraphQL authentication still has issues");
    process.exit(1);
  }
});