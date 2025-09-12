#!/usr/bin/env node

// Test GraphQL WebLogin Integration
// This script tests the new GraphQL webLogin mutation to ensure it works properly

const https = require('https');
const http = require('http');

// Test configuration
const API_HOST = 'localhost';
const API_PORT = 8080;
const TEST_USERS = [
  { identifier: 'manager', password: 'demo123', role: 'MANAGER' },
  { identifier: 'satpam', password: 'demo123', role: 'SATPAM' },
  { identifier: 'mandor', password: 'demo123', role: 'MANDOR' },
  { identifier: 'asisten', password: 'demo123', role: 'ASISTEN' }
];

console.log('🚀 Testing GraphQL WebLogin Integration');
console.log('=====================================\n');

async function testWebLogin(user) {
  return new Promise((resolve, reject) => {
    const postData = JSON.stringify({
      query: `
        mutation WebLogin($input: WebLoginInput!) {
          webLogin(input: $input) {
            success
            user {
              id
              username
              nama
              role
              companyId
              email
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
          identifier: user.identifier,
          password: user.password
        }
      }
    });

    const options = {
      hostname: API_HOST,
      port: API_PORT,
      path: '/graphql',
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(postData),
        'Accept': 'application/json'
      }
    };

    const req = http.request(options, (res) => {
      let data = '';
      
      res.on('data', (chunk) => {
        data += chunk;
      });
      
      res.on('end', () => {
        try {
          const response = JSON.parse(data);
          resolve({ statusCode: res.statusCode, response, headers: res.headers });
        } catch (error) {
          reject(new Error(`Failed to parse JSON response: ${error.message}`));
        }
      });
    });

    req.on('error', (error) => {
      reject(error);
    });

    req.write(postData);
    req.end();
  });
}

async function testCurrentUser() {
  return new Promise((resolve, reject) => {
    const postData = JSON.stringify({
      query: `
        query {
          currentUser {
            success
            user {
              id
              username
              nama
              role
              companyId
              email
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
      `
    });

    const options = {
      hostname: API_HOST,
      port: API_PORT,
      path: '/graphql',
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(postData),
        'Accept': 'application/json'
      }
    };

    const req = http.request(options, (res) => {
      let data = '';
      
      res.on('data', (chunk) => {
        data += chunk;
      });
      
      res.on('end', () => {
        try {
          const response = JSON.parse(data);
          resolve({ statusCode: res.statusCode, response });
        } catch (error) {
          reject(new Error(`Failed to parse JSON response: ${error.message}`));
        }
      });
    });

    req.on('error', (error) => {
      reject(error);
    });

    req.write(postData);
    req.end();
  });
}

async function runTests() {
  console.log(`📡 Testing GraphQL API at http://${API_HOST}:${API_PORT}/graphql\n`);

  // Test each user
  for (const user of TEST_USERS) {
    console.log(`🧪 Testing login for: ${user.identifier} (expected role: ${user.role})`);
    
    try {
      const result = await testWebLogin(user);
      
      if (result.statusCode === 200) {
        if (result.response.errors) {
          console.log(`❌ GraphQL errors for ${user.identifier}:`);
          result.response.errors.forEach(error => {
            console.log(`   - ${error.message}`);
          });
        } else if (result.response.data?.webLogin?.success) {
          const loginData = result.response.data.webLogin;
          console.log(`✅ Login successful for ${user.identifier}`);
          console.log(`   - User: ${loginData.user.nama} (${loginData.user.username})`);
          console.log(`   - Role: ${loginData.user.role}`);
          console.log(`   - Company ID: ${loginData.user.companyId}`);
          console.log(`   - Companies: ${loginData.companies?.length || 0}`);
          console.log(`   - Session ID: ${loginData.sessionId?.substring(0, 8)}...`);
          console.log(`   - Message: ${loginData.message}`);
          
          // Check if role matches expected
          if (loginData.user.role !== user.role) {
            console.log(`⚠️  Warning: Expected role ${user.role}, got ${loginData.user.role}`);
          }
        } else {
          console.log(`❌ Login failed for ${user.identifier}`);
          console.log(`   - Message: ${result.response.data?.webLogin?.message || 'Unknown error'}`);
        }
      } else {
        console.log(`❌ HTTP error for ${user.identifier}: ${result.statusCode}`);
      }
      
      console.log(''); // Empty line for readability
    } catch (error) {
      console.log(`❌ Network error for ${user.identifier}: ${error.message}\n`);
    }
  }

  // Test currentUser query (without authentication - should fail)
  console.log('🧪 Testing currentUser query (unauthenticated)');
  try {
    const result = await testCurrentUser();
    
    if (result.statusCode === 200) {
      if (result.response.errors) {
        console.log(`✅ Expected authentication error:`);
        result.response.errors.forEach(error => {
          console.log(`   - ${error.message}`);
        });
      } else if (result.response.data?.currentUser) {
        console.log(`⚠️  Unexpected: currentUser succeeded without authentication`);
        console.log(`   - User: ${result.response.data.currentUser.user?.nama}`);
      }
    } else {
      console.log(`❌ HTTP error for currentUser: ${result.statusCode}`);
    }
  } catch (error) {
    console.log(`❌ Network error for currentUser: ${error.message}`);
  }

  console.log('\n🎯 GraphQL WebLogin Integration Test Complete!');
  console.log('==============================================');
  console.log('');
  console.log('Next steps:');
  console.log('1. If all tests passed, the GraphQL backend is working correctly');
  console.log('2. Test the frontend web login at http://localhost:3000/login');
  console.log('3. Use the demo credentials: manager/demo123, satpam/demo123, etc.');
  console.log('4. Check browser console for detailed authentication logs');
}

// Run the tests
runTests().catch(error => {
  console.error('❌ Test execution failed:', error);
  process.exit(1);
});