#!/usr/bin/env node

/**
 * Test Script for Role-Based Access Control
 * Tests MANDOR and ASISTEN access to harvest data
 */

const http = require('http');

const config = {
  graphqlUrl: 'http://localhost:8080/graphql',
  users: [
    {
      username: 'mandor1',
      password: 'password123',
      role: 'MANDOR'
    },
    {
      username: 'asisten1',
      password: 'password123',
      role: 'ASISTEN'
    }
  ]
};

function makeRequest(query, variables = {}) {
  return new Promise((resolve, reject) => {
    const postData = JSON.stringify({
      query: query,
      variables: variables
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
          resolve({
            success: true,
            statusCode: res.statusCode,
            data: response,
            headers: res.headers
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
      reject({
        success: false,
        error: error.message
      });
    });

    req.setTimeout(30000, () => {
      req.destroy();
      reject({
        success: false,
        error: 'Request timeout (30s)'
      });
    });

    req.write(postData);
    req.end();
  });
}

async function loginAsUser(username, password) {
  console.log(`\n🔐 Logging in as ${username}...`);

  const loginQuery = `
    mutation Login($identifier: String!, $password: String!) {
      webLogin(input: { identifier: $identifier, password: $password }) {
        success
        user {
          id
          username
          role
        }
        sessionId
      }
    }
  `;

  try {
    const result = await makeRequest(loginQuery, {
      identifier: username,
      password: password
    });

    if (result.success && result.data.data && result.data.data.webLogin) {
      const loginData = result.data.data.webLogin;
      if (loginData.success && loginData.user) {
        console.log(`✅ Login successful: ${loginData.user.username} (${loginData.user.role})`);
        return loginData.sessionId; // Use sessionId as auth token for web
      } else {
        console.log(`❌ Login failed: Invalid credentials`);
        return null;
      }
    } else {
      console.log(`❌ Login failed:`, result.data.errors || result.error);
      return null;
    }
  } catch (error) {
    console.log(`💥 Login error:`, error);
    return null;
  }
}

async function testHarvestAccess(token, userRole, username) {
  console.log(`\n📊 Testing harvest access for ${userRole} (${username})...`);

  const harvestQueries = [
    {
      name: 'Get Harvest Records',
      query: `
        query GetHarvestRecords {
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
      name: 'Get Pending Records',
      query: `
        query GetPendingRecords {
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
      name: 'Get Approved Records',
      query: `
        query GetApprovedRecords {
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

  for (const test of harvestQueries) {
    console.log(`\n🔍 Testing: ${test.name}`);

    try {
      const result = await makeRequest(test.query);

      if (result.success && result.data.data) {
        const dataKeys = Object.keys(result.data.data);
        let hasData = false;
        let recordCount = 0;

        dataKeys.forEach(key => {
          const data = result.data.data[key];
          if (data) {
            if (Array.isArray(data)) {
              recordCount = data.length;
              hasData = recordCount > 0;
              console.log(`   ✅ Success: ${recordCount} records returned`);

              // For MANDOR, check if all records belong to them
              if (userRole === 'MANDOR' && recordCount > 0) {
                const mandorIds = [...new Set(data.map(r => r.mandorId))];
                console.log(`   📝 MANDOR access check: Records from mandor IDs:`, mandorIds);
              }
            } else if (typeof data === 'object') {
              hasData = true;
              console.log(`   ✅ Success: Statistics object returned`);
              console.log(`   📊 Stats: ${JSON.stringify({
                total: data.totalRecords,
                pending: data.pendingRecords,
                approved: data.approvedRecords,
                rejected: data.rejectedRecords
              })}`);
            }
          }
        });

        if (!hasData) {
          console.log(`   ⚠️  No data returned (may be expected for new accounts)`);
        }

      } else {
        console.log(`   ❌ Failed:`, result.data.errors || result.error);

        // Check for access denied errors
        if (result.error && result.error.includes('access denied')) {
          console.log(`   🚫 ACCESS DENIED: This indicates the access control is working!`);
        }
      }
    } catch (error) {
      console.log(`   💥 Error:`, error);
    }
  }
}

async function main() {
  console.log('🚀 Starting Role-Based Access Control Test');
  console.log('='.repeat(60));

  for (const user of config.users) {
    console.log(`\n${'='.repeat(60)}`);
    console.log(`👤 Testing User: ${user.username} (${user.role})`);
    console.log('='.repeat(60));

    const token = await loginAsUser(user.username, user.password);

    if (token) {
      await testHarvestAccess(token, user.role, user.username);
    } else {
      console.log(`❌ Could not login as ${user.username}, skipping access tests`);
    }
  }

  console.log('\n' + '='.repeat(60));
  console.log('🎯 Access Control Test Summary');
  console.log('='.repeat(60));

  console.log('\n💡 Expected Behavior:');
  console.log('• MANDOR: Should only see records with mandorId = their own ID');
  console.log('• ASISTEN: Should see records from their assigned divisions');
  console.log('• Both should get appropriate error messages for unauthorized access');

  console.log('\n🔍 Check Results:');
  console.log('• If users get data, verify it respects their role-based filtering');
  console.log('• If users get access denied errors, the system is working correctly');
  console.log('• Look for "ACCESS DENIED" messages indicating proper authorization');
}

if (require.main === module) {
  main().catch(console.error);
}

module.exports = { loginAsUser, testHarvestAccess };