/**
 * Backend Diagnostics - Check if GraphQL server is properly configured
 */

const BASE_URL = 'http://localhost:8080/graphql';

async function checkHealth() {
    console.log('🏥 Checking server health...\n');

    try {
        const response = await fetch('http://localhost:8080/health');
        const data = await response.json();
        console.log('✅ Server is running:', data);
        return true;
    } catch (error) {
        console.error('❌ Server health check failed:', error.message);
        return false;
    }
}

async function testWebLogin() {
    console.log('\n🔐 Testing WebLogin mutation...\n');

    const query = `
        mutation WebLogin($input: WebLoginInput!) {
            webLogin(input: $input) {
                success
                message
                user {
                    username
                    role
                }
                sessionId
            }
        }
    `;

    try {
        const response = await fetch(BASE_URL, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                query,
                variables: {
                    input: {
                        identifier: "manager",
                        password: "demo123"
                    }
                }
            })
        });

        console.log('Response status:', response.status);
        console.log('Response headers:', Object.fromEntries(response.headers.entries()));

        const data = await response.json();
        console.log('\nResponse data:', JSON.stringify(data, null, 2));

        if (data.errors) {
            console.error('\n❌ GraphQL Errors:', data.errors);
            return false;
        }

        if (data.data?.webLogin?.success) {
            console.log('\n✅ Login successful!');
            console.log('   User:', data.data.webLogin.user.username);
            console.log('   Session:', data.data.webLogin.sessionId);
            return true;
        } else {
            console.error('\n❌ Login failed:', data.data?.webLogin?.message);
            return false;
        }

    } catch (error) {
        console.error('\n❌ Request failed:', error.message);
        return false;
    }
}

async function testCORS() {
    console.log('\n🌐 Testing CORS configuration...\n');

    try {
        const response = await fetch(BASE_URL, {
            method: 'OPTIONS',
            headers: {
                'Origin': 'http://localhost:3000',
                'Access-Control-Request-Method': 'POST',
                'Access-Control-Request-Headers': 'Content-Type',
            }
        });

        console.log('CORS Response status:', response.status);
        console.log('CORS Headers:');
        console.log('  Access-Control-Allow-Origin:', response.headers.get('Access-Control-Allow-Origin'));
        console.log('  Access-Control-Allow-Methods:', response.headers.get('Access-Control-Allow-Methods'));
        console.log('  Access-Control-Allow-Headers:', response.headers.get('Access-Control-Allow-Headers'));
        console.log('  Access-Control-Allow-Credentials:', response.headers.get('Access-Control-Allow-Credentials'));

        if (response.headers.get('Access-Control-Allow-Origin')) {
            console.log('\n✅ CORS is configured');
            return true;
        } else {
            console.log('\n⚠️  CORS may not be properly configured');
            return false;
        }

    } catch (error) {
        console.error('\n❌ CORS test failed:', error.message);
        return false;
    }
}

async function runDiagnostics() {
    console.log('╔════════════════════════════════════════════════════════════╗');
    console.log('║          Backend Diagnostics - GraphQL Server             ║');
    console.log('╚════════════════════════════════════════════════════════════╝\n');

    const healthOk = await checkHealth();
    const loginOk = await testWebLogin();
    const corsOk = await testCORS();

    console.log('\n\n╔════════════════════════════════════════════════════════════╗');
    console.log('║                  DIAGNOSTIC SUMMARY                        ║');
    console.log('╚════════════════════════════════════════════════════════════╝\n');

    console.log(`Health Check:     ${healthOk ? '✅ PASS' : '❌ FAIL'}`);
    console.log(`WebLogin Test:    ${loginOk ? '✅ PASS' : '❌ FAIL'}`);
    console.log(`CORS Test:        ${corsOk ? '✅ PASS' : '❌ FAIL'}`);

    if (healthOk && loginOk && corsOk) {
        console.log('\n✅ Backend is properly configured for browser tests');
        console.log('\nℹ️  If browser tests still fail, check:');
        console.log('   1. Browser console for JavaScript errors');
        console.log('   2. Network tab for failed requests');
        console.log('   3. CORS errors (mixed content, credentials)');
    } else {
        console.log('\n❌ Backend configuration issues detected');
        console.log('\nℹ️  Recommendations:');
        if (!healthOk) console.log('   - Start GraphQL server: cd apps/golang && make dev');
        if (!loginOk) console.log('   - Check GraphQL schema and resolvers');
        if (!corsOk) console.log('   - Check CORS middleware configuration');
    }

    process.exit(healthOk && loginOk && corsOk ? 0 : 1);
}

runDiagnostics().catch(error => {
    console.error('Fatal error:', error);
    process.exit(1);
});
