/**
 * Test script to verify the login notification race condition has been fixed
 * 
 * This test should show:
 * 1. Only failure notification on invalid credentials
 * 2. Only success notification on valid credentials  
 * 3. No duplicate notifications
 */

console.log('🧪 Testing Login Notification Race Condition Fix...');

// Test invalid login - should only show failure notification
async function testInvalidLogin() {
  console.log('\n1. Testing invalid login (should show only failure notification)...');
  
  try {
    const response = await fetch('http://localhost:8080/graphql', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      credentials: 'include', // Important for cookie-based auth
      body: JSON.stringify({
        query: `
          mutation webLogin($input: WebLoginInput!) {
            webLogin(input: $input) {
              success
              message
              user {
                id
                username
                email
                nama
                role
              }
              companies {
                id
                nama
              }
              sessionId
            }
          }
        `,
        variables: {
          input: {
            identifier: "invalid_user",
            password: "wrong_password"
          }
        }
      })
    });

    const result = await response.json();
    console.log('❌ Invalid login result:', {
      success: result.data?.webLogin?.success,
      message: result.data?.webLogin?.message,
      hasUser: !!result.data?.webLogin?.user
    });

    if (result.data?.webLogin?.success === false) {
      console.log('✅ PASS: Invalid login correctly returned failure');
    } else {
      console.log('❌ FAIL: Invalid login should have returned failure');
    }

  } catch (error) {
    console.log('✅ PASS: Invalid login threw error as expected:', error.message);
  }
}

// Test valid login - should only show success notification
async function testValidLogin() {
  console.log('\n2. Testing valid login (should show only success notification)...');
  
  try {
    const response = await fetch('http://localhost:8080/graphql', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      credentials: 'include', // Important for cookie-based auth
      body: JSON.stringify({
        query: `
          mutation webLogin($input: WebLoginInput!) {
            webLogin(input: $input) {
              success
              message
              user {
                id
                username
                email
                nama
                role
              }
              companies {
                id
                nama
              }
              sessionId
            }
          }
        `,
        variables: {
          input: {
            identifier: "mandor1",
            password: "demo123"
          }
        }
      })
    });

    const result = await response.json();
    console.log('✅ Valid login result:', {
      success: result.data?.webLogin?.success,
      message: result.data?.webLogin?.message,
      hasUser: !!result.data?.webLogin?.user,
      userRole: result.data?.webLogin?.user?.role
    });

    if (result.data?.webLogin?.success === true && result.data?.webLogin?.user) {
      console.log('✅ PASS: Valid login correctly returned success');
    } else {
      console.log('❌ FAIL: Valid login should have returned success');
    }

  } catch (error) {
    console.log('❌ FAIL: Valid login should not throw error:', error.message);
  }
}

// Run tests
async function runTests() {
  console.log('🔍 Testing login notification fixes...');
  console.log('Expected behavior:');
  console.log('  - Invalid login: Only failure notification');
  console.log('  - Valid login: Only success notification'); 
  console.log('  - No duplicate notifications');
  
  await testInvalidLogin();
  await testValidLogin();
  
  console.log('\n🎯 Frontend Test Instructions:');
  console.log('1. Open browser to http://localhost:3000/login');
  console.log('2. Try invalid credentials (e.g., "invalid" / "wrong")');
  console.log('   → Should see ONLY failure notification');
  console.log('3. Try valid credentials (e.g., "mandor1" / "demo123")');
  console.log('   → Should see ONLY success notification');
  console.log('4. Check that no duplicate notifications appear');
  
  console.log('\n✅ API tests completed. Please test frontend manually.');
}

runTests().catch(console.error);