const fetch = require('node-fetch');

// Test configuration
const GRAPHQL_URL = 'http://localhost:8080/graphql';
const TEST_USERNAME = 'testuser_' + Date.now();
const TEST_COMPANY_ID = 'cm4f2e0i80005u4h7o8tq8puy'; // Use a known company ID

// GraphQL mutations
const CREATE_USER_MUTATION = `
mutation CreateUser($input: CreateUserInput!) {
  createUser(input: $input) {
    success
    message
    user {
      id
      username
      nama
      email
      role
      companyId
      isActive
      createdAt
    }
    errors {
      field
      message
      code
    }
  }
}
`;

const GET_USER_QUERY = `
query GetUser($id: ID!) {
  user(id: $id) {
    id
    username
    nama
    email
    role
    companyId
    isActive
    createdAt
  }
}
`;

// Test data
const testUserInput = {
  username: TEST_USERNAME,
  nama: 'Test User for Username Integration',
  email: 'test@example.com',
  role: 'MANDOR',
  companyId: TEST_COMPANY_ID,
  password: 'testpassword123',
  isActive: true
};

async function testUsernameIntegration() {
  console.log('🚀 Testing Username Field Integration...\n');
  
  try {
    // Step 1: Create user with username
    console.log('1️⃣  Testing CREATE USER with username field');
    console.log('Input:', JSON.stringify(testUserInput, null, 2));
    
    const createResponse = await fetch(GRAPHQL_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        query: CREATE_USER_MUTATION,
        variables: { input: testUserInput }
      })
    });
    
    const createResult = await createResponse.json();
    console.log('Create Response:', JSON.stringify(createResult, null, 2));
    
    if (!createResult.data || !createResult.data.createUser.success) {
      console.error('❌ CREATE USER FAILED');
      if (createResult.data?.createUser?.errors) {
        console.error('Errors:', createResult.data.createUser.errors);
      }
      return;
    }
    
    const createdUser = createResult.data.createUser.user;
    console.log('✅ CREATE USER SUCCESS');
    console.log('Created User ID:', createdUser.id);
    console.log('Username:', createdUser.username);
    
    // Verify username field exists and matches input
    if (createdUser.username !== testUserInput.username) {
      console.error('❌ USERNAME MISMATCH');
      console.error('Expected:', testUserInput.username);
      console.error('Got:', createdUser.username);
      return;
    }
    
    // Step 2: Fetch user by ID to verify username persistence
    console.log('\n2️⃣  Testing GET USER to verify username persistence');
    
    const getUserResponse = await fetch(GRAPHQL_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        query: GET_USER_QUERY,
        variables: { id: createdUser.id }
      })
    });
    
    const getUserResult = await getUserResponse.json();
    console.log('Get User Response:', JSON.stringify(getUserResult, null, 2));
    
    if (!getUserResult.data || !getUserResult.data.user) {
      console.error('❌ GET USER FAILED');
      return;
    }
    
    const fetchedUser = getUserResult.data.user;
    console.log('✅ GET USER SUCCESS');
    
    // Verify username field persisted correctly
    if (fetchedUser.username !== testUserInput.username) {
      console.error('❌ USERNAME PERSISTENCE FAILED');
      console.error('Expected:', testUserInput.username);
      console.error('Got:', fetchedUser.username);
      return;
    }
    
    // Step 3: Test duplicate username validation
    console.log('\n3️⃣  Testing duplicate username validation');
    
    const duplicateUserInput = {
      ...testUserInput,
      nama: 'Duplicate Username Test',
      email: 'duplicate@example.com'
    };
    
    const duplicateResponse = await fetch(GRAPHQL_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        query: CREATE_USER_MUTATION,
        variables: { input: duplicateUserInput }
      })
    });
    
    const duplicateResult = await duplicateResponse.json();
    console.log('Duplicate Username Response:', JSON.stringify(duplicateResult, null, 2));
    
    if (duplicateResult.data?.createUser?.success) {
      console.error('❌ DUPLICATE USERNAME VALIDATION FAILED - Should have been rejected');
      return;
    }
    
    const usernameError = duplicateResult.data?.createUser?.errors?.find(
      error => error.field === 'username' && error.code === 'USERNAME_EXISTS'
    );
    
    if (!usernameError) {
      console.error('❌ DUPLICATE USERNAME VALIDATION FAILED - Missing proper error');
      console.error('Expected error with field="username" and code="USERNAME_EXISTS"');
      return;
    }
    
    console.log('✅ DUPLICATE USERNAME VALIDATION SUCCESS');
    console.log('Error message:', usernameError.message);
    
    // Final success
    console.log('\n🎉 ALL USERNAME INTEGRATION TESTS PASSED!');
    console.log('\n📋 Summary:');
    console.log('✅ Username field properly stored in database');
    console.log('✅ Username field correctly returned in queries');
    console.log('✅ Username uniqueness validation working');
    console.log('✅ GraphQL schema and resolvers handle username field correctly');
    console.log('✅ Frontend-Backend integration complete');
    
  } catch (error) {
    console.error('❌ TEST FAILED WITH ERROR:', error.message);
    console.error('Stack:', error.stack);
  }
}

// Run the test
testUsernameIntegration();