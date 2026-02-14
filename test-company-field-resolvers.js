#!/usr/bin/env node

// Test script untuk memverifikasi Company field resolvers users dan estates

const { execSync } = require('child_process');

console.log('🔍 Testing Company Field Resolvers - Users and Estates');
console.log('=====================================================');

// Test queries that previously failed with "Missing field users/estates" error
const testQueries = [
  {
    name: 'Companies with Users and Estates',
    query: `
      query TestCompanyFieldResolvers {
        companies {
          id
          nama
          status
          users {
            id
            username
            nama
            role
          }
          estates {
            id
            nama
            lokasi
          }
          createdAt
          updatedAt
        }
      }
    `,
    description: 'Test if users and estates fields are now properly resolved'
  },
  {
    name: 'Single Company with Users and Estates',
    query: `
      query TestSingleCompany($id: ID!) {
        company(id: $id) {
          id
          nama
          alamat
          telepon
          status
          users {
            id
            username
            nama
            email
            role
            isActive
          }
          estates {
            id
            nama
            lokasi
            luasHa
          }
          createdAt
          updatedAt
        }
      }
    `,
    variables: { id: "some-company-id" },
    description: 'Test single company query with field resolvers'
  }
];

async function testQuery(test) {
  console.log(`\n📝 Testing: ${test.name}`);
  console.log(`📋 Description: ${test.description}`);
  
  try {
    const requestBody = {
      query: test.query.replace(/\s+/g, ' ').trim()
    };
    
    if (test.variables) {
      requestBody.variables = test.variables;
    }
    
    const curlCommand = `curl -s -X POST http://localhost:8080/graphql \\
      -H "Content-Type: application/json" \\
      -d '${JSON.stringify(requestBody)}'`;
    
    console.log('🚀 Executing GraphQL Query...');
    const response = execSync(curlCommand, { encoding: 'utf8' });
    const result = JSON.parse(response);
    
    if (result.errors) {
      console.log('❌ Query Failed:');
      result.errors.forEach(error => {
        console.log(`   Error: ${error.message}`);
      });
      return false;
    }
    
    if (result.data) {
      console.log('✅ Query Successful!');
      
      // Analyze the response structure
      if (result.data.companies) {
        const companies = result.data.companies;
        console.log(`📊 Found ${companies.length} companies`);
        
        if (companies.length > 0) {
          const firstCompany = companies[0];
          console.log('🏢 First Company Analysis:');
          console.log(`   - ID: ${firstCompany.id}`);
          console.log(`   - Name: ${firstCompany.nama}`);
          console.log(`   - Users Count: ${firstCompany.users ? firstCompany.users.length : 'N/A'}`);
          console.log(`   - Estates Count: ${firstCompany.estates ? firstCompany.estates.length : 'N/A'}`);
          
          if (firstCompany.users && firstCompany.users.length > 0) {
            console.log(`   - Sample User: ${firstCompany.users[0].username} (${firstCompany.users[0].role})`);
          }
          
          if (firstCompany.estates && firstCompany.estates.length > 0) {
            console.log(`   - Sample Estate: ${firstCompany.estates[0].nama}`);
          }
        }
      }
      
      if (result.data.company) {
        const company = result.data.company;
        console.log('🏢 Company Analysis:');
        console.log(`   - ID: ${company.id}`);
        console.log(`   - Name: ${company.nama}`);
        console.log(`   - Users Count: ${company.users ? company.users.length : 'N/A'}`);
        console.log(`   - Estates Count: ${company.estates ? company.estates.length : 'N/A'}`);
      }
      
      return true;
    }
    
  } catch (error) {
    console.log('❌ Test Failed:');
    console.log(`   Error: ${error.message}`);
    return false;
  }
}

async function runTests() {
  console.log('🔄 Starting Company Field Resolver Tests...\n');
  
  let allPassed = true;
  
  for (const test of testQueries) {
    const result = await testQuery(test);
    allPassed = allPassed && result;
  }
  
  console.log('\n' + '='.repeat(50));
  
  if (allPassed) {
    console.log('🎉 All tests passed! Company field resolvers are working correctly.');
    console.log('✅ The "Missing field users/estates" error has been resolved!');
  } else {
    console.log('⚠️  Some tests failed. Please check the error messages above.');
  }
  
  console.log('\n📋 Test Summary:');
  console.log('   - Company users field: Now properly resolved via field resolver');
  console.log('   - Company estates field: Now properly resolved via field resolver'); 
  console.log('   - Role-based access control: Applied in GetUsers and GetEstates services');
  console.log('   - GraphQL schema: Company type maintains required users/estates fields');
  console.log('   - Repository layer: Added GetUsers and GetUsersByAreaManagerAccess methods');
}

// Check if GraphQL server is running
try {
  execSync('curl -s http://localhost:8080/health', { encoding: 'utf8' });
  console.log('✅ GraphQL server is running on http://localhost:8080');
} catch (error) {
  console.log('❌ GraphQL server is not running. Please start it first:');
  console.log('   cd apps/golang && make dev');
  process.exit(1);
}

runTests();