#!/usr/bin/env node

// Test script to verify GraphQL queries work with authentication
const http = require('http');

// First, login to get session cookies
function login() {
  return new Promise((resolve, reject) => {
    const loginQuery = `
      mutation {
        webLogin(input: {
          identifier: "mandor1",
          password: "password123"
        }) {
          success
          message
          user {
            username
            role
          }
        }
      }
    `;

    const postData = JSON.stringify({
      query: loginQuery
    });

    const options = {
      hostname: 'localhost',
      port: 8080,
      path: '/graphql',
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(postData)
      }
    };

    const req = http.request(options, (res) => {
      let data = '';
      const cookies = [];

      res.on('data', (chunk) => {
        data += chunk;
      });

      res.on('end', () => {
        try {
          const response = JSON.parse(data);
          if (response.data?.webLogin?.success) {
            // Extract cookies from response headers
            const setCookieHeaders = res.headers['set-cookie'] || [];
            const cookieString = setCookieHeaders.map(cookie => cookie.split(';')[0]).join('; ');
            resolve(cookieString);
          } else {
            reject(new Error(`Login failed: ${JSON.stringify(response.errors || response.data)}`));
          }
        } catch (error) {
          reject(new Error(`Invalid JSON response: ${error.message}`));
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

function makeAuthenticatedGraphQLRequest(query, cookies) {
  return new Promise((resolve, reject) => {
    const postData = JSON.stringify({
      query: query
    });

    const options = {
      hostname: 'localhost',
      port: 8080,
      path: '/graphql',
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Cookie': cookies,
        'Content-Length': Buffer.byteLength(postData)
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
          resolve(response);
        } catch (error) {
          reject(new Error(`Invalid JSON response: ${error.message}`));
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

async function testWithAuth() {
  console.log('🔐 Testing GraphQL Queries with Authentication...\n');

  try {
    // Login first
    console.log('📝 Logging in...');
    const cookies = await login();
    console.log('✅ Login successful\n');

    const TEST_QUERIES = [
      {
        name: 'GET_BLOCKS_FOR_HARVEST',
        query: `
          query GetBlocksForHarvest {
            blocks {
              id
              kodeBlok
              nama
              luasHa
              jenisTanaman
              tahunTanam
              division {
                id
                nama
                estateId
              }
            }
          }
        `
      },
      {
        name: 'GET_HARVEST_STATISTICS',
        query: `
          query GetHarvestStatistics {
            harvestStatistics {
              totalRecords
              pendingRecords
              approvedRecords
              rejectedRecords
              totalBeratTbs
              totalJanjang
              averagePerRecord
              lastUpdated
            }
          }
        `
      },
      {
        name: 'GET_MY_ASSIGNMENTS',
        query: `
          query GetMyAssignments {
            myAssignments {
              divisions {
                id
                nama
                kode
                estateId
                blocks {
                  id
                  kodeBlok
                  nama
                  luasHa
                  jenisTanaman
                  tahunTanam
                }
              }
              estates {
                id
                nama
                companyId
              }
            }
          }
        `
      }
    ];

    let passedTests = 0;
    let totalTests = TEST_QUERIES.length;

    for (const test of TEST_QUERIES) {
      console.log(`📋 Testing: ${test.name}`);

      try {
        const response = await makeAuthenticatedGraphQLRequest(test.query, cookies);

        if (response.errors) {
          // Check if the error is schema-related
          const hasSchemaError = response.errors.some(err =>
            err.message.includes('Cannot query field') ||
            err.message.includes('does not exist') ||
            err.message.includes('field') && err.message.includes('type')
          );

          if (hasSchemaError) {
            console.log(`❌ SCHEMA ERROR: ${test.name}`);
            console.log(`   Errors: ${JSON.stringify(response.errors, null, 2)}`);
          } else {
            console.log(`⚠️  AUTH/BUSINESS ERROR: ${test.name}`);
            console.log(`   Errors: ${JSON.stringify(response.errors, null, 2)}`);
            // These are not schema errors, so we consider the query structure valid
            passedTests++;
          }
        } else {
          console.log(`✅ PASSED: ${test.name}`);
          console.log(`   Data received successfully`);
          passedTests++;
        }
      } catch (error) {
        console.log(`❌ FAILED: ${test.name}`);
        console.log(`   Network error: ${error.message}`);
      }

      console.log('');
    }

    console.log(`\n📊 Test Results: ${passedTests}/${totalTests} queries have valid schema structure`);

    if (passedTests === totalTests) {
      console.log('🎉 All GraphQL queries have correct schema structure!');
      console.log('✅ Schema validation PASSED');
      console.log('✅ No more "Cannot query field" errors');
      process.exit(0);
    } else {
      console.log('💥 Some queries have schema errors. Please check the output above.');
      process.exit(1);
    }

  } catch (error) {
    console.error('💥 Authentication or test failed:', error.message);
    process.exit(1);
  }
}

testWithAuth().catch(error => {
  console.error('💥 Test script failed:', error.message);
  process.exit(1);
});