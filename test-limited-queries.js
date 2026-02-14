// Test the new limited GraphQL queries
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
    console.log('=== Logging in as Mandor ===');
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

// Test the limited query (equivalent to frontend fix)
async function testLimitedQuery() {
    console.log('\n=== Testing Limited Query (Frontend Fix) ===');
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
                        }
                        karyawan
                        beratTbs
                        jumlahJanjang
                        status
                        approvedBy
                        approvedAt
                        rejectedReason
                        createdAt
                        updatedAt
                    }
                }`
            })
        });

        const result = await response.json();
        console.log('Limited Query Status:', response.status);

        if (result.data?.harvestRecords) {
            console.log('✅ Limited query SUCCESS! Records found:', result.data.harvestRecords.length);

            // Show sample records
            if (result.data.harvestRecords.length > 0) {
                console.log('\nSample harvest records:');
                result.data.harvestRecords.slice(0, 5).forEach((record, index) => {
                    console.log(`  ${index + 1}. ${record.block?.kodeBlok || 'Unknown'} - ${record.beratTbs}kg (${record.status})`);
                    console.log(`     Mandor: ${record.mandor?.nama}`);
                    console.log(`     Date: ${record.tanggal?.substring(0, 10)}`);
                });
            }

            return true;
        } else {
            console.log('❌ Limited query failed:', result.errors);
            return false;
        }
    } catch (error) {
        console.error('Limited query error:', error.message);
        return false;
    }
}

// Test limited query by status
async function testLimitedStatusQuery() {
    console.log('\n=== Testing Limited Status Query ===');
    try {
        const response = await fetchWithCookies(API_URL, {
            method: 'POST',
            body: JSON.stringify({
                query: `query {
                    harvestRecordsByStatus(status: PENDING) {
                        id
                        tanggal
                        status
                        beratTbs
                        block {
                            kodeBlok
                            nama
                        }
                        mandor {
                            username
                            nama
                        }
                    }
                }`
            })
        });

        const result = await response.json();
        console.log('Limited Status Query Status:', response.status);

        if (result.data?.harvestRecordsByStatus) {
            console.log('✅ Limited status query SUCCESS! Pending records:', result.data.harvestRecordsByStatus.length);

            // Show sample pending records
            if (result.data.harvestRecordsByStatus.length > 0) {
                console.log('\nSample pending records:');
                result.data.harvestRecordsByStatus.slice(0, 3).forEach((record, index) => {
                    console.log(`  ${index + 1}. ${record.block?.kodeBlok} - ${record.beratTbs}kg (${record.status})`);
                });
            }

            return true;
        } else {
            console.log('❌ Limited status query failed:', result.errors);
            return false;
        }
    } catch (error) {
        console.error('Limited status query error:', error.message);
        return false;
    }
}

// Main test function
async function main() {
    console.log('🧪 Testing Frontend GraphQL Query Fixes\n');

    // Login
    const loginSuccess = await login();
    if (!loginSuccess) {
        console.log('❌ Cannot proceed without login');
        return;
    }

    // Test the fixed queries
    const limitedQuerySuccess = await testLimitedQuery();
    const limitedStatusSuccess = await testLimitedStatusQuery();

    // Summary
    console.log('\n=== Test Summary ===');
    console.log(`Login: ${loginSuccess ? '✅' : '❌'}`);
    console.log(`Limited Query: ${limitedQuerySuccess ? '✅' : '❌'}`);
    console.log(`Limited Status Query: ${limitedStatusSuccess ? '✅' : '❌'}`);

    if (limitedQuerySuccess && limitedStatusSuccess) {
        console.log('\n🎉 Frontend fix should work! The limited queries avoid permission issues.');
        console.log('   The frontend should now display harvest data properly for Mandor users.');
    } else {
        console.log('\n❌ The frontend fix may not resolve all issues.');
    }
}

main().catch(console.error);