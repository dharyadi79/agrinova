#!/usr/bin/env node

/**
 * Test script to verify Satpam login response only contains companies
 * (no estates or divisions)
 */

const API_URL = 'http://localhost:8080/graphql';

// GraphQL mutation for login
const LOGIN_MUTATION = `
mutation Login($input: LoginInput!) {
  login(input: $input) {
    accessToken
    refreshToken
    tokenType
    user {
      id
      username
      nama
      role
      companyID
    }
    assignments {
      companies {
        id
        nama
      }
      estates {
        id
        nama
      }
      divisions {
        id
        nama
      }
    }
  }
}
`;

async function testSatpamLogin() {
  console.log('🔍 Testing Satpam login response assignments...\n');

  // Test with a Satpam user
  const loginInput = {
    identifier: "satpam1", // Assuming satpam1 exists
    password: "password123",
    platform: "WEB"
  };

  try {
    const response = await fetch(API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        query: LOGIN_MUTATION,
        variables: { input: loginInput }
      })
    });

    const result = await response.json();

    if (result.errors) {
      console.error('❌ GraphQL Errors:', result.errors);
      return false;
    }

    if (!result.data || !result.data.login) {
      console.error('❌ No login data returned');
      return false;
    }

    const loginData = result.data.login;
    console.log('✅ Login successful for user:', loginData.user.username);
    console.log('🏷️  User role:', loginData.user.role);
    console.log('🏢 Company ID:', loginData.user.companyID);

    // Check assignments structure
    const assignments = loginData.assignments;
    
    console.log('\n📊 Assignment Analysis:');
    console.log('Companies count:', assignments.companies?.length || 0);
    console.log('Estates count:', assignments.estates?.length || 0);
    console.log('Divisions count:', assignments.divisions?.length || 0);

    // Verify Satpam role behavior
    if (loginData.user.role === 'SATPAM') {
      console.log('\n🎯 SATPAM Role Verification:');
      
      // Should have companies
      if (assignments.companies && assignments.companies.length > 0) {
        console.log('✅ Companies present:', assignments.companies.map(c => c.nama).join(', '));
      } else {
        console.log('⚠️  No companies found');
      }

      // Should NOT have estates
      if (!assignments.estates || assignments.estates.length === 0) {
        console.log('✅ Estates correctly filtered (empty)');
      } else {
        console.log('❌ Estates should be empty for Satpam but found:', assignments.estates.length);
        return false;
      }

      // Should NOT have divisions
      if (!assignments.divisions || assignments.divisions.length === 0) {
        console.log('✅ Divisions correctly filtered (empty)');
      } else {
        console.log('❌ Divisions should be empty for Satpam but found:', assignments.divisions.length);
        return false;
      }

      console.log('\n🎉 SATPAM login response filtering works correctly!');
      return true;

    } else {
      console.log('⚠️  User is not SATPAM role, this test is for SATPAM only');
      return false;
    }

  } catch (error) {
    console.error('❌ Test failed with error:', error.message);
    return false;
  }
}

// Test with different Satpam users if available
async function runAllTests() {
  console.log('🧪 Testing Satpam Login Response Filter\n');
  console.log('=' .repeat(50));
  
  const testUsers = ['satpam1', 'satpam2']; // Try multiple if available
  let allPassed = true;

  for (const username of testUsers) {
    console.log(`\n🧪 Testing user: ${username}`);
    console.log('-'.repeat(30));
    
    const loginInput = {
      identifier: username,
      password: "password123",
      platform: "WEB"
    };

    try {
      const response = await fetch(API_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          query: LOGIN_MUTATION,
          variables: { input: loginInput }
        })
      });

      const result = await response.json();

      if (result.errors) {
        console.log(`⚠️  User ${username} not found or login failed`);
        continue;
      }

      const loginData = result.data.login;
      
      if (loginData.user.role === 'SATPAM') {
        const assignments = loginData.assignments;
        
        const hasCompanies = assignments.companies && assignments.companies.length > 0;
        const hasNoEstates = !assignments.estates || assignments.estates.length === 0;
        const hasNoDivisions = !assignments.divisions || assignments.divisions.length === 0;

        if (hasCompanies && hasNoEstates && hasNoDivisions) {
          console.log(`✅ ${username}: PASS (companies only)`);
        } else {
          console.log(`❌ ${username}: FAIL`);
          console.log(`   Companies: ${assignments.companies?.length || 0}`);
          console.log(`   Estates: ${assignments.estates?.length || 0}`);
          console.log(`   Divisions: ${assignments.divisions?.length || 0}`);
          allPassed = false;
        }
      } else {
        console.log(`⚠️  ${username} is not SATPAM role: ${loginData.user.role}`);
      }
    } catch (error) {
      console.log(`❌ Error testing ${username}:`, error.message);
      allPassed = false;
    }
  }

  console.log('\n' + '='.repeat(50));
  if (allPassed) {
    console.log('🎉 All SATPAM login response tests passed!');
    console.log('✅ Estates and divisions are correctly filtered for Satpam users');
  } else {
    console.log('❌ Some tests failed - check implementation');
  }
}

// Run the tests
if (require.main === module) {
  runAllTests().catch(console.error);
}

module.exports = { testSatpamLogin, runAllTests };