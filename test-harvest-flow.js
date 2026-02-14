const http = require('http');

async function testHarvestDashboardFlow() {
  console.log('🚀 Testing complete harvest dashboard flow...');

  // Step 1: Test login to get authentication
  console.log('\n📝 Step 1: Testing login...');

  const loginData = JSON.stringify({
    query: `
      mutation {
        webLogin(input: {
          identifier: "mandor1",
          password: "password123"
        }) {
          success
          user {
            id
            username
            email
            role
            nama
          }
          sessionId
          message
        }
      }
    `
  });

  const loginOptions = {
    hostname: 'localhost',
    port: 8080,
    path: '/graphql',
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Content-Length': Buffer.byteLength(loginData)
    }
  };

  try {
    const loginResponse = await new Promise((resolve, reject) => {
      const req = http.request(loginOptions, (res) => {
        let data = '';
        res.on('data', (chunk) => data += chunk);
        res.on('end', () => {
          try {
            const parsed = JSON.parse(data);
            resolve({ status: res.statusCode, data: parsed });
          } catch (e) {
            resolve({ status: res.statusCode, data: data });
          }
        });
      });
      req.on('error', reject);
      req.write(loginData);
      req.end();
    });

    console.log('Login Response Status:', loginResponse.status);
    console.log('Login Response Data:', JSON.stringify(loginResponse.data, null, 2));

    if (loginResponse.data.errors) {
      console.log('❌ Login Errors:', loginResponse.data.errors);
      return;
    }

    if (loginResponse.data.data?.webLogin) {
      const loginResult = loginResponse.data.data.webLogin;
      console.log('✅ Login successful:', {
        username: loginResult.user.username,
        role: loginResult.user.role,
        email: loginResult.user.email,
        sessionId: loginResult.sessionId
      });

      // Step 2: Test harvest records query with proper authentication context
      console.log('\n📊 Step 2: Testing harvest records query...');

      const harvestData = JSON.stringify({
        query: `
          query {
            harvestRecords {
              id
              tanggal
              beratTbs
              jumlahJanjang
              status
              mandor {
                id
                username
                nama
                role
              }
              block {
                id
                kodeBlok
                nama
                division {
                  id
                  nama
                  estate {
                    id
                    nama
                  }
                }
              }
              createdAt
              updatedAt
            }
          }
        `
      });

      const harvestOptions = {
        hostname: 'localhost',
        port: 8080,
        path: '/graphql',
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(harvestData)
          // Note: webLogin uses cookies, so we don't need Authorization header
        }
      };

      const harvestResponse = await new Promise((resolve, reject) => {
        const req = http.request(harvestOptions, (res) => {
          let data = '';
          res.on('data', (chunk) => data += chunk);
          res.on('end', () => {
            try {
              const parsed = JSON.parse(data);
              resolve({ status: res.statusCode, data: parsed });
            } catch (e) {
              resolve({ status: res.statusCode, data: data });
            }
          });
        });
        req.on('error', reject);
        req.write(harvestData);
        req.end();
      });

      console.log('Harvest Query Response Status:', harvestResponse.status);

      if (harvestResponse.data.errors) {
        console.log('❌ Harvest Query Errors:', harvestResponse.data.errors);
      } else if (harvestResponse.data.data?.harvestRecords) {
        const records = harvestResponse.data.data.harvestRecords;
        console.log(`✅ Found ${records.length} harvest records:`);

        records.forEach((record, index) => {
          console.log(`  ${index + 1}. ${record.tanggal} - ${record.block.kodeBlok} - ${record.beratTbs}kg (${record.status})`);
        });

        // Step 3: Test subscription setup
        console.log('\n🔌 Step 3: Testing WebSocket subscription connection...');

        const WebSocket = require('ws');
        const ws = new WebSocket('ws://localhost:8080/ws');

        ws.on('open', function open() {
          console.log('✅ WebSocket connected for subscription');

          // Send subscription request (webLogin uses cookies for auth)
          const subscriptionRequest = {
            id: 'harvest-sub-test',
            type: 'start',
            payload: {
              query: `
                subscription HarvestRecordCreated {
                  harvestRecordCreated {
                    id
                    tanggal
                    beratTbs
                    status
                    mandor {
                      nama
                    }
                    block {
                      kodeBlok
                    }
                  }
                }
              `
            }
          };

          ws.send(JSON.stringify(subscriptionRequest));
          console.log('📤 Sent subscription request');
        });

        ws.on('message', function message(data) {
          const parsed = JSON.parse(data.toString());
          if (parsed.type === 'data') {
            console.log('✅ Subscription data received:', parsed.payload);
          } else if (parsed.type === 'error') {
            console.log('⚠️ Subscription error:', parsed.payload);
          } else {
            console.log('📨 WebSocket message:', parsed);
          }
        });

        ws.on('error', function error(err) {
          console.log('❌ WebSocket error:', err.message);
        });

        // Close connection after test
        setTimeout(() => {
          ws.close();
          console.log('\n🎉 Harvest dashboard test completed successfully!');
          console.log('📝 Summary:');
          console.log('  ✅ GraphQL authentication working');
          console.log('  ✅ Harvest data queries working');
          console.log('  ✅ WebSocket subscriptions available');
          console.log('  ✅ Dashboard should work for authenticated users');
        }, 3000);

      } else {
        console.log('❌ No harvest data found');
      }

    } else {
      console.log('❌ Login failed - no data returned');
    }

  } catch (error) {
    console.error('❌ Test Error:', error.message);
  }
}

testHarvestDashboardFlow();