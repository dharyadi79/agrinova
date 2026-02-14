async function testGateCheckTable() {
  console.log('Testing Gate Check table and GraphQL query...');

  try {
    // First, authenticate as SATPAM user
    const loginResponse = await fetch('http://localhost:8080/graphql', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        query: `
          mutation WebLogin($input: WebLoginInput!) {
            webLogin(input: $input) {
              success
              sessionId
              user { 
                id
                username
                role 
              }
            }
          }
        `,
        variables: {
          input: { identifier: 'satpam', password: 'demo123' }
        }
      })
    });

    const loginData = await loginResponse.json();
    
    if (!loginData.data?.webLogin?.success) {
      throw new Error('Authentication failed');
    }

    const cookies = loginResponse.headers.get('set-cookie');
    console.log('✅ Authentication successful as SATPAM');

    // Test simple gateCheckRecords query without any relations
    console.log('\n--- Testing simple gateCheckRecords query ---');
    const simpleQuery = await fetch('http://localhost:8080/graphql', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Cookie': cookies || ''
      },
      body: JSON.stringify({
        query: `
          query GetGateCheckRecords {
            gateCheckRecords {
              id
              nomorPolisi
              namaSupir
              intent
              status
              createdAt
            }
          }
        `
      })
    });

    const simpleData = await simpleQuery.json();
    console.log('Simple Gate Check Query:', JSON.stringify(simpleData, null, 2));

    if (simpleData.data?.gateCheckRecords) {
      console.log('✅ Simple gate check query successful');
      console.log('Found', simpleData.data.gateCheckRecords.length, 'gate check records');
    } else if (simpleData.errors) {
      console.log('❌ Simple query errors:', simpleData.errors);
    }

    // If simple query works, try with relations
    if (simpleData.data?.gateCheckRecords !== undefined) {
      console.log('\n--- Testing gateCheckRecords with relations ---');
      const complexQuery = await fetch('http://localhost:8080/graphql', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Cookie': cookies || ''
        },
        body: JSON.stringify({
          query: `
            query GetGateCheckRecordsWithRelations {
              gateCheckRecords {
                id
                nomorPolisi
                namaSupir
                intent
                status
                satpam {
                  username
                  nama
                }
                createdAt
              }
            }
          `
        })
      });

      const complexData = await complexQuery.json();
      console.log('Complex Gate Check Query:', JSON.stringify(complexData, null, 2));

      if (complexData.data?.gateCheckRecords) {
        console.log('✅ Complex gate check query successful');
      } else if (complexData.errors) {
        console.log('❌ Complex query errors:', complexData.errors);
      }
    }

  } catch (error) {
    console.log('❌ Test failed:', error.message);
  }
}

testGateCheckTable();