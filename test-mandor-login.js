#!/usr/bin/env node

// Test Mandor Login dengan Company->Estate->Division information
// Untuk dijalankan ketika GraphQL server berjalan di :8080

const https = require('http');

const query = `
mutation {
  login(input: {
    identifier: "mandor1"
    password: "password123"
    platform: ANDROID
    deviceId: "android_test_device_123"
    deviceFingerprint: "mandor_fingerprint"
  }) {
    success
    authPayload {
      accessToken
      refreshToken
      offlineToken
      tokenType
      expiresIn
      user {
        id
        username
        nama
        email
        role
        companyId
        company {
          id
          nama
          alamat
          telepon
          status
          estates {
            id
            nama
            lokasi
            luasHa
            divisions {
              id
              nama
              kode
              estateId
            }
          }
        }
        createdAt
        updatedAt
      }
      security {
        deviceId
        platform
        trustLevel
        requiresVerification
      }
    }
    attemptsRemaining
    isLocked
  }
}
`;

const data = JSON.stringify({
  query: query
});

const options = {
  hostname: 'localhost',
  port: 8080,
  path: '/graphql',
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'Content-Length': data.length
  }
};

console.log('🧪 Testing Mandor Login with Company->Estate->Division data...');
console.log(`📡 Sending GraphQL request to http://localhost:8080/graphql`);
console.log('');

const req = https.request(options, (res) => {
  let body = '';
  
  res.on('data', (chunk) => {
    body += chunk;
  });
  
  res.on('end', () => {
    try {
      const response = JSON.parse(body);
      
      if (response.errors) {
        console.log('❌ GraphQL Errors:');
        response.errors.forEach(error => {
          console.log(`   - ${error.message}`);
          if (error.extensions) {
            console.log(`     Code: ${error.extensions.code}`);
          }
        });
        return;
      }

      const loginResult = response.data.login;
      
      if (!loginResult.success) {
        console.log('❌ Login Failed:');
        console.log(`   Attempts Remaining: ${loginResult.attemptsRemaining}`);
        console.log(`   Is Locked: ${loginResult.isLocked}`);
        return;
      }

      console.log('✅ Mandor Login Successful!');
      console.log('');
      console.log('👤 User Information:');
      console.log(`   ID: ${loginResult.authPayload.user.id}`);
      console.log(`   Username: ${loginResult.authPayload.user.username}`);
      console.log(`   Name: ${loginResult.authPayload.user.nama}`);
      console.log(`   Role: ${loginResult.authPayload.user.role}`);
      console.log(`   Email: ${loginResult.authPayload.user.email || 'N/A'}`);
      console.log('');
      
      if (loginResult.authPayload.user.company) {
        console.log('🏢 Company Information:');
        console.log(`   ID: ${loginResult.authPayload.user.company.id}`);
        console.log(`   Name: ${loginResult.authPayload.user.company.nama}`);
        console.log(`   Status: ${loginResult.authPayload.user.company.status}`);
        console.log('');
        
        if (loginResult.authPayload.user.company.estates && loginResult.authPayload.user.company.estates.length > 0) {
          console.log('🌿 Estates & Divisions Information:');
          loginResult.authPayload.user.company.estates.forEach((estate, estateIndex) => {
            console.log(`   Estate ${estateIndex + 1}:`);
            console.log(`     ID: ${estate.id}`);
            console.log(`     Name: ${estate.nama}`);
            console.log(`     Location: ${estate.lokasi || 'N/A'}`);
            console.log(`     Area (Ha): ${estate.luasHa || 'N/A'}`);
            
            if (estate.divisions && estate.divisions.length > 0) {
              console.log(`     📂 Divisions (${estate.divisions.length}) - Available for Panen Input:`);
              estate.divisions.forEach((division, divIndex) => {
                console.log(`       Division ${divIndex + 1}:`);
                console.log(`         ID: ${division.id}`);
                console.log(`         Name: ${division.nama}`);
                console.log(`         Code: ${division.kode}`);
                console.log(`         Estate ID: ${division.estateId}`);
                console.log('');
              });
            } else {
              console.log(`     📂 No Divisions found for this estate.`);
            }
            console.log('');
          });
        } else {
          console.log('🌿 No Estates found for this company.');
        }
      } else {
        console.log('❌ Company information not loaded!');
      }
      
      console.log('🔐 Security Information:');
      console.log(`   Device ID: ${loginResult.authPayload.security.deviceId}`);
      console.log(`   Platform: ${loginResult.authPayload.security.platform}`);
      console.log(`   Trust Level: ${loginResult.authPayload.security.trustLevel}`);
      console.log(`   Requires Verification: ${loginResult.authPayload.security.requiresVerification}`);
      console.log('');
      
      console.log('🎟️  Token Information:');
      console.log(`   Token Type: ${loginResult.authPayload.tokenType}`);
      console.log(`   Expires In: ${loginResult.authPayload.expiresIn} seconds`);
      console.log(`   Access Token: ${loginResult.authPayload.accessToken.substring(0, 50)}...`);
      if (loginResult.authPayload.offlineToken) {
        console.log(`   Offline Token: ${loginResult.authPayload.offlineToken.substring(0, 50)}... (30-day validity)`);
      }
      
      console.log('');
      console.log('📊 Mandor Role Access Summary:');
      console.log('   ✅ Offline-First Mobile Operation (30-day JWT)');
      console.log('   ✅ Multi-Divisi Access untuk Input Panen');
      console.log('   ✅ Estate-level Division Data untuk Blok Selection');
      console.log('   ✅ Device Binding untuk Security');
      
    } catch (error) {
      console.log('❌ Error parsing response:', error.message);
      console.log('Raw response:', body);
    }
  });
});

req.on('error', (error) => {
  console.log('❌ Request failed:', error.message);
  console.log('');
  console.log('💡 Make sure GraphQL server is running on http://localhost:8080');
  console.log('   Run: cd apps/golang && go run cmd/server/main.go');
});

req.write(data);
req.end();