/**
 * Check available users in database for testing
 */

const API_BASE_URL = 'http://localhost:3001';

async function checkHealth() {
  try {
    const response = await fetch(`${API_BASE_URL}/health`);
    const data = await response.json();
    console.log('🏥 Health Check:', data);
    return response.ok;
  } catch (error) {
    console.error('❌ Health check failed:', error.message);
    return false;
  }
}

async function checkUsers() {
  const isHealthy = await checkHealth();
  
  if (!isHealthy) {
    console.error('❌ API server is not running or unhealthy');
    console.log('💡 Please ensure the API server is running on port 3001');
    return;
  }
  
  console.log('✅ API server is running');
  console.log('\n📝 Common test credentials to try:');
  console.log('   - superadmin / superadmin123');
  console.log('   - admin / admin123');
  console.log('   - mandor1 / password123');
  console.log('   - asisten1 / password123');
  console.log('   - manager1 / password123');
  console.log('   - satpam1 / password123');
  
  // Try to access a protected endpoint to see the auth response
  console.log('\n🔍 Testing protected endpoint response:');
  try {
    const response = await fetch(`${API_BASE_URL}/api/v1/auth/web/me`);
    const data = await response.json().catch(() => null);
    
    console.log(`   Status: ${response.status}`);
    console.log(`   Response:`, data);
    
    if (response.status === 401) {
      console.log('✅ Authentication guard is working (401 as expected)');
    }
  } catch (error) {
    console.error('❌ Error testing protected endpoint:', error.message);
  }
}

checkUsers();