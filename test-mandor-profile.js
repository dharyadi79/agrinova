#!/usr/bin/env node
/**
 * Test script to login as MANDOR and check profile page for estate and division information
 */

const fetch = (...args) => import('node-fetch').then(({default: fetch}) => fetch(...args));

const testMandorProfile = async () => {
  console.log('🔍 Testing MANDOR profile page for estate and division info...\n');

  const graphqlUrl = 'http://localhost:8080/graphql';

  // Step 1: Login as MANDOR
  console.log('📤 Step 1: Logging in as MANDOR...');

  const loginQuery = `
    mutation WebLogin($input: WebLoginInput!) {
      webLogin(input: $input) {
        success
        user {
          id
          username
          nama
          email
          role
          companyId
          company {
            id
            nama
            status
          }
        }
        companies {
          id
          nama
          status
        }
        sessionId
        message
      }
    }
  `;

  const loginVariables = {
    input: {
      identifier: 'mandor',
      password: 'demo123'
    }
  };

  try {
    const loginResponse = await fetch(graphqlUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
        'User-Agent': 'Mozilla/5.0 (compatible; Test-MANDOR-Profile)',
        'Origin': 'http://localhost:3000',
        'Referer': 'http://localhost:3000/login',
      },
      credentials: 'include',
      body: JSON.stringify({
        query: loginQuery,
        variables: loginVariables
      })
    });

    console.log('📨 Login Response Status:', loginResponse.status, loginResponse.statusText);

    const loginData = await loginResponse.json();

    if (loginData.errors) {
      console.log('❌ Login errors:', JSON.stringify(loginData.errors, null, 2));
      return;
    }

    if (!loginData.data || !loginData.data.webLogin || !loginData.data.webLogin.success) {
      console.log('❌ Login failed:', JSON.stringify(loginData, null, 2));
      return;
    }

    const user = loginData.data.webLogin.user;
    console.log('✅ Login successful!');
    console.log(`   User: ${user.username} (${user.nama})`);
    console.log(`   Role: ${user.role}`);
    console.log(`   Company: ${user.company ? user.company.nama : 'No company'}`);

    // Step 2: Get assignments using myAssignments query
    console.log('\n📊 Step 2: Fetching user assignments...');

    const assignmentsQuery = `
      query {
        myAssignments {
          estates {
            id
            nama
            lokasi
            luasHa
            company {
              nama
            }
          }
          divisions {
            id
            nama
            kode
            estate {
              id
              nama
              lokasi
            }
          }
          companies {
            id
            nama
            alamat
            status
          }
        }
      }
    `;

    const assignmentsResponse = await fetch(graphqlUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
        'User-Agent': 'Mozilla/5.0 (compatible; Test-MANDOR-Profile)',
        'Origin': 'http://localhost:3000',
        'Cookie': loginResponse.headers.get('set-cookie') || ''
      },
      credentials: 'include',
      body: JSON.stringify({
        query: assignmentsQuery
      })
    });

    console.log('📨 Assignments Response Status:', assignmentsResponse.status, assignmentsResponse.statusText);

    const assignmentsData = await assignmentsResponse.json();

    if (assignmentsData.errors) {
      console.log('❌ Assignments query errors:', JSON.stringify(assignmentsData.errors, null, 2));
    } else if (assignmentsData.data && assignmentsData.data.myAssignments) {
      const assignments = assignmentsData.data.myAssignments;

      console.log('\n🏢 Estate Assignments:');
      if (assignments.estates && assignments.estates.length > 0) {
        assignments.estates.forEach((estate, index) => {
          console.log(`   ${index + 1}. Estate: ${estate.nama}`);
          console.log(`      Location: ${estate.lokasi || 'No location'}`);
          console.log(`      Area: ${estate.luasHa || 'Unknown'} ha`);
          console.log(`      Company: ${estate.company ? estate.company.nama : 'Unknown'}`);
        });
      } else {
        console.log('   ❌ No estate assignments found!');
      }

      console.log('\n📋 Division Assignments:');
      if (assignments.divisions && assignments.divisions.length > 0) {
        assignments.divisions.forEach((division, index) => {
          console.log(`   ${index + 1}. Division: ${division.nama} (${division.kode})`);
          if (division.estate) {
            console.log(`      Estate: ${division.estate.nama}`);
            console.log(`      Estate Location: ${division.estate.lokasi || 'Unknown'}`);
          }
        });
      } else {
        console.log('   ❌ No division assignments found!');
      }

      console.log('\n🏢 Company Assignments:');
      if (assignments.companies && assignments.companies.length > 0) {
        assignments.companies.forEach((company, index) => {
          console.log(`   ${index + 1}. Company: ${company.nama}`);
          console.log(`      Address: ${company.alamat || 'No address'}`);
          console.log(`      Status: ${company.status}`);
        });
      } else {
        console.log('   ❌ No company assignments found!');
      }
    } else {
      console.log('❌ Failed to fetch assignments data');
    }

    // Step 3: Test web profile page accessibility
    console.log('\n🌐 Step 3: Testing web profile page access...');

    // Extract cookies from login response
    const cookies = loginResponse.headers.get('set-cookie');
    console.log('🍪 Cookies from login:', cookies);

    // Test profile page
    const profileResponse = await fetch('http://localhost:3000/profile', {
      method: 'GET',
      headers: {
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'User-Agent': 'Mozilla/5.0 (compatible; Test-MANDOR-Profile)',
        'Cookie': cookies || ''
      }
    });

    console.log('📨 Profile Page Response Status:', profileResponse.status, profileResponse.statusText);

    if (profileResponse.status === 200) {
      console.log('✅ Profile page accessible!');

      const profileHtml = await profileResponse.text();

      // Check for estate/division indicators in HTML - look for specific content we added
      const hasEstateInfo = profileHtml.includes('estate') || profileHtml.includes('Estate') || profileHtml.includes('Estate Agrinova 1') || profileHtml.includes('Kabupaten Rokan Hulu');
      const hasDivisionInfo = profileHtml.includes('division') || profileHtml.includes('Division') || profileHtml.includes('divisi') || profileHtml.includes('Divisi A') || profileHtml.includes('Divisi');

      console.log('\n📋 Profile Page Content Analysis:');
      console.log(`   Contains estate info: ${hasEstateInfo ? '✅ Yes' : '❌ No'}`);
      console.log(`   Contains division info: ${hasDivisionInfo ? '✅ Yes' : '❌ No'}`);

      if (!hasEstateInfo || !hasDivisionInfo) {
        console.log('\n⚠️  Warning: Profile page may not be displaying estate/division information properly.');
        console.log('   This could indicate a frontend issue with displaying assignment data.');
      }
    } else {
      console.log('❌ Profile page not accessible. Possible authentication issue.');
    }

    // Summary
    console.log('\n📊 SUMMARY:');
    let hasEstateAssignments = false;
    let hasDivisionAssignments = false;

    if (assignmentsData.data && assignmentsData.data.myAssignments) {
      const assignments = assignmentsData.data.myAssignments;
      hasEstateAssignments = assignments.estates && assignments.estates.length > 0;
      hasDivisionAssignments = assignments.divisions && assignments.divisions.length > 0;
    }

    console.log(`   ✅ MANDOR login: Success`);
    console.log(`   ${hasEstateAssignments ? '✅' : '❌'} Estate assignments: ${hasEstateAssignments ? 'Present' : 'Missing'}`);
    console.log(`   ${hasDivisionAssignments ? '✅' : '❌'} Division assignments: ${hasDivisionAssignments ? 'Present' : 'Missing'}`);
    console.log(`   ${profileResponse.status === 200 ? '✅' : '❌'} Profile page access: ${profileResponse.status === 200 ? 'Success' : 'Failed'}`);

    if (!hasEstateAssignments || !hasDivisionAssignments) {
      console.log('\n🔧 RECOMMENDATIONS:');
      console.log('   1. Check database for MANDOR user assignments');
      console.log('   2. Verify GraphQL resolver includes estate/division data');
      console.log('   3. Ensure frontend profile component displays assignment data');
      console.log('   4. Consider running database seed to create test assignments');
    }

  } catch (error) {
    console.error('\n❌ Test failed:', error.message);
    console.error('   Check if servers are running and accessible');
  }
};

// Run the test
testMandorProfile().catch(console.error);