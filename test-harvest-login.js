const fetch = require('node-fetch');

// Test login and create session
async function testLoginAndHarvest() {
  console.log('🔍 Testing login and harvest data access...');
  
  try {
    // Step 1: Login
    console.log('\n1. Testing login...');
    const loginResponse = await fetch('http://localhost:8080/graphql', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        query: `mutation { 
          webLogin(input: { identifier: "mandor", password: "demo123" }) { 
            user { username role } 
          } 
        }`
      })
    });

    const loginData = await loginResponse.json();
    console.log('Login response:', JSON.stringify(loginData, null, 2));

    if (loginData.errors) {
      console.error('❌ Login failed:', loginData.errors);
      return;
    }

    // Step 2: Get cookies from login response
    const cookies = loginResponse.headers.get('set-cookie') || '';
    console.log('Cookies received:', cookies);

    if (!cookies) {
      console.warn('⚠️ No cookies received from login');
    }

    // Step 3: Try to access harvest data
    console.log('\n2. Testing harvest data access...');
    const harvestResponse = await fetch('http://localhost:8080/graphql', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Cookie': cookies,
      },
      body: JSON.stringify({
        query: `query { 
          harvestRecords { 
            id 
            tanggal 
            status 
            beratTbs 
            jumlahJanjang 
            block { kodeBlok nama }
            mandor { nama }
          } 
        }`
      })
    });

    const harvestData = await harvestResponse.json();
    console.log('Harvest data response:', JSON.stringify(harvestData, null, 2));

    if (harvestData.errors) {
      console.error('❌ Harvest data access failed:', harvestData.errors);
    } else {
      console.log('✅ Harvest data accessed successfully!');
      console.log(`Found ${harvestData.data.harvestRecords.length} harvest records`);
    }

    console.log('\n✅ Test completed successfully!');

  } catch (error) {
    console.error('❌ Test failed:', error);
  }
}

testLoginAndHarvest();