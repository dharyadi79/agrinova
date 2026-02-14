/**
 * Companies CRUD Debug Script
 * Test the company functionality for Agrinova system
 */

// Configuration
const BASE_URL = 'http://localhost:8080/graphql';
const CREDENTIALS = {
  identifier: 'superadmin',
  password: 'demo123'
};

// Global variables to store session cookies
let sessionCookies = '';

/**
 * Perform webLogin to get authentication cookies
 */
async function login() {
  console.log('🔐 Performing webLogin...');
  
  const response = await fetch(BASE_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      query: `
        mutation WebLogin($input: WebLoginInput!) {
          webLogin(input: $input) {
            success
            user {
              id
              username
              role
            }
            sessionId
            message
          }
        }
      `,
      variables: {
        input: CREDENTIALS
      }
    })
  });

  if (!response.ok) {
    throw new Error(`Login failed: ${response.status} ${response.statusText}`);
  }

  // Extract cookies from response
  const cookies = response.headers.get('set-cookie');
  if (cookies) {
    sessionCookies = cookies;
    console.log('🍪 Session cookies obtained');
  }

  const data = await response.json();
  
  if (data.errors) {
    throw new Error(`Login GraphQL errors: ${JSON.stringify(data.errors)}`);
  }

  console.log('✅ Login successful:', data.data.webLogin);
  return data.data.webLogin;
}

/**
 * Test GET_COMPANIES query
 */
async function testGetCompanies() {
  console.log('\n📋 Testing GET_COMPANIES query...');
  
  const response = await fetch(BASE_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Cookie': sessionCookies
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
    console.error('❌ GET_COMPANIES errors:', data.errors);
    return null;
  }

  console.log('✅ GET_COMPANIES successful');
  console.log(`📊 Found ${data.data.companies.length} companies:`);
  data.data.companies.forEach((company, index) => {
    console.log(`  ${index + 1}. ${company.nama} (${company.status}) - ${company.users.length} users, ${company.estates.length} estates`);
  });
  
  return data.data.companies;
}

/**
 * Test CREATE_COMPANY mutation
 */
async function testCreateCompany() {
  console.log('\n➕ Testing CREATE_COMPANY mutation...');
  
  const testCompany = {
    nama: `Test Company ${Date.now()}`,
    alamat: 'Test Address for CRUD testing',
    telepon: '+62-999-TEST-123',
    status: 'ACTIVE'
  };

  const response = await fetch(BASE_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Cookie': sessionCookies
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
            updatedAt
          }
        }
      `,
      variables: {
        input: testCompany
      }
    })
  });

  const data = await response.json();
  
  if (data.errors) {
    console.error('❌ CREATE_COMPANY errors:', data.errors);
    return null;
  }

  console.log('✅ CREATE_COMPANY successful');
  console.log('📝 Created company:', data.data.createCompany);
  
  return data.data.createCompany;
}

/**
 * Test UPDATE_COMPANY mutation
 */
async function testUpdateCompany(companyId) {
  console.log('\n✏️ Testing UPDATE_COMPANY mutation...');
  
  const updateData = {
    id: companyId,
    nama: `Updated Test Company ${Date.now()}`,
    alamat: 'Updated Address for CRUD testing',
    telepon: '+62-999-UPDATED-456',
    status: 'ACTIVE'
  };

  const response = await fetch(BASE_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Cookie': sessionCookies
    },
    body: JSON.stringify({
      query: `
        mutation UpdateCompany($input: UpdateCompanyInput!) {
          updateCompany(input: $input) {
            id
            nama
            alamat
            telepon
            status
            createdAt
            updatedAt
          }
        }
      `,
      variables: {
        input: updateData
      }
    })
  });

  const data = await response.json();
  
  if (data.errors) {
    console.error('❌ UPDATE_COMPANY errors:', data.errors);
    return null;
  }

  console.log('✅ UPDATE_COMPANY successful');
  console.log('📝 Updated company:', data.data.updateCompany);
  
  return data.data.updateCompany;
}

/**
 * Test DELETE_COMPANY mutation
 */
async function testDeleteCompany(companyId) {
  console.log('\n🗑️ Testing DELETE_COMPANY mutation...');
  
  const response = await fetch(BASE_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Cookie': sessionCookies
    },
    body: JSON.stringify({
      query: `
        mutation DeleteCompany($id: ID!) {
          deleteCompany(id: $id)
        }
      `,
      variables: {
        id: companyId
      }
    })
  });

  const data = await response.json();
  
  if (data.errors) {
    console.error('❌ DELETE_COMPANY errors:', data.errors);
    return false;
  }

  console.log('✅ DELETE_COMPANY successful');
  console.log('🗑️ Company deleted:', data.data.deleteCompany);
  
  return data.data.deleteCompany;
}

/**
 * Test GET_COMPANY query (single company)
 */
async function testGetCompany(companyId) {
  console.log('\n🔍 Testing GET_COMPANY query...');
  
  const response = await fetch(BASE_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Cookie': sessionCookies
    },
    body: JSON.stringify({
      query: `
        query GetCompany($id: ID!) {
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
            }
            estates {
              id
              nama
            }
            createdAt
            updatedAt
          }
        }
      `,
      variables: {
        id: companyId
      }
    })
  });

  const data = await response.json();
  
  if (data.errors) {
    console.error('❌ GET_COMPANY errors:', data.errors);
    return null;
  }

  console.log('✅ GET_COMPANY successful');
  console.log('📋 Company details:', data.data.company);
  
  return data.data.company;
}

/**
 * Run comprehensive CRUD tests
 */
async function runCompanyCRUDTests() {
  console.log('🚀 Starting Company CRUD Tests...\n');
  
  try {
    // Step 1: Login
    await login();
    
    // Step 2: Test Read (List all companies)
    const companies = await testGetCompanies();
    
    // Step 3: Test Create
    const createdCompany = await testCreateCompany();
    if (!createdCompany) {
      console.error('⚠️ Cannot continue tests - CREATE failed');
      return;
    }
    
    // Step 4: Test Read (Single company)
    await testGetCompany(createdCompany.id);
    
    // Step 5: Test Update
    const updatedCompany = await testUpdateCompany(createdCompany.id);
    if (!updatedCompany) {
      console.error('⚠️ UPDATE failed');
    }
    
    // Step 6: Test Delete
    const deleteSuccess = await testDeleteCompany(createdCompany.id);
    if (!deleteSuccess) {
      console.error('⚠️ DELETE failed');
    }
    
    // Step 7: Verify deletion with final list
    console.log('\n🔄 Final verification - listing companies after deletion...');
    await testGetCompanies();
    
    console.log('\n🎉 Company CRUD tests completed!');
    
  } catch (error) {
    console.error('💥 Test failed:', error.message);
    console.error('Stack:', error.stack);
  }
}

// Run the tests
runCompanyCRUDTests();