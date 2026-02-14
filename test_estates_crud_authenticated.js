// Test CRUD operations for estates with authentication
const fetch = require('node-fetch');

const GRAPHQL_URL = 'http://localhost:8080/graphql';

// Test with Company Admin role
const COMPANY_ADMIN_CREDS = {
  username: 'companyadmin',
  password: 'demo123'
};

// Test queries
const QUERIES = {
  // Login query
  LOGIN: `
    mutation WebLogin($input: WebLoginInput!) {
      webLogin(input: $input) {
        success
        user {
          id
          username
          role
          companyId
        }
        companies {
          id
          nama
        }
        message
        sessionId
      }
    }
  `,

  // Get estates by company (new functionality)
  GET_ESTATES_BY_COMPANY: `
    query GetEstatesByCompany($companyId: ID!) {
      estatesByCompany(companyId: $companyId) {
        id
        code
        name
        description
        location
        areaHa
        area
        isActive
        companyId
        createdAt
        updatedAt
      }
    }
  `,

  // Create estate (new functionality with new fields)
  CREATE_ESTATE: `
    mutation CreateEstate($input: CreateEstateInput!) {
      createEstate(input: $input) {
        id
        code
        name
        description
        location
        areaHa
        area
        isActive
        companyId
        createdAt
        updatedAt
      }
    }
  `,

  // Update estate (new signature)
  UPDATE_ESTATE: `
    mutation UpdateEstate($id: ID!, $input: UpdateEstateInput!) {
      updateEstate(id: $id, input: $input) {
        id
        code
        name
        description
        location
        areaHa
        area
        isActive
        companyId
        createdAt
        updatedAt
      }
    `,

  // Delete estate
  DELETE_ESTATE: `
    mutation DeleteEstate($id: ID!) {
      deleteEstate(id: $id)
    }
  `
  };

async function testGraphQLQuery(query, variables = {}, cookies = '') {
  try {
    const response = await fetch(GRAPHQL_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Cookie': cookies
      },
      body: JSON.stringify({
        query,
        variables
      })
    });

    const data = await response.json();
    console.log('Response:', JSON.stringify(data, null, 2));
    return data;
  } catch (error) {
    console.error('GraphQL Error:', error);
    return { errors: [error.message] };
  }
}

async function main() {
  console.log('🔐 Testing Estates CRUD Operations with Company Admin...\n');

  // 1. Login to get session
  console.log('1️⃣ Logging in as Company Admin...');
  const loginResult = await testGraphQLQuery(QUERIES.LOGIN, {
    input: {
      identifier: COMPANY_ADMIN_CREDS.username,
      password: COMPANY_ADMIN_CREDS.password
    }
  });

  if (loginResult.errors) {
    console.log('❌ Login failed:', loginResult.errors);
    return;
  }

  if (!loginResult.data?.webLogin?.success || !loginResult.data?.webLogin?.user) {
    console.log('❌ Login failed: No user data received');
    return;
  }

  console.log('✅ Login successful!');
  console.log('User:', loginResult.data.webLogin.user.username);
  console.log('Role:', loginResult.data.webLogin.user.role);
  console.log('Company ID:', loginResult.data.webLogin.user.companyId);
  console.log('Session ID:', loginResult.data.webLogin.sessionId);

  // For web login, use session ID for authentication
  const sessionId = loginResult.data.webLogin.sessionId;
  const cookies = `sessionId=${sessionId}`;
  console.log('Using cookies for authentication');

  console.log('\n' + '='.repeat(50) + '\n');

  // 2. Test GET estates by company (new functionality)
  console.log('2️⃣ Testing GET estates by company...');
  const companyResult = await testGraphQLQuery(QUERIES.GET_ESTATES_BY_COMPANY, {
    companyId: loginResult.data.webLogin.user.companyId
  }, cookies);

  if (companyResult.errors) {
    console.log('❌ GET estates by company failed:', companyResult.errors);
  } else {
    console.log('✅ GET estates by company successful!');
    console.log(`Found ${companyResult.data?.estatesByCompany?.length || 0} estates for company`);

    if (companyResult.data?.estatesByCompany?.length > 0) {
      console.log('Sample estate:', companyResult.data.estatesByCompany[0]);
    }
  }

  console.log('\n' + '='.repeat(50) + '\n');

  // 3. Test CREATE estate (new functionality)
  console.log('3️⃣ Testing CREATE estate...');
  const createResult = await testGraphQLQuery(QUERIES.CREATE_ESTATE, {
    input: {
      code: "COMP001",
      name: "Company Admin Test Estate",
      description: "This is a test estate created by Company Admin",
      location: "Company Admin Test Location",
      areaHa: 1200.0,
      companyId: loginResult.data.webLogin.user.companyId,
      isActive: true
    }
  }, cookies);

  if (createResult.errors) {
    console.log('❌ CREATE estate failed:', createResult.errors);
  } else {
    console.log('✅ CREATE estate successful!');
    console.log('Created estate:', createResult.data?.createEstate?.name);
    console.log('Estate ID:', createResult.data?.createEstate?.id);

    // If creation was successful, test UPDATE
    if (createResult.data?.createEstate?.id) {
      console.log('\n' + '='.repeat(50) + '\n');

      // 4. Test UPDATE estate
      console.log('4️⃣ Testing UPDATE estate...');
      const updateResult = await testGraphQLQuery(QUERIES.UPDATE_ESTATE, {
        id: createResult.data.createEstate.id,
        input: {
          name: "Updated Company Admin Test Estate",
          description: "This estate has been updated by Company Admin",
          location: "Updated Company Admin Test Location",
          isActive: true
        }
      }, cookies);

      if (updateResult.errors) {
        console.log('❌ UPDATE estate failed:', updateResult.errors);
      } else {
        console.log('✅ UPDATE estate successful!');
        console.log('Updated estate name:', updateResult.data?.updateEstate?.name);
      }
    }
  }

  console.log('\n🏁 Company Admin CRUD Testing Complete!');
}

main().catch(console.error);