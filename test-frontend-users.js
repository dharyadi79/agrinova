#!/usr/bin/env node

const { ApolloClient, InMemoryCache, createHttpLink, gql } = require('@apollo/client');

// Create Apollo Client instance (without authentication for this test)
const httpLink = createHttpLink({
  uri: 'http://localhost:8080/graphql',
  credentials: 'include', // Include cookies for authentication
});

const client = new ApolloClient({
  link: httpLink,
  cache: new InMemoryCache(),
});

// GraphQL query to fetch users
const GET_USERS = gql`
  query GetUsers($limit: Int, $offset: Int) {
    users(limit: $limit, offset: $offset) {
      users {
        id
        username
        nama
        role
        isActive
      }
      totalCount
      hasNextPage
      pageInfo {
        currentPage
        totalPages
        hasNextPage
        hasPreviousPage
      }
    }
  }
`;

// Test function
async function testUsersQuery() {
  console.log('🧪 Testing GraphQL Users Query...\n');

  try {
    // First, try to login to get authentication
    const LOGIN_MUTATION = gql`
      mutation WebLogin($input: WebLoginInput!) {
        webLogin(input: $input) {
          success
          user {
            id
            username
            nama
            role
          }
          message
        }
      }
    `;

    console.log('🔐 Attempting login...');
    const loginResult = await client.mutate({
      mutation: LOGIN_MUTATION,
      variables: {
        input: {
          identifier: 'superadmin',
          password: 'demo123'
        }
      }
    });

    console.log('✅ Login successful:', loginResult.data.webLogin);
    console.log('');

    // Now try to fetch users
    console.log('👥 Fetching users...');
    const result = await client.query({
      query: GET_USERS,
      variables: {
        limit: 10,
        offset: 0
      },
      fetchPolicy: 'network-only'
    });

    console.log('✅ Users query successful!');
    console.log('📊 Total Count:', result.data.users.totalCount);
    console.log('🔄 Has Next Page:', result.data.users.hasNextPage);
    console.log('👤 Users found:', result.data.users.users.length);
    console.log('');
    console.log('📋 User List:');
    result.data.users.users.forEach(user => {
      console.log(`  - ${user.nama} (${user.username}) - ${user.role} - ${user.isActive ? 'Active' : 'Inactive'}`);
    });

    console.log('\n🎉 Frontend GraphQL integration test PASSED!');
    console.log('✅ The "Cannot read properties of undefined (reading \'users\')" error has been fixed!');

  } catch (error) {
    console.error('❌ Test failed:', error.message);
    if (error.graphQLErrors) {
      console.error('GraphQL Errors:', error.graphQLErrors);
    }
    if (error.networkError) {
      console.error('Network Error:', error.networkError);
    }
    process.exit(1);
  }
}

// Run the test
testUsersQuery();