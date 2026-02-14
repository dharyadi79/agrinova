#!/usr/bin/env node

// Test Division Preload Fix for Harvest Records
// Tests whether Block.Division is properly preloaded in harvest records queries

const fetch = require('node-fetch');

const GRAPHQL_URL = 'http://localhost:8080/graphql';

// Login first to get authentication
async function login() {
  const loginMutation = `
    mutation {
      webLogin(input: { identifier: "mandor", password: "demo123" }) {
        success
        user {
          id
          username
          role
        }
        message
      }
    }
  `;

  try {
    const response = await fetch(GRAPHQL_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ query: loginMutation }),
    });

    const data = await response.json();
    
    if (data.errors) {
      console.error('❌ Login failed:', data.errors);
      return null;
    }

    if (!data.data.webLogin.success) {
      console.error('❌ Login failed:', data.data.webLogin.message);
      return null;
    }

    console.log('✅ Login successful as:', data.data.webLogin.user.username);
    
    // Extract cookies from response headers
    const cookies = response.headers.raw()['set-cookie'];
    if (cookies) {
      const cookieHeader = cookies.map(cookie => cookie.split(';')[0]).join('; ');
      return cookieHeader;
    }
    
    return null;
  } catch (error) {
    console.error('❌ Login error:', error.message);
    return null;
  }
}

// Test harvest records query with division field
async function testHarvestRecordsWithDivision(cookies) {
  const harvestQuery = `
    query {
      harvestRecords {
        id
        tanggal
        karyawan
        beratTbs
        jumlahJanjang
        status
        mandor {
          id
          username
          nama
        }
        block {
          id
          nama
          kodeBlok
          division {
            id
            nama
            kode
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
    }
  `;

  try {
    console.log('\n🔍 Testing harvest records query with full division hierarchy...');
    
    const response = await fetch(GRAPHQL_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Cookie': cookies || '',
      },
      body: JSON.stringify({ query: harvestQuery }),
    });

    const data = await response.json();
    
    if (data.errors) {
      console.error('❌ Harvest records query failed:');
      data.errors.forEach((error, index) => {
        console.error(`   Error ${index + 1}: ${error.message}`);
        if (error.path) {
          console.error(`   Path: ${error.path.join(' -> ')}`);
        }
      });
      return false;
    }

    const records = data.data.harvestRecords;
    console.log(`✅ Successfully retrieved ${records.length} harvest records`);

    // Check each record for division data
    let successCount = 0;
    let failCount = 0;
    
    records.forEach((record, index) => {
      const hasBlock = !!record.block;
      const hasDivision = hasBlock && !!record.block.division;
      const hasEstate = hasDivision && !!record.block.division.estate;
      const hasCompany = hasEstate && !!record.block.division.estate.company;
      
      if (hasDivision) {
        successCount++;
        console.log(`✅ Record ${index + 1}: ${record.block.nama} -> ${record.block.division.nama} (${record.block.division.kode})`);
        if (hasEstate) {
          console.log(`   ├── Estate: ${record.block.division.estate.nama}`);
          if (hasCompany) {
            console.log(`   └── Company: ${record.block.division.estate.company.nama}`);
          }
        }
      } else {
        failCount++;
        console.log(`❌ Record ${index + 1}: Missing division data`);
        console.log(`   Block: ${hasBlock ? record.block.nama : 'Missing'}`);
      }
    });

    console.log(`\n📊 Summary:`);
    console.log(`   ✅ Records with division: ${successCount}`);
    console.log(`   ❌ Records without division: ${failCount}`);
    console.log(`   📈 Success rate: ${records.length > 0 ? Math.round((successCount / records.length) * 100) : 0}%`);

    return failCount === 0;
    
  } catch (error) {
    console.error('❌ Test error:', error.message);
    return false;
  }
}

// Test division access specifically
async function testDivisionAccess(cookies) {
  const divisionQuery = `
    query {
      divisions {
        id
        nama
        kode
        estate {
          id
          nama
          company {
            id
            nama
          }
        }
        blocks {
          id
          nama
          kodeBlok
        }
      }
    }
  `;

  try {
    console.log('\n🔍 Testing direct division access...');
    
    const response = await fetch(GRAPHQL_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Cookie': cookies || '',
      },
      body: JSON.stringify({ query: divisionQuery }),
    });

    const data = await response.json();
    
    if (data.errors) {
      console.error('❌ Division query failed:');
      data.errors.forEach((error, index) => {
        console.error(`   Error ${index + 1}: ${error.message}`);
      });
      return false;
    }

    const divisions = data.data.divisions;
    console.log(`✅ Successfully retrieved ${divisions.length} divisions`);
    
    divisions.forEach((division, index) => {
      console.log(`✅ Division ${index + 1}: ${division.nama} (${division.kode})`);
      if (division.estate) {
        console.log(`   ├── Estate: ${division.estate.nama}`);
        if (division.estate.company) {
          console.log(`   └── Company: ${division.estate.company.nama}`);
        }
      }
      console.log(`   📦 Blocks: ${division.blocks.length}`);
    });

    return true;
    
  } catch (error) {
    console.error('❌ Division test error:', error.message);
    return false;
  }
}

// Main test function
async function main() {
  console.log('🧪 Testing Division Preload Fix for Harvest Records');
  console.log('=' .repeat(60));
  
  // Step 1: Login
  const cookies = await login();
  if (!cookies) {
    console.log('\n❌ Cannot proceed without authentication');
    process.exit(1);
  }

  // Step 2: Test division access
  const divisionTestPassed = await testDivisionAccess(cookies);
  
  // Step 3: Test harvest records with division
  const harvestTestPassed = await testHarvestRecordsWithDivision(cookies);
  
  // Final results
  console.log('\n' + '=' .repeat(60));
  console.log('🏁 TEST RESULTS:');
  console.log(`   Division Access: ${divisionTestPassed ? '✅ PASSED' : '❌ FAILED'}`);
  console.log(`   Harvest Records with Division: ${harvestTestPassed ? '✅ PASSED' : '❌ FAILED'}`);
  
  if (divisionTestPassed && harvestTestPassed) {
    console.log('\n🎉 ALL TESTS PASSED! Division preload fix is working correctly.');
    console.log('   - Division fields are properly preloaded');
    console.log('   - No more "access denied to estate" errors expected');
    console.log('   - Frontend queries should work properly now');
  } else {
    console.log('\n⚠️  SOME TESTS FAILED. Further investigation needed.');
  }
  
  process.exit(divisionTestPassed && harvestTestPassed ? 0 : 1);
}

// Run the tests
main().catch(error => {
  console.error('💥 Test suite crashed:', error);
  process.exit(1);
});