#!/usr/bin/env node

// Test script to verify GraphQL queries work without schema errors
const http = require('http');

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

function makeGraphQLRequest(query) {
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

async function testQueries() {
  console.log('🧪 Testing GraphQL Queries...\n');

  let passedTests = 0;
  let totalTests = TEST_QUERIES.length;

  for (const test of TEST_QUERIES) {
    console.log(`📋 Testing: ${test.name}`);

    try {
      const response = await makeGraphQLRequest(test.query);

      if (response.errors) {
        console.log(`❌ FAILED: ${test.name}`);
        console.log(`   Errors: ${JSON.stringify(response.errors, null, 2)}`);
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

  console.log(`\n📊 Test Results: ${passedTests}/${totalTests} queries passed`);

  if (passedTests === totalTests) {
    console.log('🎉 All GraphQL queries are working correctly!');
    process.exit(0);
  } else {
    console.log('💥 Some queries have schema errors. Please check the output above.');
    process.exit(1);
  }
}

testQueries().catch(error => {
  console.error('💥 Test script failed:', error.message);
  process.exit(1);
});