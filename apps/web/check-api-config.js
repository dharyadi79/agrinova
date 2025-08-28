// Script untuk check konfigurasi API URL pada runtime
// Jalankan dengan: node check-api-config.js

console.log('🔍 Checking API Configuration...\n');

// Check environment variables
console.log('📋 Environment Variables:');
console.log('NODE_ENV:', process.env.NODE_ENV || 'undefined');
console.log('NEXT_PUBLIC_API_URL:', process.env.NEXT_PUBLIC_API_URL || 'undefined');
console.log('NEXT_PUBLIC_SITE_URL:', process.env.NEXT_PUBLIC_SITE_URL || 'undefined');

// Load from different env files
const fs = require('fs');
const path = require('path');

const envFiles = ['.env.local', '.env.production', '.env'];

envFiles.forEach(envFile => {
  const envPath = path.join(__dirname, envFile);
  if (fs.existsSync(envPath)) {
    console.log(`\n📁 Found ${envFile}:`);
    const content = fs.readFileSync(envPath, 'utf8');
    const apiUrlMatch = content.match(/NEXT_PUBLIC_API_URL=(.+)/);
    if (apiUrlMatch) {
      console.log('API_URL:', apiUrlMatch[1]);
    }
  } else {
    console.log(`\n❌ ${envFile} not found`);
  }
});

// Test API connection
async function testApiConnection() {
  console.log('\n🌐 Testing API Connection...');
  
  const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'https://api.kskgroup.web.id/api/v1';
  const healthUrl = `${apiUrl}/health`;
  
  console.log('Testing URL:', healthUrl);
  
  try {
    const fetch = require('node-fetch');
    const response = await fetch(healthUrl, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        'Origin': 'https://agronomi.kskgroup.web.id'
      }
    });
    
    if (response.ok) {
      const data = await response.json();
      console.log('✅ API Health Check SUCCESS');
      console.log('Response:', data);
    } else {
      console.log('❌ API Health Check FAILED');
      console.log('Status:', response.status);
      console.log('Status Text:', response.statusText);
    }
  } catch (error) {
    console.log('❌ API Connection ERROR');
    console.log('Error:', error.message);
  }
}

// Run only if node-fetch is available
try {
  require('node-fetch');
  testApiConnection();
} catch (e) {
  console.log('\n⚠️  node-fetch not available, skipping connection test');
  console.log('Install with: npm install node-fetch');
}