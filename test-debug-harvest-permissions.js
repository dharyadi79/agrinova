// Debug script to check which harvest records are accessible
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

// Check Mandor's current assignments
async function checkAssignments() {
    console.log('\n=== Checking Mandor Assignments ===');
    try {
        const response = await fetchWithCookies(API_URL, {
            method: 'POST',
            body: JSON.stringify({
                query: `query {
                    myAssignments {
                        estates {
                            id
                            nama
                        }
                        divisions {
                            id
                            nama
                            estate {
                                id
                                nama
                            }
                        }
                        companies {
                            id
                            nama
                        }
                    }
                }`
            })
        });

        const result = await response.json();
        console.log('Assignments Status:', response.status);

        if (result.data?.myAssignments) {
            console.log('✅ Mandor Assignments:');
            console.log('  Estates:', result.data.myAssignments.estates?.length || 0);
            result.data.myAssignments.estates?.forEach(e => {
                console.log(`    - ${e.id}: ${e.nama}`);
            });
            console.log('  Divisions:', result.data.myAssignments.divisions?.length || 0);
            result.data.myAssignments.divisions?.forEach(d => {
                console.log(`    - ${d.id}: ${d.nama} (Estate: ${d.estate?.nama})`);
            });
            return result.data.myAssignments;
        } else {
            console.log('❌ Failed to get assignments:', result.errors);
            return null;
        }
    } catch (error) {
        console.error('Assignments query error:', error.message);
        return null;
    }
}

// Test harvest records with simpler query (no nested relations)
async function testSimpleHarvestQuery() {
    console.log('\n=== Testing Simple Harvest Query ===');
    try {
        const response = await fetchWithCookies(API_URL, {
            method: 'POST',
            body: JSON.stringify({
                query: `query {
                    harvestRecords {
                        id
                        tanggal
                        status
                        beratTbs
                        mandorId
                        blockId
                        createdAt
                        updatedAt
                    }
                }`
            })
        });

        const result = await response.json();
        console.log('Simple Harvest Query Status:', response.status);

        if (result.data?.harvestRecords) {
            console.log('✅ Simple harvest records found:', result.data.harvestRecords.length);

            // Show sample records
            if (result.data.harvestRecords.length > 0) {
                console.log('Sample records:');
                result.data.harvestRecords.slice(0, 5).forEach(record => {
                    console.log(`  - ${record.id}: ${record.tanggal}, ${record.beratTbs}kg, Status: ${record.status}`);
                });
            }

            return result.data.harvestRecords;
        } else {
            console.log('❌ Simple harvest query failed:', result.errors);
            return null;
        }
    } catch (error) {
        console.error('Simple harvest query error:', error.message);
        return null;
    }
}

// Test harvest records with limited nested relations
async function testLimitedHarvestQuery() {
    console.log('\n=== Testing Limited Harvest Query ===');
    try {
        const response = await fetchWithCookies(API_URL, {
            method: 'POST',
            body: JSON.stringify({
                query: `query {
                    harvestRecords {
                        id
                        tanggal
                        status
                        beratTbs
                        mandorId
                        blockId
                        block {
                            id
                            kodeBlok
                            nama
                        }
                        mandor {
                            id
                            username
                            nama
                        }
                    }
                }`
            })
        });

        const result = await response.json();
        console.log('Limited Harvest Query Status:', response.status);

        if (result.data?.harvestRecords) {
            console.log('✅ Limited harvest records found:', result.data.harvestRecords.length);

            // Show sample records
            if (result.data.harvestRecords.length > 0) {
                console.log('Sample records with blocks:');
                result.data.harvestRecords.slice(0, 3).forEach(record => {
                    console.log(`  - ${record.id}: ${record.block?.kodeBlok} - ${record.beratTbs}kg (${record.status})`);
                });
            }

            return result.data.harvestRecords;
        } else {
            console.log('❌ Limited harvest query failed:', result.errors);
            return null;
        }
    } catch (error) {
        console.error('Limited harvest query error:', error.message);
        return null;
    }
}

// Test problematic query (with division/estate nested)
async function testProblematicQuery() {
    console.log('\n=== Testing Problematic Query (with divisions) ===');
    try {
        const response = await fetchWithCookies(API_URL, {
            method: 'POST',
            body: JSON.stringify({
                query: `query {
                    harvestRecords {
                        id
                        tanggal
                        status
                        beratTbs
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
                    }
                }`
            })
        });

        const result = await response.json();
        console.log('Problematic Query Status:', response.status);

        if (result.data?.harvestRecords) {
            console.log('✅ Problematic query worked! Records found:', result.data.harvestRecords.length);
        } else {
            console.log('❌ Problematic query failed as expected:');
            result.errors?.forEach((error, index) => {
                console.log(`  ${index + 1}. ${error.message} (path: ${error.path?.join('.')})`);
            });
        }
    } catch (error) {
        console.error('Problematic query error:', error.message);
    }
}

// Main test function
async function main() {
    console.log('🔍 Debugging Harvest Permission Issues\n');

    // Login
    const loginSuccess = await login();
    if (!loginSuccess) {
        console.log('❌ Cannot proceed without login');
        return;
    }

    // Check assignments
    const assignments = await checkAssignments();

    // Test different query approaches
    const simpleRecords = await testSimpleHarvestQuery();
    const limitedRecords = await testLimitedHarvestQuery();
    await testProblematicQuery();

    // Summary
    console.log('\n=== Debug Summary ===');
    console.log(`Login: ${loginSuccess ? '✅' : '❌'}`);
    console.log(`Assignments: ${assignments ? '✅' : '❌'}`);
    console.log(`Simple Query: ${simpleRecords ? '✅' : '❌'} (${simpleRecords?.length || 0} records)`);
    console.log(`Limited Query: ${limitedRecords ? '✅' : '❌'} (${limitedRecords?.length || 0} records)`);
    console.log('Problematic Query: Expected to fail due to permission issues');

    if (simpleRecords && limitedRecords) {
        console.log('\n🎯 Solution: The frontend should use limited queries without nested division/estate relations');
        console.log('   The Mandor user can access harvest data but cannot access division/estate details');
        console.log('   due to permission restrictions in the GraphQL resolvers.');
    }
}

main().catch(console.error);