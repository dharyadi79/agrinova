#!/usr/bin/env node

// Test script to specifically test mandor block assignments with TPH locations
async function testMandorAssignments() {
  try {
    console.log('🧪 Testing mandor assignments with TPH locations...\n');

    // First, login as mandor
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
                companyId
              }
              sessionId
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
    console.log('🔐 Login result:', JSON.stringify(loginData, null, 2));
    
    if (loginData.errors || !loginData.data.webLogin.success) {
      console.error('❌ Login failed:', loginData.errors || loginData.data.webLogin.message);
      return;
    }

    // Extract cookies from the response headers for future requests
    const cookies = loginResponse.headers.get('set-cookie');
    const mandorUserId = loginData.data.webLogin.user.id;
    
    console.log(`\n✅ Logged in as mandor with ID: ${mandorUserId}`);

    // Test getting blocks for mandor using the new assignment-based query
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
              division {
                id
                nama
                estate {
                  nama
                  company {
                    nama
                  }
                }
              }
            }
          }
        `
      })
    });

    const blocksData = await blocksResponse.json();
    console.log('\n📊 Blocks data response:', JSON.stringify(blocksData, null, 2));

    if (blocksData.errors) {
      console.error('❌ Blocks query failed:', blocksData.errors);
      return;
    }

    const blocks = blocksData.data.blocks;
    console.log(`\n📦 Found ${blocks.length} blocks for mandor`);

    blocks.forEach((block, index) => {
      console.log(`\n${index + 1}. Block: ${block.kodeBlok} - ${block.nama}`);
      console.log(`   Division: ${block.division.nama}`);
      console.log(`   Estate: ${block.division.estate.nama}`);
      console.log(`   Company: ${block.division.estate.company.nama}`);
      console.log(`   Area: ${block.luasHa} ha`);
    });

    // Also test getting assignments directly to verify what mandor has access to
    const assignmentsResponse = await fetch('http://localhost:8080/graphql', {
      method: 'POST',
      headers: { 
        'Content-Type': 'application/json',
        'Cookie': cookies || ''
      },
      body: JSON.stringify({
        query: `
          query GetUserAssignments {
            userAssignments {
              estates {
                id
                nama
              }
              divisions {
                id
                nama
                blocks {
                  id
                  kodeBlok
                  nama
                  tphLocations {
                    id
                    nama
                    status
                  }
                }
              }
              companies {
                id
                nama
              }
            }
          }
        `
      })
    });

    const assignmentsData = await assignmentsResponse.json();
    console.log('\n👥 User assignments:', JSON.stringify(assignmentsData, null, 2));

  } catch (error) {
    console.error('💥 Test failed:', error);
  }
}

testMandorAssignments();