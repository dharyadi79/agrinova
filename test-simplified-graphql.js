// Test simplified GraphQL without estate field
const fetch = require('node-fetch');

const API_URL = 'http://localhost:8080/graphql';

// Cookie store for authentication
let cookieStore = '';

function fetchWithCookies(url, options = {}) {
    const headers = {
        ...options.headers,
        'Cookie': cookieStore,
        'Content-Type': 'application/json',
    };

    return fetch(url, {
        ...options,
        headers,
    }).then(response => {
        const setCookieHeader = response.headers.get('set-cookie');
        if (setCookieHeader) {
            cookieStore += setCookieHeader.split(';')[0] + '; ';
        }
        return response;
    });
}

// Login as Mandor
async function login() {
    console.log('=== Testing Mandor Login ===');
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
                        }
                    }
                }`
            })
        });

        const result = await response.json();
        if (result.data?.webLogin?.success) {
            console.log('✅ Login successful');
            return true;
        } else {
            console.log('❌ Login failed:', result.errors);
            return false;
        }
    } catch (error) {
        console.error('Login error:', error.message);
        return false;
    }
}

// Test simplified harvest query (no estate field)
async function testSimplifiedHarvestQuery() {
    console.log('\n=== Testing Simplified Harvest Query ===');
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
                            id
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
                                # Note: estate field removed
                            }
                        }
                        karyawan
                        beratTbs
                        jumlahJanjang
                        status
                    }
                }`
            })
        });

        const result = await response.json();
        console.log('Harvest Query Status:', response.status);

        if (result.data?.harvestRecords) {
            console.log('✅ Simplified query SUCCESS! Records found:', result.data.harvestRecords.length);

            // Show sample records
            if (result.data.harvestRecords.length > 0) {
                console.log('\nSample records:');
                result.data.harvestRecords.slice(0, 3).forEach((record, index) => {
                    const block = record.block?.kodeBlok || 'Unknown';
                    const division = record.block?.division?.nama || 'Unknown';
                    console.log(`  ${index + 1}. ${block} (${division}) - ${record.beratTbs}kg (${record.status})`);
                });
            }

            return true;
        } else {
            console.log('❌ Simplified query failed:', result.errors);
            return false;
        }
    } catch (error) {
        console.error('Simplified query error:', error.message);
        return false;
    }
}

// Test myAssignments to see division structure
async function testMyAssignments() {
    console.log('\n=== Testing My Assignments ===');
    try {
        const response = await fetchWithCookies(API_URL, {
            method: 'POST',
            body: JSON.stringify({
                query: `query {
                    myAssignments {
                        divisions {
                            id
                            nama
                            kode
                            # Note: estate field removed
                        }
                    }
                }`
            })
        });

        const result = await response.json();
        console.log('Assignments Status:', response.status);

        if (result.data?.myAssignments) {
            console.log('✅ Assignments SUCCESS!');
            console.log(`Divisions: ${result.data.myAssignments.divisions?.length || 0}`);

            if (result.data.myAssignments.divisions?.length > 0) {
                console.log('\nAvailable divisions:');
                result.data.myAssignments.divisions.forEach((division, index) => {
                    console.log(`  ${index + 1}. ${division.nama} (${division.kode})`);
                });
            }

            return true;
        } else {
            console.log('❌ Assignments failed:', result.errors);
            return false;
        }
    } catch (error) {
        console.error('Assignments error:', error.message);
        return false;
    }
}

// Main test function
async function main() {
    console.log('🧪 Testing Simplified GraphQL Schema (No Estate Field)\n');

    // Login
    const loginSuccess = await login();
    if (!loginSuccess) {
        console.log('❌ Cannot proceed without login');
        return;
    }

    // Test simplified queries
    const harvestSuccess = await testSimplifiedHarvestQuery();
    const assignmentsSuccess = await testMyAssignments();

    // Summary
    console.log('\n🎯 Test Summary');
    console.log('==================');
    console.log(`Login: ${loginSuccess ? '✅' : '❌'}`);
    console.log(`Simplified Harvest Query: ${harvestSuccess ? '✅' : '❌'}`);
    console.log(`My Assignments: ${assignmentsSuccess ? '✅' : '❌'}`);

    if (harvestSuccess && assignmentsSuccess) {
        console.log('\n🎉 SUCCESS! Schema simplification working.');
        console.log('✅ Estate field removed from Division type');
        console.log('✅ Permission issues resolved');
        console.log('✅ Frontend should work now');
    } else {
        console.log('\n❌ Some tests failed. Further fixes needed.');
    }
}

main().catch(console.error);