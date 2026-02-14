#!/usr/bin/env node

/**
 * Simple Test for Harvest Access Control
 * Tests the harvest queries to see if access control is working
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

async function testHarvestAccess() {
  console.log('🚀 Testing Harvest Access Control');
  console.log('='.repeat(50));

  const testQueries = [
    {
      name: 'Get All Harvest Records',
      query: `
        query {
          harvestRecords {
            id
            tanggal
            mandorId
            blockId
            beratTbs
            jumlahJanjang
            status
          }
        }
      `
    },
    {
      name: 'Get Pending Records Only',
      query: `
        query {
          harvestRecordsByStatus(status: PENDING) {
            id
            mandorId
            status
            beratTbs
          }
        }
      `
    },
    {
      name: 'Get Approved Records Only',
      query: `
        query {
          harvestRecordsByStatus(status: APPROVED) {
            id
            mandorId
            status
            beratTbs
          }
        }
      `
    }
  ];

  for (const test of testQueries) {
    console.log(`\n🔍 Testing: ${test.name}`);

    try {
      const result = await makeGraphQLRequest(test.query);

      if (result.success && result.data.data) {
        const dataKeys = Object.keys(result.data.data);
        let hasData = false;
        let totalRecords = 0;

        dataKeys.forEach(key => {
          const data = result.data.data[key];
          if (Array.isArray(data)) {
            totalRecords = data.length;
            hasData = totalRecords > 0;

            if (hasData) {
              console.log(`   ✅ Success: ${totalRecords} records returned`);

              // Analyze access control
              if (test.name.includes('All Harvest Records')) {
                const mandorIds = [...new Set(data.map(r => r.mandorId))];
                const statusCounts = {};

                data.forEach(record => {
                  statusCounts[record.status] = (statusCounts[record.status] || 0) + 1;
                });

                console.log(`   📊 Analysis:`);
                console.log(`      - Records from ${mandorIds.length} different mandor(s): ${mandorIds.join(', ')}`);
                console.log(`      - Status distribution:`, statusCounts);
                console.log(`      - Total weight: ${data.reduce((sum, r) => sum + r.beratTbs, 0).toFixed(2)} kg`);

                if (mandorIds.length === 1) {
                  console.log(`   🎯 ACCESS CONTROL WORKING: Only showing records from 1 mandor!`);
                } else {
                  console.log(`   ⚠️  No access control detected: Showing records from multiple mandors`);
                }
              }
            } else {
              console.log(`   📝 No records found (may be normal for fresh database)`);
            }
          }
        });

        if (!hasData) {
          console.log(`   ℹ️  No data returned`);
        }

      } else {
        console.log(`   ❌ Failed:`, result.data.errors || result.error);

        // Check for access denied patterns
        const errorStr = JSON.stringify(result.data.errors || result.error || '').toLowerCase();
        if (errorStr.includes('access denied') || errorStr.includes('unauthorized')) {
          console.log(`   🚫 ACCESS DENIED: This indicates access control is working!`);
        }
      }
    } catch (error) {
      console.log(`   💥 Error:`, error);
    }
  }

  console.log('\n' + '='.repeat(50));
  console.log('🎯 Access Control Test Results');
  console.log('='.repeat(50));

  console.log('\n💡 What to look for:');
  console.log('• If you see "ACCESS CONTROL WORKING": System is filtering by user');
  console.log('• If you see "No access control detected": System needs more work');
  console.log('• If you see "ACCESS DENIED": System is blocking unauthorized access');
  console.log('• For MANDOR users: Should only see records with their own mandorId');
  console.log('• For ASISTEN users: Should see records from their assigned divisions');
}

if (require.main === module) {
  testHarvestAccess().catch(console.error);
}

module.exports = { testHarvestAccess };