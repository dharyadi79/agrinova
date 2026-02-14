#!/usr/bin/env node
/**
 * Test script to verify GraphQL assignments query works from frontend
 */

const fetch = (...args) => import('node-fetch').then(({default: fetch}) => fetch(...args));

const testFrontendAssignments = async () => {
  console.log('🔍 Testing GraphQL assignments query from frontend perspective...\n');

  const graphqlUrl = 'http://localhost:8080/graphql';

  // Step 1: Login as MANDOR first
  console.log('📤 Step 1: Logging in as MANDOR...');

  const loginQuery = `
    mutation WebLogin($input: WebLoginInput!) {
      webLogin(input: $input) {
        success
        user {
          id
          username
          nama
          role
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
      },
      credentials: 'include',
      body: JSON.stringify({
        query: loginQuery,
        variables: loginVariables
      })
    });

    const loginData = await loginResponse.json();

    if (!loginData.data?.webLogin?.success) {
      console.log('❌ Login failed:', loginData);
      return;
    }

    console.log('✅ Login successful!');

    // Step 2: Test myAssignments query with authentication
    console.log('\n📊 Step 2: Testing myAssignments GraphQL query...');

    const assignmentsQuery = `
      query GetMyAssignments {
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
        'Cookie': loginResponse.headers.get('set-cookie') || ''
      },
      credentials: 'include',
      body: JSON.stringify({
        query: assignmentsQuery
      })
    });

    console.log('📨 Assignments Response Status:', assignmentsResponse.status);

    const assignmentsData = await assignmentsResponse.json();

    if (assignmentsData.errors) {
      console.log('❌ GraphQL Errors:', JSON.stringify(assignmentsData.errors, null, 2));
      console.log('\n🔍 Error Analysis:');
      assignmentsData.errors.forEach((error, index) => {
        console.log(`   Error ${index + 1}:`);
        console.log(`      Message: ${error.message}`);
        console.log(`      Code: ${error.extensions?.code || 'N/A'}`);
        console.log(`      Locations: ${JSON.stringify(error.locations || [])}`);
      });
    }

    if (assignmentsData.data) {
      console.log('✅ GraphQL query successful!');
      const assignments = assignmentsData.data.myAssignments;

      console.log('\n📋 Assignment Data:');
      console.log(`   Estates: ${assignments?.estates?.length || 0}`);
      if (assignments?.estates?.length > 0) {
        assignments.estates.forEach((estate, index) => {
          console.log(`      ${index + 1}. ${estate.nama} (${estate.lokasi})`);
        });
      }

      console.log(`   Divisions: ${assignments?.divisions?.length || 0}`);
      if (assignments?.divisions?.length > 0) {
        assignments.divisions.forEach((division, index) => {
          console.log(`      ${index + 1}. ${division.nama} (${division.kode}) - Estate: ${division.estate?.nama}`);
        });
      }

      console.log(`   Companies: ${assignments?.companies?.length || 0}`);
      if (assignments?.companies?.length > 0) {
        assignments.companies.forEach((company, index) => {
          console.log(`      ${index + 1}. ${company.nama}`);
        });
      }
    } else {
      console.log('❌ No data returned from GraphQL query');
    }

    // Step 3: Test from frontend browser simulation
    console.log('\n🌐 Step 3: Simulating frontend browser request...');

    const frontendSimulationResponse = await fetch(graphqlUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        'Origin': 'http://localhost:3000',
        'Referer': 'http://localhost:3000/profile',
        'Cookie': loginResponse.headers.get('set-cookie') || ''
      },
      credentials: 'include',
      body: JSON.stringify({
        query: assignmentsQuery
      })
    });

    console.log('📨 Frontend Simulation Response Status:', frontendSimulationResponse.status);

    const frontendData = await frontendSimulationResponse.json();

    if (frontendData.errors) {
      console.log('❌ Frontend simulation errors:', JSON.stringify(frontendData.errors, null, 2));
    } else if (frontendData.data) {
      console.log('✅ Frontend simulation successful!');
      console.log('   This confirms the GraphQL query should work from the frontend');
    }

    console.log('\n📊 SUMMARY:');
    console.log(`   ✅ MANDOR login: Success`);
    console.log(`   ${assignmentsData.data ? '✅' : '❌'} myAssignments query: ${assignmentsData.data ? 'Success' : 'Failed'}`);
    console.log(`   ${frontendData.data ? '✅' : '❌'} Frontend simulation: ${frontendData.data ? 'Success' : 'Failed'}`);

    if (assignmentsData.data && frontendData.data) {
      console.log('\n🎉 All GraphQL queries are working correctly!');
      console.log('   The issue must be in the frontend React component or Apollo Client setup.');
    }

  } catch (error) {
    console.error('\n❌ Test failed:', error.message);
  }
};

// Run the test
testFrontendAssignments().catch(console.error);