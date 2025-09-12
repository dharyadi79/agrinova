const https = require('http');

const postData = JSON.stringify({
  username: "satpam", 
  password: "demo123", 
  deviceId: "test-device-satpam-final-" + Date.now(), 
  deviceFingerprint: "test-fingerprint-satpam-final-" + Date.now()
});

const options = {
  hostname: 'localhost',
  port: 3001,
  path: '/api/v1/auth/login',
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'x-platform': 'ANDROID',
    'x-device-id': 'test-device-satpam-final-' + Date.now()
  }
};

const req = https.request(options, (res) => {
  let data = '';
  
  res.on('data', (chunk) => {
    data += chunk;
  });
  
  res.on('end', () => {
    console.log('Raw response status:', res.statusCode);
    console.log('Raw response length:', data.length);
    console.log('Raw response:', data.substring(0, 500) + (data.length > 500 ? '...' : ''));
    try {
      const response = JSON.parse(data);
      console.log('Success:', response.success);
      console.log('User ID:', response.user?.id);
      console.log('Company ID:', response.user?.companyId);
      console.log('Company Name:', response.user?.companyName);
      console.log('Company Info Name:', response.user?.companyInfo?.name);
      console.log('Company Object Name:', response.user?.company?.name);
      
      // Show the user object structure for debugging
      if (response.user) {
        const userKeys = Object.keys(response.user);
        console.log('\n=== Available User Fields ===');
        console.log(userKeys);
        
        // Check if companyName exists
        if ('companyName' in response.user) {
          console.log('\n✅ companyName field found:', response.user.companyName);
        } else {
          console.log('\n❌ companyName field not found');
        }
      }
    } catch (error) {
      console.error('Parse error:', error);
      console.log('Raw response:', data);
    }
  });
});

req.on('error', (error) => {
  console.error('Request error:', error);
});

req.write(postData);
req.end();