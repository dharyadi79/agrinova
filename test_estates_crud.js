// Test CRUD operations for estates
const fetch = require('node-fetch');

const GRAPHQL_URL = 'http://localhost:8080/graphql';

// Test queries
const QUERIES = {
    // Get estates (should work with existing data)
    GET_ESTATES: `
      query {
        estates {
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
      }
    `,

    // Delete estate
    DELETE_ESTATE: `
      mutation DeleteEstate($id: ID!) {
        deleteEstate(id: $id)
      }
    `
  };

async function testGraphQLQuery(query, variables = {}) {
  try {
    const response = await fetch(GRAPHQL_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        // Add authentication if needed
        // 'Cookie': 'your_session_cookie_here'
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
  console.log('🧪 Testing Estates CRUD Operations...\n');

  // 1. Test GET estates (should work)
  console.log('1️⃣ Testing GET estates...');
  const estatesResult = await testGraphQLQuery(QUERIES.GET_ESTATES);
  if (estatesResult.errors) {
    console.log('❌ GET estates failed:', estatesResult.errors);
  } else {
    console.log('✅ GET estates successful!');
    console.log(`Found ${estatesResult.data?.estates?.length || 0} estates`);
  }

  console.log('\n' + '='.repeat(50) + '\n');

  // 2. Test GET estates by company (new functionality)
  console.log('2️⃣ Testing GET estates by company...');
  const companyResult = await testGraphQLQuery(QUERIES.GET_ESTATES_BY_COMPANY, {
    companyId: '01234567-89ab-cdef-0123-456789abcdef' // Company ID from logs
  });
  if (companyResult.errors) {
    console.log('❌ GET estates by company failed:', companyResult.errors);
  } else {
    console.log('✅ GET estates by company successful!');
    console.log(`Found ${companyResult.data?.estatesByCompany?.length || 0} estates for company`);
  }

  console.log('\n' + '='.repeat(50) + '\n');

  // 3. Test CREATE estate (new functionality)
  console.log('3️⃣ Testing CREATE estate...');
  const createResult = await testGraphQLQuery(QUERIES.CREATE_ESTATE, {
    input: {
      code: "TEST001",
      name: "Test Estate for CRUD",
      description: "This is a test estate created via GraphQL",
      location: "Test Location",
      areaHa: 1500.0,
      companyId: "01234567-89ab-cdef-0123-456789abcdef",
      isActive: true
    }
  });

  if (createResult.errors) {
    console.log('❌ CREATE estate failed:', createResult.errors);
  } else {
    console.log('✅ CREATE estate successful!');
    console.log('Created estate:', createResult.data?.createEstate?.name);

    // If creation was successful, test UPDATE
    if (createResult.data?.createEstate?.id) {
      console.log('\n' + '='.repeat(50) + '\n');

      // 4. Test UPDATE estate
      console.log('4️⃣ Testing UPDATE estate...');
      const updateResult = await testGraphQLQuery(QUERIES.UPDATE_ESTATE, {
        id: createResult.data.createEstate.id,
        input: {
          name: "Updated Test Estate",
          description: "This estate has been updated via GraphQL",
          isActive: true
        }
      });

      if (updateResult.errors) {
        console.log('❌ UPDATE estate failed:', updateResult.errors);
      } else {
        console.log('✅ UPDATE estate successful!');
        console.log('Updated estate name:', updateResult.data?.updateEstate?.name);
      }
    }
  }

  console.log('\n🏁 CRUD Testing Complete!');
}

main().catch(console.error);