#!/usr/bin/env node

/**
 * Test script to validate mobileLogin mutation
 * This tests the new mobileLogin mutation that the Flutter app should use
 */

const fetch = require('node-fetch');

async function testMobileLogin() {
    console.log('🧪 Testing mobileLogin mutation...\n');

    const query = `
        mutation MobileLogin($input: MobileLoginInput!) {
            mobileLogin(input: $input) {
                accessToken
                refreshToken
                offlineToken
                tokenType
                expiresIn
                expiresAt
                refreshExpiresAt
                offlineExpiresAt
                user {
                    id
                    username
                    nama
                    email
                    role
                    companyId
                    company {
                        id
                        nama
                    }
                }
                assignments {
                    companies {
                        id
                        nama
                    }
                    estates {
                        id
                        nama
                        companyId
                    }
                    divisions {
                        id
                        nama
                        estateId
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
        const response = await fetch('http://localhost:8080/graphql', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Accept': 'application/json'
            },
            body: JSON.stringify({
                query,
                variables
            })
        });

        const data = await response.json();

        if (data.errors) {
            console.error('❌ GraphQL Errors:', JSON.stringify(data.errors, null, 2));
            return;
        }

        if (data.data?.mobileLogin) {
            const loginResult = data.data.mobileLogin;
            console.log('✅ mobileLogin mutation successful!');
            console.log('📊 Response Summary:');
            console.log(`   - User: ${loginResult.user.username} (${loginResult.user.role})`);
            console.log(`   - Company: ${loginResult.user.company?.nama || 'N/A'}`);
            console.log(`   - Token Type: ${loginResult.tokenType}`);
            console.log(`   - Expires In: ${loginResult.expiresIn} seconds`);
            console.log(`   - Access Token: ${loginResult.accessToken.substring(0, 50)}...`);
            console.log(`   - Refresh Token: ${loginResult.refreshToken.substring(0, 50)}...`);
            console.log(`   - Offline Token: ${loginResult.offlineToken?.substring(0, 50) || 'N/A'}...`);
            
            console.log('\n📋 Assignments:');
            if (loginResult.assignments) {
                console.log(`   - Companies: ${loginResult.assignments.companies?.length || 0}`);
                console.log(`   - Estates: ${loginResult.assignments.estates?.length || 0}`);
                console.log(`   - Divisions: ${loginResult.assignments.divisions?.length || 0}`);
            }
            
            console.log('\n✨ Migration Success: Flutter app can now use mobileLogin mutation!');
        } else {
            console.error('❌ No mobileLogin data in response');
            console.log('Response:', JSON.stringify(data, null, 2));
        }

    } catch (error) {
        console.error('❌ Request failed:', error.message);
    }
}

// Test with iOS platform as well
async function testIOSLogin() {
    console.log('\n🍎 Testing mobileLogin with iOS platform...\n');

    const query = `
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

    const variables = {
        input: {
            identifier: "satpam",
            password: "demo123",
            platform: "IOS"
        }
    };

    try {
        const response = await fetch('http://localhost:8080/graphql', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                query,
                variables
            })
        });

        const data = await response.json();

        if (data.errors) {
            console.error('❌ iOS Login Errors:', JSON.stringify(data.errors, null, 2));
            return;
        }

        if (data.data?.mobileLogin) {
            console.log('✅ iOS mobileLogin successful!');
            console.log(`   - User: ${data.data.mobileLogin.user.username} (${data.data.mobileLogin.user.role})`);
        }

    } catch (error) {
        console.error('❌ iOS Login failed:', error.message);
    }
}

async function main() {
    console.log('🔥 Flutter Mobile Login Migration Test');
    console.log('=====================================\n');
    
    await testMobileLogin();
    await testIOSLogin();
    
    console.log('\n🎉 Migration testing complete!');
    console.log('The Flutter app has been updated to use the mobileLogin mutation.');
}

main().catch(console.error);