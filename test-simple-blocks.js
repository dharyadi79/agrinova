#!/usr/bin/env node

// Simple test to verify blocks query works and check TPH issue
async function testSimpleBlocks() {
  try {
    console.log('🧪 Testing simple blocks query...\n');

    // Login first
    const loginResponse = await fetch('http://localhost:8080/graphql', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        query: `
          mutation webLogin($input: WebLoginInput!) {
            webLogin(input: $input) {
              success
              user { 
                id 
                username 
                role 
              }
              message
            }
          }
        `,
        variables: {
          input: { identifier: "mandor", password: "demo123" }
        }
      })
    });

    const loginData = await loginResponse.json();
    if (loginData.errors || !loginData.data.webLogin.success) {
      console.error('❌ Login failed:', loginData.errors || loginData.data.webLogin.message);
      return;
    }

    const cookies = loginResponse.headers.get('set-cookie');
    console.log('✅ Login successful\n');

    // Test 1: Simple blocks query without TPH locations
    console.log('📦 Test 1: Basic blocks query');
    const blocksResponse = await fetch('http://localhost:8080/graphql', {
      method: 'POST',
      headers: { 
        'Content-Type': 'application/json',
        'Cookie': cookies || ''
      },
      body: JSON.stringify({
        query: `
          query GetBlocks {
            blocks {
              id
              kodeBlok
              nama
              luasHa
            }
          }
        `
      })
    });

    const blocksData = await blocksResponse.json();
    
    if (blocksData.errors) {
      console.error('❌ Blocks query failed:', blocksData.errors);
    } else {
      console.log(`✅ Found ${blocksData.data.blocks.length} blocks`);
      blocksData.data.blocks.forEach((block, i) => {
        console.log(`  ${i+1}. ${block.kodeBlok} - ${block.nama} (${block.luasHa} ha)`);
      });
    }

    // Test 2: Try block with division only
    console.log('\n📦 Test 2: Blocks with division info');
    const blocksWithDivisionResponse = await fetch('http://localhost:8080/graphql', {
      method: 'POST',
      headers: { 
        'Content-Type': 'application/json',
        'Cookie': cookies || ''
      },
      body: JSON.stringify({
        query: `
          query GetBlocksWithDivision {
            blocks {
              id
              kodeBlok
              nama
              division {
                id
                nama
              }
            }
          }
        `
      })
    });

    const blocksWithDivisionData = await blocksWithDivisionResponse.json();
    
    if (blocksWithDivisionData.errors) {
      console.error('❌ Blocks with division failed:', blocksWithDivisionData.errors);
    } else {
      console.log(`✅ Found ${blocksWithDivisionData.data.blocks.length} blocks with division info`);
      blocksWithDivisionData.data.blocks.slice(0, 3).forEach((block, i) => {
        console.log(`  ${i+1}. ${block.kodeBlok} in division ${block.division.nama}`);
      });
    }

    // Test 3: Check what TPH-related queries are available
    console.log('\n📦 Test 3: Check individual block with ID');
    if (blocksData.data && blocksData.data.blocks.length > 0) {
      const firstBlockId = blocksData.data.blocks[0].id;
      const singleBlockResponse = await fetch('http://localhost:8080/graphql', {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Cookie': cookies || ''
        },
        body: JSON.stringify({
          query: `
            query GetSingleBlock($id: ID!) {
              block(id: $id) {
                id
                kodeBlok
                nama
                luasHa
                division {
                  nama
                }
              }
            }
          `,
          variables: {
            id: firstBlockId
          }
        })
      });

      const singleBlockData = await singleBlockResponse.json();
      
      if (singleBlockData.errors) {
        console.error('❌ Single block query failed:', singleBlockData.errors);
      } else {
        console.log(`✅ Single block details:`, singleBlockData.data.block);
      }
    }

  } catch (error) {
    console.error('💥 Test failed:', error);
  }
}

testSimpleBlocks();