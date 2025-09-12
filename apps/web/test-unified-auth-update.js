/**
 * Test script for unified authentication endpoint update
 * Tests the login flow with the new /api/v1/auth/login endpoint
 */
const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';

async function testUnifiedAuthEndpoint() {
  console.log('🧪 Testing Unified Authentication Endpoint Update');
  console.log('=' .repeat(50));
  
  try {
    // Test 1: Login with unified endpoint
    console.log('📝 Test 1: Login with /api/v1/auth/login');
    
    const loginResponse = await fetch(`${API_BASE_URL}/api/v1/auth/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-platform': 'WEB'
      },
      credentials: 'include',
      body: JSON.stringify({
        username: 'admin',
        password: 'admin123',
        rememberMe: false,
        platform: 'WEB'
      })
    });
    
    if (loginResponse.ok) {
      const loginData = await loginResponse.json();
      console.log('✅ Login successful:', {
        success: loginData.success,
        userRole: loginData.user?.role,
        hasCSRF: !!loginData.csrfToken, // Should be false now
        expiresAt: loginData.expiresAt
      });
      
      // Test 2: Check if cookies were set
      console.log('\n📝 Test 2: Check cookie setting');
      const setCookieHeaders = loginResponse.headers.get('set-cookie');
      if (setCookieHeaders) {
        console.log('✅ Cookies set by server:', setCookieHeaders);
      } else {
        console.log('⚠️  No Set-Cookie headers found');
      }
      
      // Test 3: Verify pure cookie authentication (no CSRF token in response)
      console.log('\n📝 Test 3: Verify pure cookie authentication');
      if (!loginData.csrfToken) {
        console.log('✅ No CSRF token in response - using pure cookie auth');
      } else {
        console.log('❌ CSRF token still present in response - needs cleanup');
      }
      
      // Test 4: Test logout with unified endpoint
      console.log('\n📝 Test 4: Logout with /api/v1/auth/logout');
      
      const logoutResponse = await fetch(`${API_BASE_URL}/api/v1/auth/logout`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-platform': 'WEB'
        },
        credentials: 'include'
      });
      
      if (logoutResponse.ok) {
        const logoutData = await logoutResponse.json();
        console.log('✅ Logout successful:', {
          success: logoutData.success,
          message: logoutData.message
        });
      } else {
        console.log('❌ Logout failed:', logoutResponse.status, logoutResponse.statusText);
      }
      
    } else {
      const errorData = await loginResponse.json().catch(() => ({}));
      console.log('❌ Login failed:', {
        status: loginResponse.status,
        statusText: loginResponse.statusText,
        error: errorData
      });
    }
    
  } catch (error) {
    console.error('❌ Test failed with error:', {
      message: error.message,
      code: error.code
    });
  }
  
  console.log('\n' + '=' .repeat(50));
  console.log('✅ Unified authentication endpoint test completed');
}

// Run the test
testUnifiedAuthEndpoint().catch(console.error);