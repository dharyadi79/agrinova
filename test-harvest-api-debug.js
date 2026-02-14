// Test script to debug harvest API issues
const fetch = require('node-fetch');

const API_URL = 'http://localhost:8080/graphql';

// Test 1: Check API health and schema
async function testAPIHealth() {
    console.log('=== Testing API Health ===');
    try {
        const response = await fetch(API_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                query: `{
                    __schema {
                        types {
                            name
                        }
                    }
                }`
            })
        });

        const result = await response.json();
        console.log('API Status:', response.status);
        console.log('Schema accessible:', !!result.data.__schema);
        return response.status === 200;
    } catch (error) {
        console.error('API Health Error:', error.message);
        return false;
    }
}

// Test 2: Test login as Mandor user
async function testMandorLogin() {
    console.log('\n=== Testing Mandor Login ===');
    try {
        const response = await fetch(API_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                query: `mutation {
                    webLogin(input: {
                        identifier: "mandor1"
                        password: "password123"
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
        console.log('Login Status:', response.status);
        if (result.data?.webLogin) {
            console.log('Login Success:', result.data.webLogin.user);
            console.log('Session ID:', result.data.webLogin.sessionId);
            return result.data.webLogin.sessionId; // Web login uses session cookies, not JWT tokens
        } else {
            console.log('Login Failed:', result.errors);
            return null;
        }
    } catch (error) {
        console.error('Login Error:', error.message);
        return null;
    }
}

// Test 3: Test harvest records query with Mandor session
async function testHarvestQuery(sessionId) {
    console.log('\n=== Testing Harvest Records Query ===');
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
                        mandorId
                        mandor {
                            username
                            nama
                        }
                        blockId
                        block {
                            id
                            kodeBlok
                            nama
                            division {
                                id
                                nama
                                estate {
                                    id
                                    nama
                                }
                            }
                        }
                        karyawan
                        beratTbs
                        jumlahJanjang
                        status
                        createdAt
                        updatedAt
                    }
                }`
            })
        });

        const result = await response.json();
        console.log('Harvest Query Status:', response.status);

        if (result.data?.harvestRecords) {
            console.log('Harvest Records Found:', result.data.harvestRecords.length);
            if (result.data.harvestRecords.length > 0) {
                console.log('Sample Record:', JSON.stringify(result.data.harvestRecords[0], null, 2));
            }
        } else {
            console.log('No Harvest Data or Error:', result.errors);
        }

        return result;
    } catch (error) {
        console.error('Harvest Query Error:', error.message);
        return null;
    }
}

// Test 4: Test harvest records by status
async function testHarvestByStatus(sessionId) {
    console.log('\n=== Testing Harvest Records by Status ===');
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
                    harvestRecordsByStatus(status: PENDING) {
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
        console.log('Status Query Status:', response.status);

        if (result.data?.harvestRecordsByStatus) {
            console.log('Pending Records:', result.data.harvestRecordsByStatus.length);
            if (result.data.harvestRecordsByStatus.length > 0) {
                console.log('Sample Pending Record:', JSON.stringify(result.data.harvestRecordsByStatus[0], null, 2));
            }
        } else {
            console.log('No Status Data or Error:', result.errors);
        }

        return result;
    } catch (error) {
        console.error('Status Query Error:', error.message);
        return null;
    }
}

// Run all tests
async function runAllTests() {
    console.log('🔍 Starting Harvest API Debug Tests\n');

    const apiHealthy = await testAPIHealth();
    if (!apiHealthy) {
        console.log('❌ API is not healthy. Stopping tests.');
        return;
    }

    const sessionId = await testMandorLogin();
    if (!sessionId) {
        console.log('❌ Mandor login failed. Testing without authentication...');
    }

    await testHarvestQuery(sessionId);
    await testHarvestByStatus(sessionId);

    console.log('\n🏁 Test completed');
}

runAllTests().catch(console.error);