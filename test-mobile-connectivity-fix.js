#!/usr/bin/env node

/**
 * Test the mobile connectivity fix
 * Verify that 10.0.2.2:8080 now works after server binding change
 */

const fetch = require('node-fetch');

async function testMobileConnectivity() {
    console.log('🧪 Testing Mobile Connectivity Fix');
    console.log('==================================\n');

    // Test the mobile emulator endpoint
    const mobileEndpoint = 'http://10.0.2.2:8080/graphql';
    
    console.log(`📱 Testing mobile endpoint: ${mobileEndpoint}`);
    
    try {
        const startTime = Date.now();
        
        // Basic connectivity test
        const response = await fetch(mobileEndpoint, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Accept': 'application/json'
            },
            body: JSON.stringify({
                query: '{ __schema { queryType { name } } }'
            }),
            timeout: 10000
        });

        const endTime = Date.now();
        const duration = endTime - startTime;

        if (response.ok) {
            const data = await response.json();
            console.log(`✅ SUCCESS (${duration}ms) - Mobile endpoint accessible!`);
            console.log(`   Schema response: ${JSON.stringify(data.data)}`);
            
            // Now test mobileLogin mutation
            await testMobileLogin();
            
        } else {
            console.log(`❌ HTTP Error ${response.status}: ${response.statusText}`);
        }
        
    } catch (error) {
        console.log(`❌ CONNECTION FAILED: ${error.message}`);
        
        if (error.message.includes('timeout')) {
            console.log('\n🔧 Server may not be binding to 0.0.0.0:8080');
            console.log('💡 Solution: Restart the Go server with the updated binding configuration');
        }
    }
}

async function testMobileLogin() {
    console.log('\n🔐 Testing mobileLogin from mobile perspective...\n');

    const query = `
        mutation MobileLogin($input: MobileLoginInput!) {
            mobileLogin(input: $input) {
                accessToken
                refreshToken
                offlineToken
                tokenType
                expiresIn
                user {
                    id
                    username
                    nama
                    role
                    companyId
                }
                assignments {
                    companies {
                        id
                        nama
                    }
                    estates {
                        id
                        nama
                    }
                    divisions {
                        id
                        nama
                    }
                }
            }
        }
    `;

    const variables = {
        input: {
            identifier: "satpam",
            password: "demo123",
            platform: "ANDROID"
        }
    };

    try {
        const response = await fetch('http://10.0.2.2:8080/graphql', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Accept': 'application/json'
            },
            body: JSON.stringify({
                query,
                variables
            }),
            timeout: 15000 // Extended timeout for login
        });

        const data = await response.json();

        if (data.errors) {
            console.log(`⚠️  GraphQL Errors: ${JSON.stringify(data.errors, null, 2)}`);
            
            // Check if it's still the device fingerprint issue
            if (data.errors[0]?.message?.includes('device registration failed')) {
                console.log('\n💡 This is expected - the simplified mobileLogin input needs backend update');
                console.log('📋 Next step: Update backend to handle optional device fingerprint');
            }
        } else if (data.data?.mobileLogin) {
            console.log(`✅ MOBILE LOGIN SUCCESS!`);
            console.log(`   User: ${data.data.mobileLogin.user.username} (${data.data.mobileLogin.user.role})`);
            console.log(`   Company: ${data.data.mobileLogin.user.companyId || 'N/A'}`);
            console.log(`   Token Type: ${data.data.mobileLogin.tokenType}`);
            console.log(`   Access Token: ${data.data.mobileLogin.accessToken.substring(0, 50)}...`);
            
            if (data.data.mobileLogin.assignments) {
                const assignments = data.data.mobileLogin.assignments;
                console.log(`   Assignments: ${assignments.companies?.length || 0} companies, ${assignments.estates?.length || 0} estates, ${assignments.divisions?.length || 0} divisions`);
            }
        } else {
            console.log(`❓ Unexpected response: ${JSON.stringify(data, null, 2)}`);
        }

    } catch (error) {
        console.log(`❌ mobileLogin test failed: ${error.message}`);
    }
}

async function main() {
    await testMobileConnectivity();
    
    console.log('\n🎯 Summary:');
    console.log('===========');
    console.log('If mobile endpoint is now accessible:');
    console.log('✅ Server binding fix successful');
    console.log('📱 Flutter app should now connect properly');
    console.log('🔄 May need to restart Flutter app to clear cached connection errors');
    console.log('');
    console.log('If still getting timeout:');
    console.log('🔄 Restart the Go GraphQL server');
    console.log('📊 Check server logs for "0.0.0.0:8080" binding message');
}

main().catch(console.error);