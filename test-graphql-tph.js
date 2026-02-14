// Test GraphQL TPH data fetching
const fetch = require('node-fetch');

async function testGraphQLTPH() {
    try {
        // First, login to get authentication
        console.log('🔐 Logging in as mandor1...');
        const loginResponse = await fetch('http://localhost:8080/graphql', {
            method: 'POST',
            headers: { 
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                query: `
                    mutation {
                        webLogin(input: {
                            identifier: "mandor1"
                            password: "password123"
                        }) {
                            success
                            user {
                                id
                                username
                                nama
                                role
                            }
                        }
                    }
                `
            })
        });

        const loginResult = await loginResponse.json();
        console.log('✅ Login response:', JSON.stringify(loginResult, null, 2));
        
        // Extract cookies for subsequent requests
        const cookies = loginResponse.headers.get('set-cookie');
        console.log('🍪 Cookies:', cookies);

        if (!loginResult.data?.webLogin?.success) {
            console.error('❌ Login failed');
            return;
        }

        // Now test the GET_MY_ASSIGNMENTS query
        console.log('\n📊 Testing GET_MY_ASSIGNMENTS query...');
        const assignmentsResponse = await fetch('http://localhost:8080/graphql', {
            method: 'POST',
            headers: { 
                'Content-Type': 'application/json',
                'Cookie': cookies || ''
            },
            body: JSON.stringify({
                query: `
                    query GetMyAssignments {
                        myAssignments {
                            divisions {
                                id
                                nama
                                kode
                                estate {
                                    id
                                    nama
                                }
                                blocks {
                                    id
                                    kodeBlok
                                    nama
                                    luasHa
                                    jenisTanaman
                                    tahunTanam
                                    tphLocations {
                                        id
                                        nama
                                        kode
                                        lokasi
                                        koordinat
                                        kapasitasTon
                                        status
                                        keterangan
                                    }
                                }
                            }
                        }
                    }
                `
            })
        });

        const assignmentsResult = await assignmentsResponse.json();
        
        if (assignmentsResult.errors) {
            console.error('❌ GraphQL Errors:', JSON.stringify(assignmentsResult.errors, null, 2));
        }
        
        if (assignmentsResult.data?.myAssignments?.divisions) {
            const divisions = assignmentsResult.data.myAssignments.divisions;
            console.log(`✅ Found ${divisions.length} divisions`);
            
            divisions.forEach((division, divIndex) => {
                console.log(`\n📁 Division ${divIndex + 1}: ${division.nama} (${division.kode})`);
                console.log(`   Estate: ${division.estate?.nama || 'No estate'}`);
                console.log(`   Blocks: ${division.blocks?.length || 0}`);
                
                if (division.blocks && division.blocks.length > 0) {
                    division.blocks.forEach((block, blockIndex) => {
                        console.log(`\n   📦 Block ${blockIndex + 1}: ${block.kodeBlok} - ${block.nama}`);
                        console.log(`       TPH Locations: ${block.tphLocations?.length || 0}`);
                        
                        if (block.tphLocations && block.tphLocations.length > 0) {
                            block.tphLocations.forEach((tph, tphIndex) => {
                                console.log(`       🏪 TPH ${tphIndex + 1}: ${tph.kode} - ${tph.nama} (${tph.status})`);
                                console.log(`           Location: ${tph.lokasi || 'N/A'}`);
                                console.log(`           Capacity: ${tph.kapasitasTon || 'N/A'} ton`);
                                console.log(`           Coordinates: ${tph.koordinat || 'N/A'}`);
                            });
                        } else {
                            console.log('       ❌ NO TPH LOCATIONS FOUND');
                        }
                    });
                } else {
                    console.log('   ❌ NO BLOCKS FOUND');
                }
            });
        } else {
            console.log('❌ No assignment data found');
            console.log('Full response:', JSON.stringify(assignmentsResult, null, 2));
        }

        // Test a direct blocks query for comparison
        console.log('\n🔍 Testing direct blocks query...');
        const blocksResponse = await fetch('http://localhost:8080/graphql', {
            method: 'POST',
            headers: { 
                'Content-Type': 'application/json',
                'Cookie': cookies || ''
            },
            body: JSON.stringify({
                query: `
                    query GetBlocksForHarvest {
                        blocks {
                            id
                            kodeBlok
                            nama
                            tphLocations {
                                id
                                nama
                                kode
                                lokasi
                                status
                            }
                        }
                    }
                `
            })
        });

        const blocksResult = await blocksResponse.json();
        
        if (blocksResult.errors) {
            console.error('❌ Blocks Query Errors:', JSON.stringify(blocksResult.errors, null, 2));
        } else if (blocksResult.data?.blocks) {
            console.log(`✅ Direct blocks query returned ${blocksResult.data.blocks.length} blocks`);
            blocksResult.data.blocks.slice(0, 3).forEach(block => {
                console.log(`   📦 ${block.kodeBlok}: ${block.tphLocations?.length || 0} TPH locations`);
            });
        }

    } catch (error) {
        console.error('❌ Test failed:', error);
    }
}

testGraphQLTPH();