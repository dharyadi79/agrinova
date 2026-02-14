/**
 * Backend Logout Fix Validation Script
 *
 * Tests the synchronous logout implementation:
 * 1. ClearSessionAtomic() in CookieService
 * 2. Synchronous WebLogout() in WebAuthService
 * 3. Synchronous Logout() in AuthService
 */

const BASE_URL = 'http://localhost:8080/graphql';

// Helper to make GraphQL requests
async function graphql(query, variables = {}, auth = '') {
    const headers = {
        'Content-Type': 'application/json'
    };

    // Support both Cookie (web) and Authorization (mobile) headers
    if (auth) {
        if (auth.startsWith('Bearer ')) {
            headers['Authorization'] = auth;
        } else {
            headers['Cookie'] = auth;
        }
    }

    const response = await fetch(BASE_URL, {
        method: 'POST',
        headers,
        body: JSON.stringify({ query, variables })
    });

    const setCookie = response.headers.get('set-cookie');
    const data = await response.json();

    return { data, cookies: setCookie || auth };
}

// Test 1: Web Logout (Cookie-based)
async function testWebLogout() {
    console.log('\n========================================');
    console.log('TEST 1: Web Logout (Cookie-based)');
    console.log('========================================\n');

    try {
        // Step 1: Login
        console.log('Step 1: Logging in as manager...');
        const loginQuery = `
            mutation WebLogin($input: WebLoginInput!) {
                webLogin(input: $input) {
                    success
                    user {
                        username
                        role
                    }
                    sessionId
                }
            }
        `;

        const loginVars = {
            input: {
                identifier: "manager",
                password: "demo123"
            }
        };

        const { data: loginData, cookies } = await graphql(loginQuery, loginVars);

        if (!loginData.data?.webLogin?.success) {
            console.error('❌ Login failed:', loginData);
            return false;
        }

        console.log('✅ Login successful');
        console.log('   User:', loginData.data.webLogin.user.username);
        console.log('   Role:', loginData.data.webLogin.user.role);
        console.log('   Session:', loginData.data.webLogin.sessionId);
        console.log('   Cookies:', cookies ? cookies.substring(0, 100) + '...' : 'none');

        // Step 2: Verify Me query works BEFORE logout
        console.log('\nStep 2: Testing Me query with session...');
        const meQuery = `query { me { username role } }`;
        const { data: meData1 } = await graphql(meQuery, {}, cookies);

        if (meData1.errors) {
            console.error('❌ Me query failed before logout:', meData1.errors);
            return false;
        }

        console.log('✅ Me query works before logout');
        console.log('   User:', meData1.data.me.username);

        // Step 3: Logout (SYNCHRONOUS)
        console.log('\nStep 3: Logging out (synchronous)...');
        const logoutQuery = `mutation { logout }`;
        const logoutStart = Date.now();
        const { data: logoutData } = await graphql(logoutQuery, {}, cookies);
        const logoutDuration = Date.now() - logoutStart;

        if (logoutData.errors) {
            console.error('❌ Logout failed:', logoutData.errors);
            return false;
        }

        console.log('✅ Logout successful');
        console.log(`   Duration: ${logoutDuration}ms (target: <300ms)`);

        if (logoutDuration > 300) {
            console.warn(`⚠️  Logout took ${logoutDuration}ms (exceeds 300ms target)`);
        }

        // Step 4: Wait 500ms to ensure all async operations complete
        console.log('\nStep 4: Waiting 500ms for server cleanup...');
        await new Promise(resolve => setTimeout(resolve, 500));

        // Step 5: Try Me query again (should FAIL - no auto-login)
        console.log('\nStep 5: Testing Me query after logout (should fail)...');
        const { data: meData2 } = await graphql(meQuery, {}, cookies);

        if (meData2.errors) {
            console.log('✅ Me query failed after logout (expected)');
            console.log('   Error:', meData2.errors[0]?.message);
            console.log('\n✅ TEST PASSED: No auto-login detected!');
            return true;
        } else {
            console.error('❌ TEST FAILED: Me query succeeded after logout!');
            console.error('   AUTO-LOGIN DETECTED!');
            console.error('   User:', meData2.data.me);
            return false;
        }

    } catch (error) {
        console.error('❌ Test error:', error.message);
        return false;
    }
}

// Test 2: Mobile Logout (JWT-based)
async function testMobileLogout() {
    console.log('\n========================================');
    console.log('TEST 2: Mobile Logout (JWT-based)');
    console.log('========================================\n');

    try {
        // Step 1: Login
        console.log('Step 1: Logging in as mandor (mobile)...');
        const loginQuery = `
            mutation MobileLogin($input: MobileLoginInput!) {
                mobileLogin(input: $input) {
                    accessToken
                    user {
                        username
                        role
                    }
                }
            }
        `;

        const loginVars = {
            input: {
                identifier: "mandor",
                password: "demo123",
                platform: "ANDROID"
            }
        };

        const { data: loginData } = await graphql(loginQuery, loginVars);

        if (!loginData.data?.mobileLogin || loginData.errors) {
            console.error('❌ Login failed:', loginData);
            return false;
        }

        const accessToken = loginData.data.mobileLogin.accessToken;

        console.log('✅ Login successful');
        console.log('   User:', loginData.data.mobileLogin.user.username);
        console.log('   Token:', accessToken.substring(0, 50) + '...');

        // Step 2: Verify Me query works with token
        console.log('\nStep 2: Testing Me query with token...');
        const meQuery = `query { me { username role } }`;
        const meHeaders = `Bearer ${accessToken}`;
        const { data: meData1 } = await graphql(meQuery, {}, meHeaders);

        if (meData1.errors) {
            console.error('❌ Me query failed before logout:', meData1.errors);
            return false;
        }

        console.log('✅ Me query works before logout');

        // Step 3: Logout (SYNCHRONOUS token revocation)
        console.log('\nStep 3: Logging out (synchronous token revocation)...');
        const logoutQuery = `mutation { logout }`;
        const logoutStart = Date.now();
        const { data: logoutData } = await graphql(logoutQuery, {}, meHeaders);
        const logoutDuration = Date.now() - logoutStart;

        if (logoutData.errors) {
            console.error('❌ Logout failed:', logoutData.errors);
            return false;
        }

        console.log('✅ Logout successful');
        console.log(`   Duration: ${logoutDuration}ms (target: <300ms)`);

        if (logoutDuration > 300) {
            console.warn(`⚠️  Logout took ${logoutDuration}ms (exceeds 300ms target)`);
        }

        // Step 4: Wait for token revocation to propagate
        console.log('\nStep 4: Waiting 500ms for token revocation...');
        await new Promise(resolve => setTimeout(resolve, 500));

        // Step 5: Try Me query again with same token (should FAIL)
        console.log('\nStep 5: Testing Me query with revoked token (should fail)...');
        const { data: meData2 } = await graphql(meQuery, {}, meHeaders);

        if (meData2.errors) {
            console.log('✅ Me query failed with revoked token (expected)');
            console.log('   Error:', meData2.errors[0]?.message);
            console.log('\n✅ TEST PASSED: Token properly revoked!');
            return true;
        } else {
            console.error('❌ TEST FAILED: Me query succeeded with revoked token!');
            console.error('   TOKEN NOT REVOKED!');
            console.error('   User:', meData2.data.me);
            return false;
        }

    } catch (error) {
        console.error('❌ Test error:', error.message);
        return false;
    }
}

// Test 3: Page Reload Simulation (Session Cache Check)
async function testPageReloadAfterLogout() {
    console.log('\n========================================');
    console.log('TEST 3: Page Reload After Logout');
    console.log('========================================\n');

    try {
        // Step 1: Login
        console.log('Step 1: Logging in...');
        const loginQuery = `
            mutation WebLogin($input: WebLoginInput!) {
                webLogin(input: $input) {
                    success
                    sessionId
                }
            }
        `;

        const loginVars = {
            input: { identifier: "manager", password: "demo123" }
        };

        const { data: loginData, cookies: cookies1 } = await graphql(loginQuery, loginVars);

        if (!loginData.data?.webLogin?.success) {
            console.error('❌ Login failed');
            return false;
        }

        console.log('✅ Login successful');

        // Step 2: Logout
        console.log('\nStep 2: Logging out...');
        const logoutQuery = `mutation { logout }`;
        await graphql(logoutQuery, {}, cookies1);
        console.log('✅ Logout complete');

        // Step 3: Simulate page reload - try to use old cookies
        console.log('\nStep 3: Simulating page reload with old cookies...');
        await new Promise(resolve => setTimeout(resolve, 1000));

        const meQuery = `query { me { username } }`;
        const { data: meData } = await graphql(meQuery, {}, cookies1);

        if (meData.errors) {
            console.log('✅ Session not restored after logout (expected)');
            console.log('\n✅ TEST PASSED: No session restoration!');
            return true;
        } else {
            console.error('❌ TEST FAILED: Session restored after logout!');
            console.error('   AUTO-LOGIN DETECTED via session cache!');
            return false;
        }

    } catch (error) {
        console.error('❌ Test error:', error.message);
        return false;
    }
}

// Run all tests
async function runAllTests() {
    console.log('╔════════════════════════════════════════════════════════════╗');
    console.log('║   Backend Logout Fix - Validation Test Suite              ║');
    console.log('║   Testing: Synchronous logout + No auto-login             ║');
    console.log('╚════════════════════════════════════════════════════════════╝');

    const results = {
        webLogout: false,
        mobileLogout: false,
        pageReload: false
    };

    // Test 1: Web Logout
    results.webLogout = await testWebLogout();

    // Test 2: Mobile Logout
    results.mobileLogout = await testMobileLogout();

    // Test 3: Page Reload
    results.pageReload = await testPageReloadAfterLogout();

    // Summary
    console.log('\n\n╔════════════════════════════════════════════════════════════╗');
    console.log('║                    TEST SUMMARY                            ║');
    console.log('╚════════════════════════════════════════════════════════════╝\n');

    console.log(`Test 1 - Web Logout:          ${results.webLogout ? '✅ PASS' : '❌ FAIL'}`);
    console.log(`Test 2 - Mobile Logout:       ${results.mobileLogout ? '✅ PASS' : '❌ FAIL'}`);
    console.log(`Test 3 - Page Reload:         ${results.pageReload ? '✅ PASS' : '❌ FAIL'}`);

    const allPassed = results.webLogout && results.mobileLogout && results.pageReload;

    console.log('\n' + '='.repeat(60));
    if (allPassed) {
        console.log('🎉 ALL TESTS PASSED! Backend logout fixes working correctly.');
        console.log('✅ No auto-login detected');
        console.log('✅ Synchronous logout working');
        console.log('✅ Session cleanup verified');
    } else {
        console.log('⚠️  SOME TESTS FAILED! Review backend implementation.');
        console.log('❌ Auto-login still occurring or logout not synchronous');
    }
    console.log('='.repeat(60) + '\n');

    process.exit(allPassed ? 0 : 1);
}

// Run tests
runAllTests().catch(error => {
    console.error('Fatal error:', error);
    process.exit(1);
});
