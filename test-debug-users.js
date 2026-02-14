// Test script to debug available users and authentication
const fetch = require('node-fetch');

const API_URL = 'http://localhost:8080/graphql';

// Test different user credentials
async function testMultipleLogins() {
    console.log('=== Testing Multiple User Login Attempts ===');

    const testUsers = [
        { identifier: 'mandor', password: 'demo123' },
        { identifier: 'asisten', password: 'demo123' },
        { identifier: 'manager', password: 'demo123' },
        { identifier: 'areamanager', password: 'demo123' },
        { identifier: 'companyadmin', password: 'demo123' },
        { identifier: 'superadmin', password: 'demo123' },
        { identifier: 'satpam', password: 'demo123' }
    ];

    for (const user of testUsers) {
        console.log(`\n--- Testing user: ${user.identifier} ---`);
        try {
            const response = await fetch(API_URL, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    query: `mutation {
                        webLogin(input: {
                            identifier: "${user.identifier}"
                            password: "${user.password}"
                        }) {
                            success
                            user {
                                username
                                nama
                                role
                                companyId
                            }
                            sessionId
                            message
                        }
                    }`
                })
            });

            const result = await response.json();
            console.log('Status:', response.status);

            if (result.data?.webLogin) {
                console.log('✅ Login Success:', result.data.webLogin.user);
                console.log('Session ID:', result.data.webLogin.sessionId);
                console.log('Message:', result.data.webLogin.message);

                // If login succeeds, test harvest query
                if (result.data.webLogin.success && result.data.webLogin.sessionId) {
                    console.log('Testing harvest access...');
                    await testHarvestWithSession(result.data.webLogin.sessionId);
                }

                return result.data.webLogin; // Return first successful login
            } else {
                console.log('❌ Login Failed:', result.errors);
            }
        } catch (error) {
            console.error('Error testing user:', error.message);
        }
    }

    return null;
}

// Test harvest query with a valid session
async function testHarvestWithSession(sessionId) {
    try {
        const headers = { 'Content-Type': 'application/json' };
        if (sessionId) {
            headers['Cookie'] = `session=${sessionId}`;
        }

        const response = await fetch(API_URL, {
            method: 'POST',
            headers,
            body: JSON.stringify({
                query: `query {
                    harvestRecords {
                        id
                        tanggal
                        status
                        block {
                            kodeBlok
                            nama
                        }
                        beratTbs
                        mandor {
                            username
                            nama
                        }
                    }
                }`
            })
        });

        const result = await response.json();
        console.log('Harvest Query Status:', response.status);

        if (result.data?.harvestRecords) {
            console.log('✅ Harvest Records Found:', result.data.harvestRecords.length);
        } else {
            console.log('❌ Harvest Query Error:', result.errors);
        }

        return result;
    } catch (error) {
        console.error('Harvest query error:', error.message);
        return null;
    }
}

// Run test
async function main() {
    console.log('🔍 Starting User Authentication Debug Tests\n');

    const loginResult = await testMultipleLogins();

    if (loginResult) {
        console.log('\n✅ Authentication Debug Complete - Login Working');
    } else {
        console.log('\n❌ Authentication Debug Complete - No Working Login Found');
    }
}

main().catch(console.error);