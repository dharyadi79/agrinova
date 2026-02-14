#!/usr/bin/env node

/**
 * Comprehensive Harvest Dashboard Timeout Test
 * Tests the complete flow from frontend to backend to verify timeout fix
 */

const http = require('http');
const https = require('https');

const WEB_URL = 'http://localhost:3000';
const GRAPHQL_URL = 'http://localhost:8080/graphql';
const WS_URL = 'ws://localhost:8080/ws';

// Utility function for timing HTTP requests
function timedRequest(url, options = {}) {
  return new Promise((resolve, reject) => {
    const startTime = Date.now();
    const protocol = url.startsWith('https') ? https : http;

    const req = protocol.request(url, options, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        const endTime = Date.now();
        resolve({
          status: res.statusCode,
          time: (endTime - startTime) / 1000,
          size: data.length,
          success: res.statusCode >= 200 && res.statusCode < 400
        });
      });
    });

    req.on('error', (err) => {
      const endTime = Date.now();
      reject({
        error: err.message,
        time: (endTime - startTime) / 1000,
        success: false
      });
    });

    if (options.body) {
      req.write(options.body);
    }
    req.end();
  });
}

// Test GraphQL harvest query
async function testGraphQLHarvestQuery() {
  console.log('\n🔍 Testing GraphQL Harvest Query...');

  const query = JSON.stringify({
    query: `
      query GetHarvestRecords {
        harvestRecords {
          id
          tanggal
          mandorId
          mandor {
            id
            username
            nama
          }
          blockId
          block {
            id
            kodeBlok
            nama
          }
          karyawan
          beratTbs
          jumlahJanjang
          status
          createdAt
          updatedAt
        }
      }
    `
  });

  try {
    const result = await timedRequest(GRAPHQL_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(query)
      },
      body: query
    });

    console.log(`   ⏱️  Response time: ${result.time.toFixed(3)}s`);
    console.log(`   📊 Status: ${result.status}`);
    console.log(`   📦 Size: ${result.size} bytes`);
    console.log(`   ✅ Success: ${result.success}`);

    if (result.time < 1.0) {
      console.log('   🚀 GraphQL query performance is EXCELLENT');
    } else if (result.time < 3.0) {
      console.log('   ✅ GraphQL query performance is GOOD');
    } else {
      console.log('   ⚠️  GraphQL query performance needs attention');
    }

    return result;
  } catch (error) {
    console.log(`   ❌ GraphQL query failed: ${error.error}`);
    console.log(`   ⏱️  Time to failure: ${error.time.toFixed(3)}s`);
    return error;
  }
}

// Test web dashboard page load
async function testWebDashboardLoad() {
  console.log('\n🔍 Testing Web Dashboard Load...');

  try {
    const result = await timedRequest(`${WEB_URL}/dashboard/harvest`);

    console.log(`   ⏱️  Response time: ${result.time.toFixed(3)}s`);
    console.log(`   📊 Status: ${result.status}`);
    console.log(`   📦 Size: ${result.size} bytes`);
    console.log(`   ✅ Success: ${result.success}`);

    if (result.time < 1.0) {
      console.log('   🚀 Web dashboard performance is EXCELLENT');
    } else if (result.time < 3.0) {
      console.log('   ✅ Web dashboard performance is GOOD');
    } else {
      console.log('   ⚠️  Web dashboard performance needs attention');
    }

    return result;
  } catch (error) {
    console.log(`   ❌ Web dashboard failed: ${error.error}`);
    console.log(`   ⏱️  Time to failure: ${error.time.toFixed(3)}s`);
    return error;
  }
}

// Test WebSocket connection
async function testWebSocketConnection() {
  console.log('\n🔍 Testing WebSocket Connection...');

  return new Promise((resolve) => {
    const startTime = Date.now();
    const WebSocket = require('ws');

    try {
      const ws = new WebSocket(WS_URL);

      const timeout = setTimeout(() => {
        ws.terminate();
        const endTime = Date.now();
        resolve({
          success: false,
          time: (endTime - startTime) / 1000,
          error: 'Connection timeout'
        });
      }, 5000);

      ws.on('open', () => {
        clearTimeout(timeout);
        const endTime = Date.now();
        ws.close();

        resolve({
          success: true,
          time: (endTime - startTime) / 1000,
          status: 'Connection established'
        });
      });

      ws.on('error', (err) => {
        clearTimeout(timeout);
        const endTime = Date.now();

        resolve({
          success: false,
          time: (endTime - startTime) / 1000,
          error: err.message
        });
      });

    } catch (error) {
      const endTime = Date.now();
      resolve({
        success: false,
        time: (endTime - startTime) / 1000,
        error: error.message
      });
    }
  });
}

// Main test execution
async function runTimeoutTest() {
  console.log('🚀 AGRINOVA HARVEST DASHBOARD TIMEOUT ANALYSIS');
  console.log('=' .repeat(60));
  console.log('Testing all components for timeout issues...');
  console.log('Expected: All responses should be under 30 seconds (new timeout setting)');
  console.log('Ideal: All responses should be under 1 second for optimal UX');

  const results = {};

  // Test 1: GraphQL API
  results.graphql = await testGraphQLHarvestQuery();

  // Test 2: Web Dashboard
  results.web = await testWebDashboardLoad();

  // Test 3: WebSocket Connection
  results.websocket = await testWebSocketConnection();

  if (results.websocket.success) {
    console.log(`   ⏱️  Connection time: ${results.websocket.time.toFixed(3)}s`);
    console.log(`   📊 Status: ${results.websocket.status}`);
    console.log(`   ✅ Success: ${results.websocket.success}`);
  } else {
    console.log(`   ❌ WebSocket failed: ${results.websocket.error}`);
    console.log(`   ⏱️  Time to failure: ${results.websocket.time.toFixed(3)}s`);
  }

  // Analysis
  console.log('\n📊 TIMEOUT ANALYSIS SUMMARY');
  console.log('=' .repeat(60));

  const allSuccessful = Object.values(results).every(r => r.success !== false);
  const allFast = Object.values(results).every(r => r.time < 3.0);
  const allUnderTimeout = Object.values(results).every(r => r.time < 30.0);

  if (allSuccessful && allFast) {
    console.log('🎉 ALL SYSTEMS PERFORMING EXCELLENTLY');
    console.log('   ✅ No timeout issues detected');
    console.log('   ✅ All components responding quickly');
    console.log('   ✅ The 30-second timeout fix should prevent timeout errors');
  } else if (allSuccessful && allUnderTimeout) {
    console.log('✅ ALL SYSTEMS FUNCTIONING PROPERLY');
    console.log('   ✅ No timeout issues detected');
    console.log('   ✅ All components under 30-second timeout threshold');
    console.log('   ✅ The timeout fix should resolve the "signal timed out" error');
  } else {
    console.log('⚠️  PERFORMANCE ISSUES DETECTED');
    console.log('   🔍 Some components may still experience timeout issues');
    console.log('   🔍 Further investigation needed for slow components');
  }

  console.log('\n🔧 TIMEOUT FIX IMPLEMENTED:');
  console.log('   📝 HarvestList.tsx: AbortSignal.timeout(10000) → AbortSignal.timeout(30000)');
  console.log('   📝 HarvestStats.tsx: AbortSignal.timeout(10000) → AbortSignal.timeout(30000)');
  console.log('   🎯 This should resolve the "Error: signal timed out" issues');

  console.log('\n📈 RECOMMENDATIONS:');
  console.log('   1. Monitor the harvest dashboard for timeout errors');
  console.log('   2. If performance is still slow, investigate database query optimization');
  console.log('   3. Consider implementing loading states for better user experience');
  console.log('   4. Monitor WebSocket connections for real-time features');

  return allUnderTimeout;
}

// Run the test
runTimeoutTest()
  .then(success => {
    process.exit(success ? 0 : 1);
  })
  .catch(error => {
    console.error('Test execution failed:', error);
    process.exit(1);
  });