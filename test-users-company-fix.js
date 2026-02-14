#!/usr/bin/env node

/**
 * Test script to verify that users query now returns company data properly
 */

const fetch = require('node-fetch');

const GRAPHQL_URL = 'http://localhost:8080/query';

// Test query for users with company field
const USERS_QUERY = `
  query GetUsersWithCompany {
    users {
      id
      username
      nama
      role
      companyId
      company {
        id
        nama
      }
    }
  }
`;

async function testUsersQuery() {
  try {
    console.log('🔍 Testing users query with company field...');

    // First, login to get auth token
    console.log('🔐 Logging in...');
    const loginMutation = `
      mutation {
        webLogin(input: {
          identifier: "super-admin@agrinova.com"
          password: "admin123"
        }) {
          success
          user {
            id
            username
            role
          }
        }
      }
    `;

    const loginResponse = await fetch(GRAPHQL_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ query: loginMutation }),
      credentials: 'include',
    });

    const loginData = await loginResponse.json();

    if (!loginResponse.ok || loginData.errors) {
      console.error('❌ Login failed:', loginData.errors || loginData);
      return;
    }

    console.log('✅ Login successful');

    // Extract cookies from login response
    const cookies = loginResponse.headers.get('set-cookie') || '';
    console.log('🍪 Got cookies:', cookies ? 'Yes' : 'No');

    // Now test the users query
    console.log('📋 Testing users query...');
    const usersResponse = await fetch(GRAPHQL_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Cookie': cookies,
      },
      body: JSON.stringify({ query: USERS_QUERY }),
      credentials: 'include',
    });

    const usersData = await usersResponse.json();

    if (!usersResponse.ok) {
      console.error('❌ Users query failed:', usersResponse.status, usersResponse.statusText);
      console.error('Response:', usersData);
      return;
    }

    if (usersData.errors) {
      console.error('❌ GraphQL errors in users query:');
      usersData.errors.forEach((error, index) => {
        console.error(`  ${index + 1}. ${error.message}`);
        if (error.path) {
          console.error(`     Path: ${error.path.join('.')}`);
        }
      });
      return;
    }

    console.log('✅ Users query successful!');

    const users = usersData.data?.users || [];
    console.log(`📊 Found ${users.length} users`);

    if (users.length > 0) {
      console.log('\n🔍 Sample users with company data:');
      users.slice(0, 3).forEach((user, index) => {
        console.log(`  ${index + 1}. ${user.username} (${user.role})`);
        console.log(`     Company ID: ${user.companyId}`);
        if (user.company) {
          console.log(`     Company Name: ${user.company.nama}`);
        } else {
          console.log(`     Company Name: ❌ NULL - This indicates the fix didn't work`);
        }
      });
    }

    // Check if all users have company data
    const usersWithoutCompany = users.filter(user => !user.company);
    if (usersWithoutCompany.length > 0) {
      console.log(`\n⚠️  Warning: ${usersWithoutCompany.length} users still have null company data`);
    } else {
      console.log('\n✅ All users have valid company data!');
    }

  } catch (error) {
    console.error('❌ Test failed with error:', error.message);
    console.error(error.stack);
  }
}

// Run the test
testUsersQuery();