// Test companies GraphQL queries
const fetch = require('node-fetch');

const GRAPHQL_URL = 'http://localhost:8080/graphql';

// Test companies query
async function testCompaniesQuery() {
  console.log('🧪 Testing Companies GraphQL Query...');
  
  try {
    const response = await fetch(GRAPHQL_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        query: `
          query GetCompanies {
            companies {
              id
              nama
              alamat
              telepon
              status
              users {
                id
                username
              }
              estates {
                id
                nama
              }
              createdAt
              updatedAt
            }
          }
        `
      })
    });

    const data = await response.json();
    
    if (data.errors) {
      console.error('❌ GraphQL Errors:', data.errors);
      return;
    }

    console.log('✅ Companies Query Success!');
    console.log(`📊 Found ${data.data.companies?.length || 0} companies:`);
    
    if (data.data.companies) {
      data.data.companies.forEach((company, index) => {
        console.log(`\n${index + 1}. ${company.nama}`);
        console.log(`   ID: ${company.id}`);
        console.log(`   Status: ${company.status}`);
        console.log(`   Users: ${company.users.length}`);
        console.log(`   Estates: ${company.estates.length}`);
        if (company.alamat) console.log(`   Address: ${company.alamat}`);
        if (company.telepon) console.log(`   Phone: ${company.telepon}`);
      });
    }

  } catch (error) {
    console.error('❌ Network Error:', error.message);
  }
}

// Test create company mutation
async function testCreateCompany() {
  console.log('\n🧪 Testing Create Company Mutation...');
  
  try {
    const response = await fetch(GRAPHQL_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        query: `
          mutation CreateCompany($input: CreateCompanyInput!) {
            createCompany(input: $input) {
              id
              nama
              alamat
              telepon
              status
              createdAt
            }
          }
        `,
        variables: {
          input: {
            nama: 'Test Company ' + Date.now(),
            alamat: 'Test Address',
            telepon: '+62123456789'
          }
        }
      })
    });

    const data = await response.json();
    
    if (data.errors) {
      console.error('❌ Create Company Errors:', data.errors);
      return null;
    }

    console.log('✅ Create Company Success!');
    console.log('📝 Created Company:', data.data.createCompany);
    return data.data.createCompany;

  } catch (error) {
    console.error('❌ Create Company Network Error:', error.message);
    return null;
  }
}

// Test health endpoint
async function testHealthEndpoint() {
  console.log('\n🏥 Testing Health Endpoint...');
  
  try {
    const response = await fetch('http://localhost:8080/health');
    const text = await response.text();
    console.log('✅ Health Check:', response.status, text);
  } catch (error) {
    console.error('❌ Health Check Error:', error.message);
  }
}

// Run all tests
async function runTests() {
  console.log('🚀 Starting GraphQL Companies Test Suite...\n');
  
  await testHealthEndpoint();
  await testCompaniesQuery();
  await testCreateCompany();
  
  console.log('\n✨ Test Suite Complete!');
  console.log('\n📋 Next Steps:');
  console.log('1. Visit http://localhost:3000/dashboard/companies');
  console.log('2. Login as Super Admin or Company Admin');
  console.log('3. Test CRUD operations in the UI');
}

runTests().catch(console.error);