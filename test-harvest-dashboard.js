#!/usr/bin/env node

/**
 * Test script to verify the harvest dashboard functionality
 * This tests the complete flow:
 * 1. Login as MANDOR user
 * 2. Navigate to harvest dashboard
 * 3. Check if data loads properly
 * 4. Verify GraphQL queries are working
 */

const fetch = require('node-fetch');

const GRAPHQL_URL = 'http://localhost:8080/graphql';
const WEB_URL = 'http://localhost:3000';

// Store cookies for session management
let authCookies = '';

async function testGraphQLConnection() {
  console.log('🔍 Testing GraphQL server connection...');
  
  try {
    const response = await fetch(`${GRAPHQL_URL}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        query: 'query { __schema { types { name } } }'
      })
    });

    if (response.ok) {
      console.log('✅ GraphQL server is accessible');
      return true;
    } else {
      console.log('❌ GraphQL server returned:', response.status);
      return false;
    }
  } catch (error) {
    console.log('❌ GraphQL server connection failed:', error.message);
    return false;
  }
}

async function testWebLogin() {
  console.log('🔍 Testing web login...');
  
  try {
    const response = await fetch(`${GRAPHQL_URL}`, {
      method: 'POST',
      headers: { 
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        query: `
          mutation { 
            webLogin(input: { 
              identifier: "mandor", 
              password: "demo123" 
            }) { 
              success 
              user { 
                id 
                username 
                role 
                nama 
              } 
              sessionId 
              message 
            } 
          }
        `
      })
    });

    const result = await response.json();
    
    if (result.data?.webLogin?.success) {
      console.log('✅ Login successful:', result.data.webLogin.user);
      
      // Extract cookies from response
      const setCookieHeaders = response.headers.raw()['set-cookie'];
      if (setCookieHeaders) {
        authCookies = setCookieHeaders.map(cookie => cookie.split(';')[0]).join('; ');
        console.log('🍪 Auth cookies saved');
      }
      
      return true;
    } else {
      console.log('❌ Login failed:', result.errors || result.data?.webLogin);
      return false;
    }
  } catch (error) {
    console.log('❌ Login test failed:', error.message);
    return false;
  }
}

async function testHarvestQuery() {
  console.log('🔍 Testing harvest records query...');
  
  try {
    const response = await fetch(`${GRAPHQL_URL}`, {
      method: 'POST',
      headers: { 
        'Content-Type': 'application/json',
        'Cookie': authCookies
      },
      body: JSON.stringify({
        query: `
          query {
            harvestRecords {
              id
              tanggal
              mandorId
              status
              beratTbs
              jumlahJanjang
              createdAt
              mandor {
                nama
              }
              block {
                kodeBlok
                nama
                division {
                  nama
                  estate {
                    nama
                  }
                }
              }
            }
          }
        `
      })
    });

    const result = await response.json();
    
    if (result.data?.harvestRecords) {
      console.log('✅ Harvest query successful:', result.data.harvestRecords.length, 'records found');
      
      if (result.data.harvestRecords.length > 0) {
        console.log('📋 Sample record:', {
          id: result.data.harvestRecords[0].id,
          tanggal: result.data.harvestRecords[0].tanggal,
          status: result.data.harvestRecords[0].status,
          beratTbs: result.data.harvestRecords[0].beratTbs,
          blockCode: result.data.harvestRecords[0].block?.kodeBlok
        });
      }
      
      return true;
    } else {
      console.log('❌ Harvest query failed:', result.errors || 'No data returned');
      return false;
    }
  } catch (error) {
    console.log('❌ Harvest query test failed:', error.message);
    return false;
  }
}

async function testWebApplication() {
  console.log('🔍 Testing web application...');
  
  try {
    const response = await fetch(`${WEB_URL}`);
    
    if (response.ok) {
      console.log('✅ Web application is accessible');
      return true;
    } else {
      console.log('❌ Web application returned:', response.status);
      return false;
    }
  } catch (error) {
    console.log('❌ Web application connection failed:', error.message);
    return false;
  }
}

async function runTests() {
  console.log('🚀 Starting Harvest Dashboard Test Suite\n');
  
  const tests = [
    { name: 'GraphQL Connection', test: testGraphQLConnection },
    { name: 'Web Application', test: testWebApplication },
    { name: 'Web Login', test: testWebLogin },
    { name: 'Harvest Query', test: testHarvestQuery }
  ];
  
  let passed = 0;
  let total = tests.length;
  
  for (const { name, test } of tests) {
    console.log(`\n--- ${name} ---`);
    try {
      const success = await test();
      if (success) {
        passed++;
      }
    } catch (error) {
      console.log('❌ Test error:', error.message);
    }
  }
  
  console.log(`\n📊 Test Results: ${passed}/${total} tests passed`);
  
  if (passed === total) {
    console.log('🎉 All tests passed! The harvest dashboard should be working.');
    console.log('💡 If the frontend is still showing "Loading harvest data...", check:');
    console.log('   1. Browser console for authentication errors');
    console.log('   2. Apollo Client cookies are being sent');
    console.log('   3. User is properly logged in');
  } else {
    console.log('⚠️  Some tests failed. Check the errors above.');
  }
  
  return passed === total;
}

if (require.main === module) {
  runTests().catch(console.error);
}

module.exports = { runTests };