#!/usr/bin/env node

// Seed TPH locations using GraphQL mutations with correct block IDs
async function seedTPHLocations() {
  try {
    console.log('Seeding TPH locations via GraphQL...\n');

    // Login first
    const loginResponse = await fetch('http://localhost:8080/graphql', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        query: `
          mutation webLogin($input: WebLoginInput!) {
            webLogin(input: $input) {
              success
              user { username role }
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
      console.error('Login failed:', loginData.errors || loginData.data.webLogin.message);
      return;
    }

    console.log('✅ Login successful');
    const cookies = loginResponse.headers.get('set-cookie');
    
    // TPH locations to create with correct block IDs from our test
    const tphLocations = [
      // TPH locations for Block A001 - TPH Utara (8aa6bac9-0790-4d08-abdb-2d92e1fb9311)
      {
        blockId: "8aa6bac9-0790-4d08-abdb-2d92e1fb9311",
        nama: "TPH A001-1",
        kode: "A001-1",
        lokasi: "Ujung Utara Block A001",
        koordinat: "0.7893°N, 101.4567°E",
        kapasitasTon: 50.0,
        keterangan: "TPH utama untuk block A001"
      },
      {
        blockId: "8aa6bac9-0790-4d08-abdb-2d92e1fb9311",
        nama: "TPH A001-2",
        kode: "A001-2",
        lokasi: "Ujung Selatan Block A001",
        koordinat: "0.7875°N, 101.4580°E",
        kapasitasTon: 35.0,
        keterangan: "TPH sekunder untuk block A001"
      },
      
      // TPH locations for Block A002 - TPH Tengah (f148157e-2fcd-474d-ac74-1e590a4fddb5)
      {
        blockId: "f148157e-2fcd-474d-ac74-1e590a4fddb5",
        nama: "TPH A002-1",
        kode: "A002-1",
        lokasi: "Tengah Block A002",
        koordinat: "0.7901°N, 101.4523°E",
        kapasitasTon: 45.0,
        keterangan: "TPH utama untuk block A002"
      },
      {
        blockId: "f148157e-2fcd-474d-ac74-1e590a4fddb5",
        nama: "TPH A002-2",
        kode: "A002-2",
        lokasi: "Pinggir Jalan Block A002",
        koordinat: "0.7889°N, 101.4540°E",
        kapasitasTon: 30.0,
        keterangan: "TPH dekat akses jalan"
      },
      
      // TPH locations for Block A003 - TPH Selatan (81dd47b1-6f7c-4ea4-b2dc-988b15f39f5f)
      {
        blockId: "81dd47b1-6f7c-4ea4-b2dc-988b15f39f5f",
        nama: "TPH A003-1",
        kode: "A003-1",
        lokasi: "Area Produktif Block A003",
        koordinat: "0.7920°N, 101.4502°E",
        kapasitasTon: 55.0,
        keterangan: "TPH di area produksi tinggi"
      }
    ];

    console.log(`🌱 Creating ${tphLocations.length} TPH locations...`);
    
    let successCount = 0;
    let errorCount = 0;

    for (const tph of tphLocations) {
      console.log(`\n📍 Creating TPH: ${tph.nama} (${tph.kode})`);
      
      try {
        const createResponse = await fetch('http://localhost:8080/graphql', {
          method: 'POST',
          headers: { 
            'Content-Type': 'application/json',
            'Cookie': cookies || ''
          },
          body: JSON.stringify({
            query: `
              mutation CreateTPHLocation($input: CreateTPHLocationInput!) {
                createTPHLocation(input: $input) {
                  id
                  nama
                  kode
                  status
                  block {
                    nama
                    kodeBlok
                  }
                }
              }
            `,
            variables: {
              input: tph
            }
          })
        });

        const createData = await createResponse.json();
        
        if (createData.errors) {
          console.error(`❌ Failed to create ${tph.nama}:`, createData.errors);
          errorCount++;
        } else {
          const createdTPH = createData.data.createTPHLocation;
          console.log(`✅ Created: ${createdTPH.nama} (${createdTPH.kode}) - Status: ${createdTPH.status}`);
          console.log(`   Block: ${createdTPH.block.nama} (${createdTPH.block.kodeBlok})`);
          successCount++;
        }
      } catch (error) {
        console.error(`❌ Error creating ${tph.nama}:`, error.message);
        errorCount++;
      }
    }

    console.log(`\n📊 SUMMARY:`);
    console.log(`✅ Successfully created: ${successCount} TPH locations`);
    console.log(`❌ Failed to create: ${errorCount} TPH locations`);
    
    if (successCount > 0) {
      console.log(`\n🎉 TPH locations seeded successfully! Testing the frontend now...`);
    }

  } catch (error) {
    console.error('Seeding failed:', error);
  }
}

seedTPHLocations();