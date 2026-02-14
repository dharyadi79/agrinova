// Node.js 20+ has built-in fetch

const GRAPHQL_URL = 'http://localhost:8080/graphql';

console.log('🚀 Agrinova Notification System Integration Test');
console.log('Testing Phase 1: Backend Notification System');
console.log('=' .repeat(60));

// Test MANDOR-ASISTEN notification workflow
async function testNotificationWorkflow() {
    console.log('🔄 Testing MANDOR-ASISTEN notification workflow...\n');

    // Step 1: Login as MANDOR
    console.log('1️⃣ Logging in as MANDOR...');
    const mandorLogin = await fetch(GRAPHQL_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            query: `mutation { 
                webLogin(input: { 
                    identifier: "mandor", 
                    password: "demo123"
                }) { 
                    success
                    sessionId
                    user { 
                        id
                        username 
                        role 
                        nama
                    }
                    message 
                } 
            }`
        })
    });

    const mandorResult = await mandorLogin.json();
    const mandorCookies = mandorLogin.headers.get('set-cookie');
    console.log('MANDOR login result:', JSON.stringify(mandorResult, null, 2));

    if (mandorResult.errors || !mandorResult.data.webLogin.success) {
        console.error('❌ MANDOR login failed');
        return;
    }

    const mandorSessionId = mandorResult.data.webLogin.sessionId;
    const mandorUser = mandorResult.data.webLogin.user;
    console.log(`✅ MANDOR logged in: ${mandorUser.nama} (${mandorUser.username})`);
    console.log(`   Session ID: ${mandorSessionId}\n`);

    // Step 2: Get blocks for harvest record creation
    console.log('2️⃣ Getting available blocks...');
    const blocksQuery = await fetch(GRAPHQL_URL, {
        method: 'POST',
        headers: { 
            'Content-Type': 'application/json',
            'Cookie': mandorCookies || ''
        },
        body: JSON.stringify({
            query: `query { 
                blocks { 
                    id 
                    nama 
                    kodeBlok
                    division {
                        id
                        nama
                    }
                } 
            }`
        })
    });

    const blocksResult = await blocksQuery.json();
    console.log('Blocks query result:', JSON.stringify(blocksResult, null, 2));

    if (blocksResult.errors || !blocksResult.data?.blocks?.length) {
        console.error('❌ No blocks available or query error');
        if (blocksResult.errors) {
            console.error('GraphQL errors:', blocksResult.errors);
        }
        return;
    }

    const block = blocksResult.data.blocks[0];
    console.log(`✅ Using block: ${block.nama} (${block.kodeBlok})\n`);

    // Step 3: Create harvest record (should trigger notification to ASISTEN)
    console.log('3️⃣ Creating harvest record to trigger ASISTEN notification...');
    const createHarvest = await fetch(GRAPHQL_URL, {
        method: 'POST',
        headers: { 
            'Content-Type': 'application/json',
            'Cookie': mandorCookies || ''
        },
        body: JSON.stringify({
            query: `mutation { 
                createHarvestRecord(input: { 
                    blockId: "${block.id}"
                    tanggal: "${new Date().toISOString().split('T')[0]}"
                    beratTbs: 150.5
                    jumlahJanjang: 25
                    karyawanPanen: ["Karyawan A", "Karyawan B"]
                }) { 
                    id
                    status
                    beratTbs
                    jumlahJanjang
                    tanggal
                    block {
                        nama
                    }
                    mandor {
                        nama
                    }
                } 
            }`
        })
    });

    const harvestResult = await createHarvest.json();
    console.log('Harvest creation result:', JSON.stringify(harvestResult, null, 2));

    if (harvestResult.errors) {
        console.error('❌ Harvest record creation failed');
        return;
    }

    const harvestRecord = harvestResult.data.createHarvestRecord;
    console.log(`✅ Harvest record created: ID ${harvestRecord.id}, Status: ${harvestRecord.status}\n`);

    // Step 4: Login as ASISTEN
    console.log('4️⃣ Logging in as ASISTEN...');
    const asistenLogin = await fetch(GRAPHQL_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            query: `mutation { 
                webLogin(input: { 
                    identifier: "asisten", 
                    password: "demo123"
                }) { 
                    success
                    sessionId
                    user { 
                        id
                        username 
                        role 
                        nama
                    }
                    message 
                } 
            }`
        })
    });

    const asistenResult = await asistenLogin.json();
    const asistenCookies = asistenLogin.headers.get('set-cookie');
    console.log('ASISTEN login result:', JSON.stringify(asistenResult, null, 2));

    if (asistenResult.errors || !asistenResult.data.webLogin.success) {
        console.error('❌ ASISTEN login failed');
        return;
    }

    const asistenSessionId = asistenResult.data.webLogin.sessionId;
    const asistenUser = asistenResult.data.webLogin.user;
    console.log(`✅ ASISTEN logged in: ${asistenUser.nama} (${asistenUser.username})\n`);

    // Step 5: Approve harvest record (should trigger notification to MANDOR)
    console.log('5️⃣ Approving harvest record to trigger MANDOR notification...');
    const approveHarvest = await fetch(GRAPHQL_URL, {
        method: 'POST',
        headers: { 
            'Content-Type': 'application/json',
            'Cookie': asistenCookies || ''
        },
        body: JSON.stringify({
            query: `mutation { 
                approveHarvestRecord(input: { 
                    id: "${harvestRecord.id}"
                }) { 
                    id
                    status
                    approvedBy {
                        nama
                    }
                    approvedAt
                    block {
                        nama
                    }
                    mandor {
                        nama
                    }
                } 
            }`
        })
    });

    const approveResult = await approveHarvest.json();
    console.log('Harvest approval result:', JSON.stringify(approveResult, null, 2));

    if (approveResult.errors) {
        console.error('❌ Harvest record approval failed');
        return;
    }

    const approvedRecord = approveResult.data.approveHarvestRecord;
    console.log(`✅ Harvest record approved: Status ${approvedRecord.status} by ${approvedRecord.approvedBy.nama}\n`);

    console.log('🎉 Notification workflow test completed successfully!');
    console.log('📋 Summary:');
    console.log(`   • MANDOR (${mandorUser.nama}) created harvest record`);
    console.log(`   • ASISTEN (${asistenUser.nama}) approved the record`);
    console.log(`   • Notifications should be triggered at each step`);
    console.log(`   • Check frontend dashboards for real-time toast notifications`);
}

// Run the test
testNotificationWorkflow().catch(console.error);