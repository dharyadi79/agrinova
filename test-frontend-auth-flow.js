// Test script to simulate the frontend auth flow and GraphQL queries
const fetch = require('node-fetch');

const API_URL = 'http://localhost:8080/graphql';
const WEB_URL = 'http://localhost:3000';

// Cookie store to simulate browser cookies
let cookieStore = '';

// Enhanced fetch to handle cookies
function fetchWithCookies(url, options = {}) {
    const headers = {
        ...options.headers,
        'Cookie': cookieStore,
        'Content-Type': 'application/json',
    };

    console.log(`🔍 Making request to: ${url}`);
    console.log(`🍪 Sending cookies: ${cookieStore ? cookieStore.substring(0, 50) + '...' : 'none'}`);

    return fetch(url, {
        ...options,
        headers,
    }).then(response => {
        // Extract cookies from response
        const setCookieHeader = response.headers.get('set-cookie');
        if (setCookieHeader) {
            console.log(`🍪 Received cookies: ${setCookieHeader.substring(0, 100)}...`);
            // Simple cookie handling - just append the new cookies
            cookieStore += setCookieHeader.split(';')[0] + '; ';
        }

        return response;
    });
}

// Test 1: Login as Mandor
async function testLogin() {
    console.log('\n=== Step 1: Testing Mandor Login ===');
    try {
        const response = await fetchWithCookies(API_URL, {
            method: 'POST',
            body: JSON.stringify({
                query: `mutation {
                    webLogin(input: {
                        identifier: "mandor"
                        password: "demo123"
                    }) {
                        success
                        user {
                            id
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
        console.log('Login Response Status:', response.status);

        if (result.data?.webLogin?.success) {
            console.log('✅ Login Success!');
            console.log('User:', result.data.webLogin.user);
            console.log('Session ID:', result.data.webLogin.sessionId);
            console.log('Message:', result.data.webLogin.message);
            return true;
        } else {
            console.log('❌ Login Failed:', result.errors);
            return false;
        }
    } catch (error) {
        console.error('Login Error:', error.message);
        return false;
    }
}

// Test 2: Test harvest records query with cookies
async function testHarvestRecords() {
    console.log('\n=== Step 2: Testing Harvest Records Query ===');
    try {
        const response = await fetchWithCookies(API_URL, {
            method: 'POST',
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
            console.log('✅ Harvest Records Found:', result.data.harvestRecords.length);

            // Show a sample record
            if (result.data.harvestRecords.length > 0) {
                const sample = result.data.harvestRecords[0];
                console.log('Sample Record:', {
                    id: sample.id,
                    tanggal: sample.tanggal,
                    block: `${sample.block?.kodeBlok} - ${sample.block?.nama}`,
                    beratTbs: sample.beratTbs,
                    status: sample.status,
                    mandor: sample.mandor?.nama
                });
            }

            return true;
        } else {
            console.log('❌ No Harvest Data or Error:', result.errors);
            return false;
        }
    } catch (error) {
        console.error('Harvest Query Error:', error.message);
        return false;
    }
}

// Test 3: Test harvest records by status
async function testHarvestByStatus() {
    console.log('\n=== Step 3: Testing Harvest Records by Status ===');
    try {
        const response = await fetchWithCookies(API_URL, {
            method: 'POST',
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
            console.log('✅ Pending Records Found:', result.data.harvestRecordsByStatus.length);
            return true;
        } else {
            console.log('❌ No Status Data or Error:', result.errors);
            return false;
        }
    } catch (error) {
        console.error('Status Query Error:', error.message);
        return false;
    }
}

// Test 4: Test blocks query
async function testBlocksQuery() {
    console.log('\n=== Step 4: Testing Blocks Query ===');
    try {
        const response = await fetchWithCookies(API_URL, {
            method: 'POST',
            body: JSON.stringify({
                query: `query {
                    blocks {
                        id
                        kodeBlok
                        nama
                        luasHa
                        jenisTanaman
                        tahunTanam
                        division {
                            id
                            nama
                            estate {
                                id
                                nama
                            }
                        }
                    }
                }`
            })
        });

        const result = await response.json();
        console.log('Blocks Query Status:', response.status);

        if (result.data?.blocks) {
            console.log('✅ Blocks Found:', result.data.blocks.length);

            // Show sample blocks
            if (result.data.blocks.length > 0) {
                console.log('Sample Blocks:');
                result.data.blocks.slice(0, 3).forEach(block => {
                    console.log(`  - ${block.kodeBlok}: ${block.nama} (${block.luasHa} Ha)`);
                });
            }

            return true;
        } else {
            console.log('❌ No Blocks Data or Error:', result.errors);
            return false;
        }
    } catch (error) {
        console.error('Blocks Query Error:', error.message);
        return false;
    }
}

// Main test runner
async function runFrontendTest() {
    console.log('🚀 Starting Frontend Auth Flow Test\n');
    console.log('This test simulates the exact flow the frontend uses:');
    console.log('1. Login with webLogin mutation');
    console.log('2. Store session cookies');
    console.log('3. Make GraphQL queries with cookies\n');

    // Step 1: Login
    const loginSuccess = await testLogin();
    if (!loginSuccess) {
        console.log('\n❌ Frontend Test Failed: Login unsuccessful');
        return;
    }

    // Step 2: Test harvest queries
    const harvestSuccess = await testHarvestRecords();
    const statusSuccess = await testHarvestByStatus();
    const blocksSuccess = await testBlocksQuery();

    // Summary
    console.log('\n=== Frontend Test Summary ===');
    console.log(`Login: ${loginSuccess ? '✅' : '❌'}`);
    console.log(`Harvest Records: ${harvestSuccess ? '✅' : '❌'}`);
    console.log(`Status Query: ${statusSuccess ? '✅' : '❌'}`);
    console.log(`Blocks Query: ${blocksSuccess ? '✅' : '❌'}`);

    if (loginSuccess && harvestSuccess && statusSuccess && blocksSuccess) {
        console.log('\n🎉 All frontend tests passed! The issue is likely in the frontend components.');
        console.log('\nPossible frontend issues:');
        console.log('1. Apollo Client not properly configured to send cookies');
        console.log('2. React component state issues');
        console.log('3. Authentication provider not properly detecting logged-in state');
        console.log('4. GraphQL query caching issues');
    } else {
        console.log('\n❌ Some tests failed. The backend API or authentication might have issues.');
    }
}

runFrontendTest().catch(console.error);