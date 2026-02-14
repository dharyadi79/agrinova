#!/usr/bin/env node

/**
 * Test harvestStatistics field in GraphQL schema
 */

const http = require('http');

function makeGraphQLRequest(query) {
  return new Promise((resolve, reject) => {
    const postData = JSON.stringify({ query });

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
      res.on('data', (chunk) => data += chunk);
      res.on('end', () => {
        try {
          const response = JSON.parse(data);
          resolve({
            success: true,
            statusCode: res.statusCode,
            data: response
          });
        } catch (parseError) {
          resolve({
            success: false,
            statusCode: res.statusCode,
            error: 'Parse error: ' + parseError.message,
            rawData: data
          });
        }
      });
    });

    req.on('error', (error) => {
      reject({ success: false, error: error.message });
    });

    req.setTimeout(30000, () => {
      req.destroy();
      reject({ success: false, error: 'Request timeout (30s)' });
    });

    req.write(postData);
    req.end();
  });
}

async function testHarvestStatistics() {
  console.log('🚀 Testing harvestStatistics Field');
  console.log('='.repeat(50));

  const statisticsQuery = `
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
  `;

  console.log('\n🔍 Testing harvestStatistics Query...');

  try {
    const result = await makeGraphQLRequest(statisticsQuery);

    if (result.success && result.data.data) {
      if (result.data.data.harvestStatistics) {
        const stats = result.data.data.harvestStatistics;
        console.log('   ✅ SUCCESS: harvestStatistics field is working!');
        console.log('   📊 Statistics returned:');
        console.log(`      - Total Records: ${stats.totalRecords}`);
        console.log(`      - Pending: ${stats.pendingRecords}`);
        console.log(`      - Approved: ${stats.approvedRecords}`);
        console.log(`      - Rejected: ${stats.rejectedRecords}`);
        console.log(`      - Total Weight: ${stats.totalBeratTbs} kg`);
        console.log(`      - Total Bunches: ${stats.totalJanjang}`);
        console.log(`      - Average/Record: ${stats.averagePerRecord} kg`);
        console.log(`      - Last Updated: ${stats.lastUpdated}`);
      } else {
        console.log('   ❌ FAILED: harvestStatistics returned null/undefined');
        console.log('   📋 Available fields:', Object.keys(result.data.data));
      }
    } else {
      console.log('   ❌ FAILED: GraphQL Query Error');
      console.log('   📋 Error details:', result.data.errors);

      // Check for specific field errors
      const errorStr = JSON.stringify(result.data.errors || []).toLowerCase();
      if (errorStr.includes('cannot query field')) {
        console.log('   🚫 FIELD NOT FOUND: harvestStatistics field is not in schema');
      }
    }
  } catch (error) {
    console.log('   💥 Network Error:', error);
  }

  console.log('\n' + '='.repeat(50));
  console.log('🎯 Test Results Summary');
  console.log('='.repeat(50));

  console.log('\n💡 Next Steps:');
  console.log('• If SUCCESS: Frontend can use harvestStatistics query');
  console.log('• If FAILED: Need to add resolver for harvestStatistics field');
  console.log('• If FIELD NOT FOUND: Schema generation issue needs fixing');
}

if (require.main === module) {
  testHarvestStatistics().catch(console.error);
}

module.exports = { testHarvestStatistics };