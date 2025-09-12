#!/usr/bin/env node

// Test Manager Login dengan Company->Estate information
// Untuk dijalankan ketika GraphQL server berjalan di :8080

const https = require('http');

const query = `
mutation {
  login(input: {
    identifier: "manager1"
    password: "password123"
    platform: WEB
    deviceId: "web_test_device"
    deviceFingerprint: "test_fingerprint"
  }) {
    success
    authPayload {
      accessToken
      refreshToken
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

console.log('🧪 Testing Manager Login with Company->Estate data...');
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

      console.log('✅ Login Successful!');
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
        console.log(`   Address: ${loginResult.authPayload.user.company.alamat || 'N/A'}`);
        console.log(`   Phone: ${loginResult.authPayload.user.company.telepon || 'N/A'}`);
        console.log(`   Status: ${loginResult.authPayload.user.company.status}`);
        console.log('');
        
        if (loginResult.authPayload.user.company.estates && loginResult.authPayload.user.company.estates.length > 0) {
          console.log('🌿 Estates Information:');
          loginResult.authPayload.user.company.estates.forEach((estate, index) => {
            console.log(`   Estate ${index + 1}:`);
            console.log(`     ID: ${estate.id}`);
            console.log(`     Name: ${estate.nama}`);
            console.log(`     Location: ${estate.lokasi || 'N/A'}`);
            console.log(`     Area (Ha): ${estate.luasHa || 'N/A'}`);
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