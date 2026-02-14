async function testSatpamGateCheck() {
  console.log('Testing SATPAM Gate Check GraphQL queries...');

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
              message
            }
          }
        `,
        variables: {
          input: { identifier: 'satpam', password: 'demo123' }
        }
      })
    });

    const loginData = await loginResponse.json();
    console.log('Login Response:', JSON.stringify(loginData, null, 2));

    if (!loginData.data?.webLogin?.success) {
      throw new Error('Authentication failed: ' + loginData.data?.webLogin?.message);
    }

    // Extract authentication cookies
    const cookies = loginResponse.headers.get('set-cookie');
    console.log('✅ Authentication successful as SATPAM');

    // Test gateCheckRecords query
    console.log('\n--- Testing gateCheckRecords query ---');
    const gateCheckResponse = await fetch('http://localhost:8080/graphql', {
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
              waktuMasuk
              waktuKeluar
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

    const gateCheckData = await gateCheckResponse.json();
    console.log('Gate Check Records:', JSON.stringify(gateCheckData, null, 2));

    if (gateCheckData.data?.gateCheckRecords) {
      console.log('✅ Gate check records query successful');
      console.log('Found', gateCheckData.data.gateCheckRecords.length, 'gate check records');
    } else if (gateCheckData.errors) {
      console.log('❌ GraphQL errors:', gateCheckData.errors);
    }

    // Test QR token queries
    console.log('\n--- Testing QR token queries ---');
    const qrTokenResponse = await fetch('http://localhost:8080/graphql', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Cookie': cookies || ''
      },
      body: JSON.stringify({
        query: `
          query GetQRTokens {
            qrTokens {
              id
              jti
              generationIntent
              allowedScan
              status
              currentUsage
              maxUsage
              expiresAt
              generatedAt
              generatedUser {
                username
                nama
              }
            }
          }
        `
      })
    });

    const qrTokenData = await qrTokenResponse.json();
    console.log('QR Tokens:', JSON.stringify(qrTokenData, null, 2));

    if (qrTokenData.data?.qrTokens) {
      console.log('✅ QR tokens query successful');
      console.log('Found', qrTokenData.data.qrTokens.length, 'QR tokens');
    } else if (qrTokenData.errors) {
      console.log('❌ QR tokens query errors:', qrTokenData.errors);
    }

    // Test createGateCheck mutation
    console.log('\n--- Testing createGateCheck mutation ---');
    const createGateCheckResponse = await fetch('http://localhost:8080/graphql', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Cookie': cookies || ''
      },
      body: JSON.stringify({
        query: `
          mutation CreateGateCheck($input: CreateGateCheckInput!) {
            createGateCheck(input: $input) {
              id
              nomorPolisi
              namaSupir
              intent
              status
              satpam {
                username
              }
              createdAt
            }
          }
        `,
        variables: {
          input: {
            nomorPolisi: "B-1234-TEST",
            namaSupir: "Test Driver",
            intent: "ENTRY",
            muatan: "TBS Test"
          }
        }
      })
    });

    const createGateCheckData = await createGateCheckResponse.json();
    console.log('Create Gate Check:', JSON.stringify(createGateCheckData, null, 2));

    if (createGateCheckData.data?.createGateCheck) {
      console.log('✅ Create gate check mutation successful');
      console.log('Created gate check ID:', createGateCheckData.data.createGateCheck.id);
    } else if (createGateCheckData.errors) {
      console.log('❌ Create gate check errors:', createGateCheckData.errors);
    }

  } catch (error) {
    console.log('❌ Test failed:', error.message);
  }
}

testSatpamGateCheck();