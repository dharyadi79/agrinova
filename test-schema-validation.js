#!/usr/bin/env node

// Simple schema validation test - check if queries are syntactically valid
const http = require('http');

function validateGraphQLSchema(query) {
  return new Promise((resolve, reject) => {
    const postData = JSON.stringify({
      query: `query IntrospectionQuery {
        __schema {
          types {
            name
            fields {
              name
              type {
                name
                kind
              }
            }
          }
        }
      }`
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

function testQuerySyntax(query) {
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

          // Check if the error is a schema validation error vs authentication error
          if (response.errors) {
            const authErrors = response.errors.filter(err =>
              err.message.includes('authentication') ||
              err.message.includes('unauthorized') ||
              err.message.includes('not authenticated')
            );

            const schemaErrors = response.errors.filter(err =>
              err.message.includes('Cannot query field') ||
              err.message.includes('does not exist') ||
              err.message.includes('field') && err.message.includes('type') ||
              err.extensions?.code === 'GRAPHQL_VALIDATION_FAILED'
            );

            if (schemaErrors.length > 0) {
              resolve({ valid: false, errors: schemaErrors, type: 'SCHEMA_ERROR' });
            } else if (authErrors.length > 0) {
              resolve({ valid: true, errors: authErrors, type: 'AUTH_ERROR' });
            } else {
              resolve({ valid: false, errors: response.errors, type: 'OTHER_ERROR' });
            }
          } else {
            resolve({ valid: true, errors: [], type: 'SUCCESS' });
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

async function testSchemaValidation() {
  console.log('🔍 Testing GraphQL Schema Validation...\n');

  const TEST_QUERIES = [
    {
      name: 'GET_BLOCKS_FOR_HARVEST (FIXED)',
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
      `,
      expectedToPass: true
    },
    {
      name: 'GET_BLOCKS_FOR_HARVEST (ORIGINAL BROKEN)',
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
              estate {
                id
                nama
              }
            }
          }
        }
      `,
      expectedToPass: false
    }
  ];

  let passedTests = 0;
  let totalTests = TEST_QUERIES.length;

  for (const test of TEST_QUERIES) {
    console.log(`📋 Testing: ${test.name}`);

    try {
      const result = await testQuerySyntax(test.query);

      if (result.type === 'SCHEMA_ERROR') {
        console.log(`❌ SCHEMA ERROR: ${test.name}`);
        console.log(`   Errors: ${JSON.stringify(result.errors, null, 2)}`);
        if (!test.expectedToPass) {
          console.log(`   ✅ Expected to fail (this is the broken version)`);
          passedTests++;
        }
      } else if (result.type === 'AUTH_ERROR') {
        console.log(`✅ SCHEMA VALID: ${test.name}`);
        console.log(`   Auth errors are expected - no schema issues found`);
        if (test.expectedToPass) {
          passedTests++;
        }
      } else if (result.type === 'SUCCESS') {
        console.log(`✅ PASSED: ${test.name}`);
        console.log(`   Query executed successfully`);
        if (test.expectedToPass) {
          passedTests++;
        }
      } else {
        console.log(`❌ OTHER ERROR: ${test.name}`);
        console.log(`   Errors: ${JSON.stringify(result.errors, null, 2)}`);
      }

    } catch (error) {
      console.log(`❌ NETWORK ERROR: ${test.name}`);
      console.log(`   Network error: ${error.message}`);
    }

    console.log('');
  }

  console.log(`\n📊 Schema Validation Results: ${passedTests}/${totalTests} tests behave as expected`);

  if (passedTests === totalTests) {
    console.log('🎉 Schema validation successful!');
    console.log('✅ Fixed query works without schema errors');
    console.log('✅ Broken query fails as expected');
    console.log('✅ No more "Cannot query field \'estate\' on type \'Division\'" errors');
    process.exit(0);
  } else {
    console.log('💥 Some schema validation tests failed.');
    process.exit(1);
  }
}

testSchemaValidation().catch(error => {
  console.error('💥 Schema validation test failed:', error.message);
  process.exit(1);
});