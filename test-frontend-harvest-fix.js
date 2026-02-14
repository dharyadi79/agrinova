#!/usr/bin/env node

/**
 * Test script to diagnose harvest dashboard loading issue
 * This script tests:
 * 1. Web login functionality
 * 2. GraphQL harvest query with proper authentication
 * 3. Cookie-based authentication flow
 */

const axios = require('axios');

const API_BASE = 'http://localhost:8080';
const WEB_BASE = 'http://localhost:3000';

async function testHarvestDashboardFix() {
  console.log('🔍 Testing Harvest Dashboard Fix\n');

  try {
    // Step 1: Test GraphQL Server Health
    console.log('1. Testing GraphQL Server...');
    const healthCheck = await axios.get(`${API_BASE}/health`);
    console.log('✅ GraphQL Server is running\n');

    // Step 2: Test Web Dashboard Health
    console.log('2. Testing Web Dashboard...');
    const webCheck = await axios.get(WEB_BASE);
    console.log('✅ Web Dashboard is accessible\n');

    // Step 3: Test Login Flow
    console.log('3. Testing Login Flow...');
    const loginResponse = await axios.post(`${API_BASE}/graphql`, {
      query: `
        mutation {
          webLogin(input: {
            identifier: "mandor",
            password: "demo123"
          }) {
            success
            user {
              username
              role
            }
            sessionId
          }
        }
      `
    }, {
      headers: {
        'Content-Type': 'application/json'
      },
      withCredentials: true // Important for cookies
    });

    if (loginResponse.data.data.webLogin.success) {
      console.log('✅ Login successful:', loginResponse.data.data.webLogin.user);
      
      // Extract cookies for next request
      const cookies = loginResponse.headers['set-cookie'];
      console.log('🍪 Cookies received:', cookies ? 'Yes' : 'No');
      
      // Step 4: Test Harvest Query with Authentication
      console.log('\n4. Testing Harvest Query with Authentication...');
      const harvestResponse = await axios.post(`${API_BASE}/graphql`, {
        query: `
          {
            harvestRecords {
              id
              tanggal
              mandor {
                username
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
              beratTbs
              jumlahJanjang
              status
            }
          }
        `
      }, {
        headers: {
          'Content-Type': 'application/json',
          'Cookie': cookies ? cookies.join('; ') : ''
        }
      });

      if (harvestResponse.data.data && harvestResponse.data.data.harvestRecords) {
        const records = harvestResponse.data.data.harvestRecords;
        console.log(`✅ Harvest query successful - Found ${records.length} records:`);
        
        records.forEach((record, index) => {
          console.log(`   ${index + 1}. ${record.block.kodeBlok} - ${record.beratTbs}kg - ${record.status}`);
        });
        
        console.log('\n🎉 HARVEST DASHBOARD SHOULD BE WORKING!');
        console.log('\nNext steps:');
        console.log('1. Visit: http://localhost:3000/dashboard/harvest');
        console.log('2. If still loading, check browser console for errors');
        console.log('3. Clear browser cookies and try logging in again');
        console.log('4. Use the debug page: http://localhost:3000/debug-harvest');
        
      } else {
        console.log('❌ Harvest query failed or returned no data');
        console.log('Response:', JSON.stringify(harvestResponse.data, null, 2));
      }
      
    } else {
      console.log('❌ Login failed:', loginResponse.data.data.webLogin);
    }

  } catch (error) {
    console.error('❌ Test failed:', error.message);
    
    if (error.response) {
      console.error('Response status:', error.response.status);
      console.error('Response data:', error.response.data);
    }
    
    console.log('\n🔧 Troubleshooting steps:');
    console.log('1. Ensure GraphQL server is running on port 8080');
    console.log('2. Ensure Web dashboard is running on port 3000');
    console.log('3. Check if you can access http://localhost:8080/graphql');
    console.log('4. Try the debug page: http://localhost:3000/debug-harvest');
  }
}

// Run the test
testHarvestDashboardFix();