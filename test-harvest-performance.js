#!/usr/bin/env node

/**
 * Performance Test Script for Harvest Data Loading
 * Tests the optimizations made to resolve timeout errors
 */

const http = require('http');
const https = require('https');

const config = {
  graphqlUrl: 'http://localhost:8080/graphql',
  testQueries: [
    {
      name: 'Get Harvest Statistics',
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
      `,
      expectedTime: 5000 // Should be under 5 seconds
    },
    {
      name: 'Get Harvest Records (Limited)',
      query: `
        query GetHarvestRecords {
          harvestRecords(limit: 10) {
            id
            tanggal
            status
            beratTbs
            jumlahJanjang
            mandor {
              id
              nama
            }
            block {
              id
              nama
            }
          }
        }
      `,
      expectedTime: 3000 // Should be under 3 seconds
    },
    {
      name: 'Get Pending Harvest Records',
      query: `
        query GetPendingHarvestRecords {
          harvestRecordsByStatus(status: PENDING, limit: 20) {
            id
            tanggal
            status
            beratTbs
            jumlahJanjang
            mandor {
              id
              nama
            }
            block {
              id
              nama
            }
          }
        }
      `,
      expectedTime: 4000 // Should be under 4 seconds
    }
  ]
};

function makeRequest(query) {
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
        'Content-Length': Buffer.byteLength(postData)
      }
    };

    const startTime = Date.now();

    const req = http.request(options, (res) => {
      let data = '';

      res.on('data', (chunk) => {
        data += chunk;
      });

      res.on('end', () => {
        const endTime = Date.now();
        const responseTime = endTime - startTime;

        try {
          const response = JSON.parse(data);
          resolve({
            success: true,
            responseTime,
            data: response,
            statusCode: res.statusCode
          });
        } catch (parseError) {
          resolve({
            success: false,
            responseTime,
            error: 'Parse error: ' + parseError.message,
            rawData: data,
            statusCode: res.statusCode
          });
        }
      });
    });

    req.on('error', (error) => {
      const endTime = Date.now();
      const responseTime = endTime - startTime;
      reject({
        success: false,
        responseTime,
        error: error.message
      });
    });

    // Set timeout
    req.setTimeout(65000, () => {
      req.destroy();
      reject({
        success: false,
        responseTime: 65000,
        error: 'Request timeout (65s)'
      });
    });

    req.write(postData);
    req.end();
  });
}

async function runPerformanceTest() {
  console.log('🚀 Starting Harvest Data Performance Test');
  console.log('=' .repeat(60));

  const results = [];

  for (const test of config.testQueries) {
    console.log(`\n📊 Testing: ${test.name}`);
    console.log(`⏱️  Expected time: <${test.expectedTime}ms`);

    try {
      const result = await makeRequest(test.query);

      if (result.success) {
        console.log(`✅ Success! Response time: ${result.responseTime}ms`);

        if (result.responseTime <= test.expectedTime) {
          console.log('🎉 Performance target met!');
        } else {
          console.log('⚠️  Performance target not met');
        }

        // Check for data
        if (result.data.data) {
          const dataKeys = Object.keys(result.data.data);
          console.log(`📈 Data returned: ${dataKeys.join(', ')}`);

          // Log record counts for harvest queries
          dataKeys.forEach(key => {
            const data = result.data.data[key];
            if (Array.isArray(data)) {
              console.log(`   - ${key}: ${data.length} records`);
            } else if (data && typeof data === 'object') {
              if (data.totalRecords !== undefined) {
                console.log(`   - ${key}: ${data.totalRecords} total records`);
                console.log(`   - ${key}: ${data.pendingRecords} pending`);
                console.log(`   - ${key}: ${data.approvedRecords} approved`);
                console.log(`   - ${key}: ${data.rejectedRecords} rejected`);
              }
            }
          });
        }

        results.push({
          test: test.name,
          success: true,
          responseTime: result.responseTime,
          expectedTime: test.expectedTime,
          passed: result.responseTime <= test.expectedTime
        });
      } else {
        console.log(`❌ Failed! Response time: ${result.responseTime}ms`);
        console.log(`   Error: ${result.error}`);

        results.push({
          test: test.name,
          success: false,
          responseTime: result.responseTime,
          expectedTime: test.expectedTime,
          passed: false,
          error: result.error
        });
      }
    } catch (error) {
      console.log(`💥 Error! Response time: ${error.responseTime}ms`);
      console.log(`   Error: ${error.error}`);

      results.push({
        test: test.name,
        success: false,
        responseTime: error.responseTime,
        expectedTime: test.expectedTime,
        passed: false,
        error: error.error
      });
    }
  }

  // Summary
  console.log('\n' + '='.repeat(60));
  console.log('📊 PERFORMANCE TEST SUMMARY');
  console.log('='.repeat(60));

  const passed = results.filter(r => r.passed).length;
  const total = results.length;

  console.log(`\n✅ Passed: ${passed}/${total} tests`);
  console.log(`❌ Failed: ${total - passed}/${total} tests`);

  console.log('\n📈 Detailed Results:');
  results.forEach(result => {
    const status = result.passed ? '✅' : '❌';
    const timeInfo = `${result.responseTime}ms (target: <${result.expectedTime}ms)`;
    console.log(`${status} ${result.test}: ${timeInfo}`);

    if (!result.success && result.error) {
      console.log(`   Error: ${result.error}`);
    }
  });

  // Performance recommendations
  console.log('\n💡 Recommendations:');
  if (passed === total) {
    console.log('🎉 All performance targets met! System is optimized.');
  } else {
    console.log('⚠️  Some queries are still slow. Consider:');
    console.log('   - Adding more specific database indexes');
    console.log('   - Implementing query result caching');
    console.log('   - Reducing the amount of data returned');
    console.log('   - Adding pagination for large datasets');
  }

  // Calculate average response time
  const avgResponseTime = results.reduce((sum, r) => sum + r.responseTime, 0) / results.length;
  console.log(`\n📊 Average response time: ${Math.round(avgResponseTime)}ms`);

  if (avgResponseTime < 5000) {
    console.log('🚀 Excellent performance!');
  } else if (avgResponseTime < 10000) {
    console.log('✅ Good performance');
  } else {
    console.log('⚠️  Performance needs improvement');
  }
}

// Check if server is running
async function checkServerHealth() {
  try {
    const result = await makeRequest(`
      query {
        __schema {
          types {
            name
          }
        }
      }
    `);
    return result.success;
  } catch (error) {
    return false;
  }
}

async function main() {
  console.log('🔍 Checking server health...');
  const serverHealthy = await checkServerHealth();

  if (!serverHealthy) {
    console.log('❌ Server is not responding. Please make sure the GraphQL server is running on localhost:8080');
    process.exit(1);
  }

  console.log('✅ Server is healthy. Starting performance test...\n');
  await runPerformanceTest();
}

if (require.main === module) {
  main().catch(console.error);
}

module.exports = { runPerformanceTest, checkServerHealth };