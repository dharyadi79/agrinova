#!/usr/bin/env node

const { execSync } = require('child_process');
const fs = require('fs');

const GRAPHQL_URL = 'http://localhost:8080/graphql';
const COOKIE_FILE = 'cookies.txt';

// Clean up previous cookies
if (fs.existsSync(COOKIE_FILE)) {
  fs.unlinkSync(COOKIE_FILE);
}

console.log('🔐 Testing TPH Location Fix...\n');

// Step 1: Login
console.log('1. Logging in as mandor...');
const loginMutation = {
  query: 'mutation{webLogin(input:{identifier:"mandor",password:"demo123"}){success user{username role}}}'
};

try {
  const loginResult = execSync(`curl -s -c ${COOKIE_FILE} -X POST ${GRAPHQL_URL} -H "Content-Type: application/json" -d '${JSON.stringify(loginMutation)}'`, { encoding: 'utf-8' });
  const loginData = JSON.parse(loginResult);
  
  if (loginData.data && loginData.data.webLogin && loginData.data.webLogin.success) {
    console.log('✅ Login successful as:', loginData.data.webLogin.user.username);
  } else {
    console.log('❌ Login failed:', loginData);
    process.exit(1);
  }
} catch (error) {
  console.log('❌ Login error:', error.message);
  process.exit(1);
}

// Step 2: Query blocks with TPH locations
console.log('\n2. Querying blocks with TPH locations...');
const blocksQuery = {
  query: `query {
    blocks {
      id
      kodeBlok
      nama
      tphLocations {
        id
        nama
        kode
        status
        lokasi
        koordinat
      }
    }
  }`
};

try {
  const blocksResult = execSync(`curl -s -b ${COOKIE_FILE} -X POST ${GRAPHQL_URL} -H "Content-Type: application/json" -d '${JSON.stringify(blocksQuery)}'`, { encoding: 'utf-8' });
  const blocksData = JSON.parse(blocksResult);
  
  if (blocksData.data && blocksData.data.blocks) {
    console.log('✅ Blocks query successful');
    console.log(`📊 Found ${blocksData.data.blocks.length} blocks\n`);
    
    // Check TPH locations for each block
    let totalTphLocations = 0;
    let blocksWithTph = 0;
    
    blocksData.data.blocks.forEach((block, index) => {
      const tphCount = block.tphLocations ? block.tphLocations.length : 0;
      totalTphLocations += tphCount;
      if (tphCount > 0) blocksWithTph++;
      
      console.log(`Block ${index + 1}: ${block.kodeBlok} (${block.nama})`);
      console.log(`   TPH Locations: ${tphCount}`);
      
      if (block.tphLocations && block.tphLocations.length > 0) {
        block.tphLocations.forEach((tph, tphIndex) => {
          console.log(`     ${tphIndex + 1}. ${tph.kode} - ${tph.nama} (${tph.status})`);
          if (tph.lokasi) console.log(`        Lokasi: ${tph.lokasi}`);
          if (tph.koordinat) console.log(`        Koordinat: ${tph.koordinat}`);
        });
      }
      console.log('');
    });
    
    console.log('📈 Summary:');
    console.log(`   Total Blocks: ${blocksData.data.blocks.length}`);
    console.log(`   Blocks with TPH: ${blocksWithTph}`);
    console.log(`   Total TPH Locations: ${totalTphLocations}`);
    
    if (totalTphLocations > 0) {
      console.log('\n🎉 SUCCESS: TPH Locations are now being loaded correctly!');
      
      // Find specific block A001 for detailed check
      const blockA001 = blocksData.data.blocks.find(b => b.kodeBlok === 'A001');
      if (blockA001) {
        console.log(`\n🔍 Block A001 specifically has ${blockA001.tphLocations ? blockA001.tphLocations.length : 0} TPH locations`);
        if (blockA001.tphLocations && blockA001.tphLocations.length > 0) {
          console.log('✅ Block A001 TPH issue has been RESOLVED!');
        } else {
          console.log('⚠️  Block A001 still has no TPH locations');
        }
      }
    } else {
      console.log('\n❌ ISSUE PERSISTS: No TPH Locations found in any blocks');
    }
    
  } else {
    console.log('❌ Blocks query failed:', blocksData);
  }
} catch (error) {
  console.log('❌ Blocks query error:', error.message);
}

// Cleanup
if (fs.existsSync(COOKIE_FILE)) {
  fs.unlinkSync(COOKIE_FILE);
}