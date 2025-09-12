// Test script to verify companies API fix
const axios = require('axios');

const API_BASE_URL = 'http://localhost:3001/api/v1';

async function testLogin() {
  try {
    console.log('🔑 Testing login...');
    
    // Create axios instance with cookie jar
    const client = axios.create({
      baseURL: API_BASE_URL,
      withCredentials: true,
      timeout: 10000,
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
      },
    });

    // Test login with superadmin credentials
    const loginResponse = await client.post('/auth/login', {
      username: 'superadmin',
      password: 'demo123'
    });

    console.log('✅ Login successful!');
    console.log('Response:', {
      status: loginResponse.status,
      statusText: loginResponse.statusText,
      data: loginResponse.data,
      cookies: loginResponse.headers['set-cookie'] || 'No cookies set'
    });

    // Extract cookies for next request
    const cookies = loginResponse.headers['set-cookie'];
    if (cookies) {
      console.log('🍪 Cookies received:', cookies);
    }

    // Test companies endpoint
    console.log('🏢 Testing companies endpoint...');
    const companiesResponse = await client.get('/companies');

    console.log('✅ Companies request successful!');
    console.log('Response structure:', {
      status: companiesResponse.status,
      statusText: companiesResponse.statusText,
      dataType: typeof companiesResponse.data,
      dataKeys: Object.keys(companiesResponse.data || {}),
      data: companiesResponse.data
    });

    // Check if response has the expected structure
    if (companiesResponse.data && companiesResponse.data.data && Array.isArray(companiesResponse.data.data)) {
      console.log('✅ Response structure is correct!');
      console.log(`Found ${companiesResponse.data.data.length} companies:`);
      companiesResponse.data.data.forEach((company, index) => {
        console.log(`  ${index + 1}. ${company.name} (${company.code})`);
      });
      
      if (companiesResponse.data.pagination) {
        console.log('Pagination:', companiesResponse.data.pagination);
      }
    } else {
      console.log('❌ Unexpected response structure');
      console.log('Expected: { data: { data: Company[], pagination: {...} } }');
      console.log('Received:', companiesResponse.data);
    }

  } catch (error) {
    console.error('❌ Test failed:', {
      status: error.response?.status,
      statusText: error.response?.statusText,
      data: error.response?.data,
      message: error.message
    });
  }
}

testLogin();