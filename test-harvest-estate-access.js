// Test script to verify harvest data loading with estate access
const fetch = require('node-fetch');

async function testHarvestData() {
  const GraphQL_ENDPOINT = 'http://localhost:8080/graphql';

  // Test login as Mandor
  const loginQuery = `
    mutation {
      webLogin(input: {
        identifier: "mandor",
        password: "password123"
      }) {
        success
        user {
          username
          role
        }
        sessionId
      }
    }
  `;

  try {
    // Login
    console.log('🔐 Logging in as Mandor...');
    const loginResponse = await fetch(GraphQL_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query: loginQuery })
    });

    const loginData = await loginResponse.json();

    if (loginData.errors) {
      console.error('❌ Login failed:', loginData.errors);
      return;
    }

    if (!loginData.data.webLogin.success) {
      console.error('❌ Login failed:', loginData.data.webLogin);
      return;
    }

    console.log('✅ Login successful');
    console.log('User:', loginData.data.webLogin.user);
    console.log('Session ID:', loginData.data.webLogin.sessionId);

    // Extract cookies from login response for subsequent requests
    const cookies = loginResponse.headers.get('set-cookie');
    const headers = {
      'Content-Type': 'application/json',
    };

    if (cookies) {
      headers['Cookie'] = cookies.split(';')[0]; // Use first cookie
    }

    // Test harvest records query
    const harvestQuery = `
      query {
        harvestRecords {
          id
          tanggal
          beratTbs
          jumlahJanjang
          status
          mandor {
            nama
          }
          block {
            nama
            kodeBlok
            division {
              nama
              estateId
            }
          }
        }
      }
    `;

    console.log('🌾 Testing harvest records...');
    const harvestResponse = await fetch(GraphQL_ENDPOINT, {
      method: 'POST',
      headers: headers,
      body: JSON.stringify({ query: harvestQuery })
    });

    const harvestData = await harvestResponse.json();

    if (harvestData.errors) {
      console.error('❌ Harvest records query failed:', harvestData.errors);
      return;
    }

    console.log('✅ Harvest records loaded successfully:');
    console.log('Records found:', harvestData.data.harvestRecords.length);

    // Test myAssignments query to verify estate access
    const assignmentsQuery = `
      query {
        myAssignments {
          estates {
            id
            nama
          }
          divisions {
            id
            nama
            estateId
            blocks {
              id
              nama
              kodeBlok
            }
          }
          companies {
            id
            nama
          }
        }
      }
    `;

    console.log('📋 Testing user assignments...');
    const assignmentsResponse = await fetch(GraphQL_ENDPOINT, {
      method: 'POST',
      headers: headers,
      body: JSON.stringify({ query: assignmentsQuery })
    });

    const assignmentsData = await assignmentsResponse.json();

    if (assignmentsData.errors) {
      console.error('❌ Assignments query failed:', assignmentsData.errors);
      return;
    }

    console.log('✅ User assignments loaded successfully:');
    console.log('Estates found:', assignmentsData.data.myAssignments.estates.length);
    console.log('Divisions found:', assignmentsData.data.myAssignments.divisions.length);
    console.log('Companies found:', assignmentsData.data.myAssignments.companies.length);

    // Test harvest records by status
    const harvestStatusQuery = `
      query {
        harvestRecordsByStatus(status: PENDING) {
          id
          tanggal
          beratTbs
          jumlahJanjang
          status
          mandor {
            nama
          }
          block {
            nama
            kodeBlok
            division {
              nama
              estateId
            }
          }
        }
      }
    `;

    console.log('🌾 Testing harvest records by status...');
    const harvestStatusResponse = await fetch(GraphQL_ENDPOINT, {
      method: 'POST',
      headers: headers,
      body: JSON.stringify({ query: harvestStatusQuery })
    });

    const harvestStatusData = await harvestStatusResponse.json();

    if (harvestStatusData.errors) {
      console.error('❌ Harvest records by status query failed:', harvestStatusData.errors);
      return;
    }

    console.log('✅ Harvest records by status loaded successfully:');
    console.log('Pending records found:', harvestStatusData.data.harvestRecordsByStatus.length);

    console.log('\n🎉 All tests passed! Estate access issue has been resolved.');

  } catch (error) {
    console.error('❌ Test failed:', error.message);
  }
}

testHarvestData();