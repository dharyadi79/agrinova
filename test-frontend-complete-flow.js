// Complete test simulating the exact frontend flow for Mandor harvest dashboard
const fetch = require('node-fetch');

const API_URL = 'http://localhost:8080/graphql';

// Cookie store to simulate browser cookies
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

// Step 1: Login as Mandor (simulating webLogin)
async function testLogin() {
    console.log('🔐 Step 1: Testing Mandor Web Login');
    console.log('=====================================');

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

        if (result.data?.webLogin?.success) {
            console.log('✅ Login SUCCESS');
            console.log('   User:', result.data.webLogin.user.nama, `(${result.data.webLogin.user.role})`);
            console.log('   Session:', result.data.webLogin.sessionId);
            console.log('   Message:', result.data.webLogin.message);
            return { success: true, user: result.data.webLogin.user };
        } else {
            console.log('❌ Login FAILED');
            console.log('   Errors:', result.errors);
            return { success: false };
        }
    } catch (error) {
        console.error('❌ Login ERROR:', error.message);
        return { success: false };
    }
}

// Step 2: Test the limited harvest records query (the frontend fix)
async function testHarvestRecordsQuery() {
    console.log('\n📊 Step 2: Testing Limited Harvest Records Query');
    console.log('==============================================');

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

        if (result.data?.harvestRecords) {
            console.log('✅ Harvest Records Query SUCCESS');
            console.log(`   Total Records: ${result.data.harvestRecords.length}`);

            // Count by status
            const statusCounts = result.data.harvestRecords.reduce((counts, record) => {
                counts[record.status] = (counts[record.status] || 0) + 1;
                return counts;
            }, {});

            console.log('   Status Breakdown:');
            Object.entries(statusCounts).forEach(([status, count]) => {
                console.log(`     ${status}: ${count} records`);
            });

            // Show recent records
            const recentRecords = result.data.harvestRecords
                .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
                .slice(0, 3);

            console.log('\n   Recent Harvest Records:');
            recentRecords.forEach((record, index) => {
                const date = new Date(record.createdAt).toLocaleDateString('id-ID');
                const blockCode = record.block?.kodeBlok || 'Unknown';
                console.log(`     ${index + 1}. ${blockCode} - ${record.beratTbs}kg (${record.status}) - ${date}`);
            });

            return { success: true, records: result.data.harvestRecords };
        } else {
            console.log('❌ Harvest Records Query FAILED');
            console.log('   Errors:', result.errors);
            return { success: false };
        }
    } catch (error) {
        console.error('❌ Harvest Records Query ERROR:', error.message);
        return { success: false };
    }
}

// Step 3: Test harvest records by status (PENDING)
async function testPendingRecordsQuery() {
    console.log('\n⏳ Step 3: Testing Pending Records Query');
    console.log('========================================');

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
                        createdAt
                    }
                }`
            })
        });

        const result = await response.json();

        if (result.data?.harvestRecordsByStatus) {
            console.log('✅ Pending Records Query SUCCESS');
            console.log(`   Pending Records: ${result.data.harvestRecordsByStatus.length}`);

            if (result.data.harvestRecordsByStatus.length > 0) {
                console.log('\n   Pending Records:');
                result.data.harvestRecordsByStatus.forEach((record, index) => {
                    const date = new Date(record.createdAt).toLocaleDateString('id-ID');
                    const blockCode = record.block?.kodeBlok || 'Unknown';
                    console.log(`     ${index + 1}. ${blockCode} - ${record.beratTbs}kg - ${date}`);
                });
            }

            return { success: true, pendingRecords: result.data.harvestRecordsByStatus };
        } else {
            console.log('❌ Pending Records Query FAILED');
            console.log('   Errors:', result.errors);
            return { success: false };
        }
    } catch (error) {
        console.error('❌ Pending Records Query ERROR:', error.message);
        return { success: false };
    }
}

// Step 4: Test blocks query (for form inputs)
async function testBlocksQuery() {
    console.log('\n📍 Step 4: Testing Blocks Query');
    console.log('===============================');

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
                    }
                }`
            })
        });

        const result = await response.json();

        if (result.data?.blocks) {
            console.log('✅ Blocks Query SUCCESS');
            console.log(`   Available Blocks: ${result.data.blocks.length}`);

            if (result.data.blocks.length > 0) {
                console.log('\n   Available Blocks:');
                result.data.blocks.forEach((block, index) => {
                    console.log(`     ${index + 1}. ${block.kodeBlok}: ${block.nama} (${block.luasHa} Ha)`);
                });
            }

            return { success: true, blocks: result.data.blocks };
        } else {
            console.log('❌ Blocks Query FAILED');
            console.log('   Errors:', result.errors);
            return { success: false };
        }
    } catch (error) {
        console.error('❌ Blocks Query ERROR:', error.message);
        return { success: false };
    }
}

// Step 5: Test myAssignments query
async function testAssignmentsQuery() {
    console.log('\n👤 Step 5: Testing User Assignments Query');
    console.log('=======================================');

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

        if (result.data?.myAssignments) {
            console.log('✅ Assignments Query SUCCESS');
            console.log(`   Estates: ${result.data.myAssignments.estates?.length || 0}`);
            console.log(`   Divisions: ${result.data.myAssignments.divisions?.length || 0}`);
            console.log(`   Companies: ${result.data.myAssignments.companies?.length || 0}`);

            if (result.data.myAssignments.divisions?.length > 0) {
                console.log('\n   Assigned Divisions:');
                result.data.myAssignments.divisions.forEach((division, index) => {
                    console.log(`     ${index + 1}. ${division.nama} (Estate: ${division.estate?.nama})`);
                });
            }

            return { success: true, assignments: result.data.myAssignments };
        } else {
            console.log('❌ Assignments Query FAILED');
            console.log('   Errors:', result.errors);
            return { success: false };
        }
    } catch (error) {
        console.error('❌ Assignments Query ERROR:', error.message);
        return { success: false };
    }
}

// Main test function
async function runCompleteFrontendTest() {
    console.log('🚀 Complete Frontend Flow Test for Mandor Harvest Dashboard');
    console.log('=============================================================\n');
    console.log('This test simulates the exact flow the frontend uses:');
    console.log('1. Web login with cookies');
    console.log('2. Limited harvest records query (the fix)');
    console.log('3. Status-based queries');
    console.log('4. Blocks query for forms');
    console.log('5. User assignments query\n');

    // Execute all test steps
    const loginResult = await testLogin();
    if (!loginResult.success) {
        console.log('\n❌ COMPLETE TEST FAILED: Login unsuccessful');
        return;
    }

    const harvestResult = await testHarvestRecordsQuery();
    const pendingResult = await testPendingRecordsQuery();
    const blocksResult = await testBlocksQuery();
    const assignmentsResult = await testAssignmentsQuery();

    // Final summary
    console.log('\n🎯 COMPLETE TEST SUMMARY');
    console.log('=======================');
    console.log(`Login: ${loginResult.success ? '✅' : '❌'}`);
    console.log(`Harvest Records: ${harvestResult.success ? '✅' : '❌'} (${harvestResult.records?.length || 0} records)`);
    console.log(`Pending Records: ${pendingResult.success ? '✅' : '❌'} (${pendingResult.pendingRecords?.length || 0} pending)`);
    console.log(`Blocks Query: ${blocksResult.success ? '✅' : '❌'} (${blocksResult.blocks?.length || 0} blocks)`);
    console.log(`Assignments Query: ${assignmentsResult.success ? '✅' : '❌'}`);

    const allSuccess = loginResult.success && harvestResult.success && pendingResult.success && blocksResult.success && assignmentsResult.success;

    if (allSuccess) {
        console.log('\n🎉 ALL TESTS PASSED! The frontend should work perfectly now!');
        console.log('\n📋 What should work on the frontend:');
        console.log('   ✅ Data Panen Terbaru (Latest Harvest Data) section');
        console.log('   ✅ Blok Panen (Harvest Blocks) section');
        console.log('   ✅ Filter by status (PENDING/APPROVED/REJECTED)');
        console.log('   ✅ Search functionality');
        console.log('   ✅ Block selection for new harvest input');
        console.log('\n🔧 Technical fixes applied:');
        console.log('   ✅ Added limited GraphQL queries for Mandor role');
        console.log('   ✅ Avoided nested division/estate permission issues');
        console.log('   ✅ User assignments properly configured');
        console.log('   ✅ Graceful handling of missing nested data');

        console.log('\n⚡ The Mandor user can now access http://localhost:3000/dashboard/harvest');
        console.log('   and should see all harvest data loading properly!');
    } else {
        console.log('\n❌ Some tests failed. The frontend may still have issues.');
    }
}

runCompleteFrontendTest().catch(console.error);