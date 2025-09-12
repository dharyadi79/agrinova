const axios = require('axios');

async function testLogin() {
  try {
    // Test login first  
    console.log('🔐 Testing login...');
    const loginResponse = await axios.post('http://localhost:3001/api/v1/auth/login', {
      username: 'superadmin',
      password: 'demo123'
    }, {
      withCredentials: true,
      headers: {
        'Content-Type': 'application/json',
        'x-platform': 'WEB'
      }
    });
    
    console.log('✅ Login successful:', loginResponse.status);
    
    // Extract cookies
    const cookies = loginResponse.headers['set-cookie'];
    let cookieHeader = '';
    if (cookies) {
      cookieHeader = cookies.map(cookie => cookie.split(';')[0]).join('; ');
    }
    
    console.log('🍪 Cookies received:', cookieHeader);
    
    // Test companies endpoint
    console.log('📊 Testing companies endpoint...');
    const companiesResponse = await axios.get('http://localhost:3001/api/v1/companies', {
      headers: {
        'Content-Type': 'application/json',
        'x-platform': 'WEB',
        'Cookie': cookieHeader
      }
    });
    
    console.log('✅ Companies response status:', companiesResponse.status);
    console.log('📋 Companies data:', JSON.stringify(companiesResponse.data, null, 2));
    
  } catch (error) {
    console.error('❌ Error:', {
      message: error.message,
      status: error.response?.status,
      data: error.response?.data
    });
  }
}

testLogin();