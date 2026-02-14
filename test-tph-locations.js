#!/usr/bin/env node

// Test TPH locations in GraphQL response
async function testTPHLocations() {
  try {
    console.log('Testing TPH locations in GraphQL response...\n');

    // First, login to get token
    const loginResponse = await fetch('http://localhost:8080/graphql', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        query: `
          mutation webLogin($input: WebLoginInput!) {
            webLogin(input: $input) {
              success
              user {
                username
                role
              }
              message
            }
          }
        `,
        variables: {
          input: {
            identifier: "mandor",
            password: "demo123"
          }
        }
      })
    });

    const loginData = await loginResponse.json();
    
    if (loginData.errors || !loginData.data.webLogin.success) {
      console.error('Login failed:', loginData.errors || loginData.data.webLogin.message);
      return;
    }

    console.log('✅ Login successful for user:', loginData.data.webLogin.user.username);
    console.log('Role:', loginData.data.webLogin.user.role);
    console.log();

    // For web login, we need to use the session cookie instead of Bearer token
    // Extract cookies from response
    const cookies = loginResponse.headers.get('set-cookie');
    
    // Now test the myAssignments query (note: different from getMyAssignments)
    const assignmentsResponse = await fetch('http://localhost:8080/graphql', {
      method: 'POST',
      headers: { 
        'Content-Type': 'application/json',
        'Cookie': cookies || ''
      },
      body: JSON.stringify({
        query: `
          query MyAssignments {
            myAssignments {
              companies {
                id
                nama
                estates {
                  id
                  nama
                  divisions {
                    id
                    nama
                    blocks {
                      id
                      nama
                      tphLocations {
                        id
                        nama
                        status
                        kode
                        lokasi
                        koordinat
                        kapasitasTon
                        keterangan
                      }
                    }
                  }
                }
              }
              divisions {
                id
                nama
                blocks {
                  id
                  nama
                  tphLocations {
                    id
                    nama
                    status
                    kode
                  }
                }
              }
              estates {
                id
                nama
                divisions {
                  id
                  nama
                  blocks {
                    id
                    nama
                    tphLocations {
                      id
                      nama
                      status
                    }
                  }
                }
              }
            }
          }
        `
      })
    });

    const assignmentsData = await assignmentsResponse.json();
    
    if (assignmentsData.errors) {
      console.error('Assignments query failed:', assignmentsData.errors);
      return;
    }

    console.log('📊 Analyzing TPH locations in response...\n');

    const assignments = assignmentsData.data.myAssignments;
    
    // Function to analyze blocks and TPH locations
    function analyzeBlocks(blocks, indent = '      ') {
      blocks.forEach(block => {
        const tphCount = block.tphLocations?.length || 0;
        console.log(`${indent}📍 Block: ${block.nama} (ID: ${block.id})`);
        console.log(`${indent}   TPH Locations: ${tphCount} found`);
        
        if (block.tphLocations && block.tphLocations.length > 0) {
          block.tphLocations.forEach((tph, index) => {
            console.log(`${indent}     ${index + 1}. ${tph.nama} (ID: ${tph.id}) - Status: ${tph.status}`);
            if (tph.kode) {
              console.log(`${indent}        🏷️ Code: ${tph.kode}`);
            }
            if (tph.lokasi) {
              console.log(`${indent}        📍 Location: ${tph.lokasi}`);
            }
            if (tph.koordinat) {
              console.log(`${indent}        🗺️ Coordinates: ${tph.koordinat}`);
            }
            if (tph.kapasitasTon) {
              console.log(`${indent}        ⚖️ Capacity: ${tph.kapasitasTon} tons`);
            }
          });
        } else {
          console.log(`${indent}   ❌ NO TPH LOCATIONS FOUND FOR BLOCK ${block.nama}`);
        }
        console.log();
      });
    }
    
    // Iterate through companies (if user has company access)
    if (assignments.companies && assignments.companies.length > 0) {
      console.log('🔍 ANALYZING COMPANIES:');
      assignments.companies.forEach(company => {
        console.log(`🏢 Company: ${company.nama} (ID: ${company.id})`);
        
        company.estates.forEach(estate => {
          console.log(`  🏭 Estate: ${estate.nama} (ID: ${estate.id})`);
          
          estate.divisions.forEach(division => {
            console.log(`    📁 Division: ${division.nama} (ID: ${division.id})`);
            analyzeBlocks(division.blocks, '      ');
          });
        });
      });
    }
    
    // Iterate through estates (if user has estate access)
    if (assignments.estates && assignments.estates.length > 0) {
      console.log('🔍 ANALYZING ESTATES:');
      assignments.estates.forEach(estate => {
        console.log(`🏭 Estate: ${estate.nama} (ID: ${estate.id})`);
        
        estate.divisions.forEach(division => {
          console.log(`  📁 Division: ${division.nama} (ID: ${division.id})`);
          analyzeBlocks(division.blocks, '    ');
        });
      });
    }
    
    // Iterate through divisions (if user has division access)
    if (assignments.divisions && assignments.divisions.length > 0) {
      console.log('🔍 ANALYZING DIVISIONS:');
      assignments.divisions.forEach(division => {
        console.log(`📁 Division: ${division.nama} (ID: ${division.id})`);
        analyzeBlocks(division.blocks, '  ');
      });
    }

    // Summary
    let totalBlocks = 0;
    let blocksWithTPH = 0;
    let totalTPH = 0;

    function countBlocks(blocks) {
      blocks.forEach(block => {
        totalBlocks++;
        const tphCount = block.tphLocations?.length || 0;
        totalTPH += tphCount;
        if (tphCount > 0) {
          blocksWithTPH++;
        }
      });
    }

    // Count from companies
    if (assignments.companies) {
      assignments.companies.forEach(company => {
        company.estates.forEach(estate => {
          estate.divisions.forEach(division => {
            countBlocks(division.blocks);
          });
        });
      });
    }

    // Count from estates
    if (assignments.estates) {
      assignments.estates.forEach(estate => {
        estate.divisions.forEach(division => {
          countBlocks(division.blocks);
        });
      });
    }

    // Count from divisions
    if (assignments.divisions) {
      assignments.divisions.forEach(division => {
        countBlocks(division.blocks);
      });
    }

    console.log('📈 SUMMARY:');
    console.log(`Total Blocks: ${totalBlocks}`);
    console.log(`Blocks with TPH: ${blocksWithTPH}`);
    console.log(`Total TPH Locations: ${totalTPH}`);
    console.log(`Average TPH per block: ${(totalTPH / totalBlocks).toFixed(2)}`);

    if (totalTPH === 0) {
      console.log('\n❌ CRITICAL ISSUE: No TPH locations found in GraphQL response!');
      console.log('This confirms the issue is in the GraphQL response, not the frontend.');
    } else {
      console.log('\n✅ TPH locations found in GraphQL response.');
      console.log('The issue might be in frontend data binding or component logic.');
    }

  } catch (error) {
    console.error('Test failed:', error);
  }
}

testTPHLocations();