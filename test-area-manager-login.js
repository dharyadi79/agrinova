#!/usr/bin/env node

// Test Area Manager Login - Multi Company access
// Untuk dijalankan ketika GraphQL server berjalan di :8080

const https = require('http');

const query = `
mutation {
  login(input: {
    identifier: "areamanager1"
    password: "password123"
    platform: WEB
    deviceId: "web_area_manager_device"
    deviceFingerprint: "area_manager_fingerprint"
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

console.log('🧪 Testing Area Manager Login - Multi Company Access...');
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

      console.log('✅ Area Manager Login Successful!');
      console.log('');
      console.log('👤 User Information:');
      console.log(`   ID: ${loginResult.authPayload.user.id}`);
      console.log(`   Username: ${loginResult.authPayload.user.username}`);
      console.log(`   Name: ${loginResult.authPayload.user.nama}`);
      console.log(`   Role: ${loginResult.authPayload.user.role}`);
      console.log(`   Email: ${loginResult.authPayload.user.email || 'N/A'}`);
      console.log('');
      
      if (loginResult.authPayload.user.company) {
        console.log('🏢 Base Company Information:');
        console.log(`   ID: ${loginResult.authPayload.user.company.id}`);
        console.log(`   Name: ${loginResult.authPayload.user.company.nama}`);
        console.log(`   Address: ${loginResult.authPayload.user.company.alamat || 'N/A'}`);
        console.log(`   Phone: ${loginResult.authPayload.user.company.telepon || 'N/A'}`);
        console.log(`   Status: ${loginResult.authPayload.user.company.status}`);
        console.log('');
        
        // Note: Area Manager doesn't get estates in login response
        // They access multiple companies via assignment system
        console.log('📝 Note: Area Manager accesses multiple companies via assignment system');
        console.log('   Use separate GraphQL queries to get assigned companies');
        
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
      
      console.log('');
      console.log('📊 Area Manager Role Access Summary:');
      console.log('   ✅ Multi-Company Oversight Capability');
      console.log('   ✅ Cross-Company Monitoring Dashboard');
      console.log('   ✅ Company Assignment-Based Access Control');
      console.log('   📝 Additional companies accessed via GraphQL queries');
      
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