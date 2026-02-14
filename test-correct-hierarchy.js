#!/usr/bin/env node

// Test script to verify the correct hierarchy works: Block -> Division -> Estate
const fetch = require('node-fetch');

async function testCorrectHierarchy() {
  console.log('🧪 Testing Correct Data Hierarchy: Block -> Division -> Estate');
  
  const query = `
    query TestCorrectHierarchy {
      blocks {
        id
        kodeBlok
        nama
        division {
          id
          nama
          estate {
            id
            nama
            company {
              id
              nama
            }
          }
        }
      }
    }
  `;

  try {
    const response = await fetch('http://localhost:8080/graphql', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ query })
    });

    const result = await response.json();
    
    if (result.errors) {
      console.error('❌ GraphQL Errors:', result.errors);
      return false;
    }
    
    if (result.data && result.data.blocks) {
      console.log('✅ Correct Hierarchy Query Successful!');
      console.log(`📊 Found ${result.data.blocks.length} blocks`);
      
      // Show the correct data structure
      if (result.data.blocks.length > 0) {
        const block = result.data.blocks[0];
        console.log('\n🏗️ Data Structure (Company -> Estate -> Division -> Block):');
        console.log(`📍 Company: ${block.division.estate.company.nama}`);
        console.log(`🏞️  Estate: ${block.division.estate.nama}`);
        console.log(`📂   Division: ${block.division.nama}`);
        console.log(`🔳    Block: ${block.nama} (${block.kodeBlok})`);
      }
      
      return true;
    }
    
    console.log('⚠️ No blocks data returned');
    return false;
    
  } catch (error) {
    console.error('💥 Request failed:', error.message);
    return false;
  }
}

async function testIncorrectHierarchy() {
  console.log('\n🚫 Testing Incorrect Hierarchy (should fail): Block -> Estate');
  
  const query = `
    query TestIncorrectHierarchy {
      blocks {
        id
        kodeBlok
        nama
        estate {
          id
          nama
        }
      }
    }
  `;

  try {
    const response = await fetch('http://localhost:8080/graphql', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ query })
    });

    const result = await response.json();
    
    if (result.errors) {
      console.log('✅ Expected Error (estate field on Block should not exist):');
      console.log(`   ${result.errors[0].message}`);
      return true; // This should fail, so error is expected
    }
    
    console.log('❌ Unexpected: Query succeeded when it should have failed');
    return false;
    
  } catch (error) {
    console.error('💥 Request failed:', error.message);
    return false;
  }
}

async function main() {
  console.log('🔍 Testing Agrinova Data Hierarchy Correction\n');
  
  const correctTest = await testCorrectHierarchy();
  const incorrectTest = await testIncorrectHierarchy();
  
  console.log('\n📋 Test Results:');
  console.log(`✅ Correct Hierarchy (Block->Division->Estate): ${correctTest ? 'PASS' : 'FAIL'}`);
  console.log(`✅ Incorrect Hierarchy Rejected (Block->Estate): ${incorrectTest ? 'PASS' : 'FAIL'}`);
  
  if (correctTest && incorrectTest) {
    console.log('\n🎉 All tests passed! Data hierarchy is correctly implemented.');
  } else {
    console.log('\n⚠️ Some tests failed. Check implementation.');
  }
}

main().catch(console.error);