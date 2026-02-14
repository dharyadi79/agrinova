const axios = require('axios');

const GRAPHQL_ENDPOINT = 'http://localhost:8080/query';

const MOBILE_LOGIN_MUTATION = `
  mutation MobileLogin($input: MobileLoginInput!) {
    mobileLogin(input: $input) {
      accessToken
      refreshToken
      user {
        id
        username
        role
      }
    }
  }
`;

const MANDOR_EMPLOYEES_QUERY = `
  query MandorEmployees($divisionId: ID) {
    mandorEmployees(divisionId: $divisionId) {
      id
      nik
      name
      role
      companyId
      photoUrl
      isActive
      createdAt
      updatedAt
    }
  }
`;

const MANDOR_BLOCKS_QUERY = `
  query MandorBlocks($divisionId: ID) {
    mandorBlocks(divisionId: $divisionId) {
      id
      blockCode
      name
      luasHa
      cropType
      plantingYear
      divisionId
      createdAt
      updatedAt
    }
  }
`;

async function runTest() {
  try {
    console.log('1. Logging in as mandor...');
    const loginResponse = await axios.post(GRAPHQL_ENDPOINT, {
      query: MOBILE_LOGIN_MUTATION,
      variables: {
        input: {
          username: 'mandor',
          password: 'demo123',
          deviceId: 'test-device-id',
          fcmToken: 'test-fcm-token'
        }
      }
    });

    if (loginResponse.data.errors) {
      console.error('Login failed:', JSON.stringify(loginResponse.data.errors, null, 2));
      return;
    }

    const { accessToken, user } = loginResponse.data.data.mobileLogin;
    console.log(`Logged in as ${user.username} (${user.role})`);
    console.log(`Access Token: ${accessToken.substring(0, 20)}...`);

    const headers = {
      'Authorization': `Bearer ${accessToken}`,
      'Content-Type': 'application/json'
    };

    console.log('\n2. Testing mandorEmployees query...');
    try {
      const empResponse = await axios.post(GRAPHQL_ENDPOINT, {
        query: MANDOR_EMPLOYEES_QUERY,
        variables: {}
      }, { headers });

      if (empResponse.data.errors) {
        console.error('mandorEmployees failed:', JSON.stringify(empResponse.data.errors, null, 2));
      } else {
        const employees = empResponse.data.data.mandorEmployees;
        console.log(`Success! Retrieved ${employees.length} employees.`);
        if (employees.length > 0) {
          console.log('Sample employee:', employees[0].name);
        }
      }
    } catch (e) {
      console.error('Error executing mandorEmployees:', e.message);
    }

    console.log('\n3. Testing mandorBlocks query...');
    try {
      const blocksResponse = await axios.post(GRAPHQL_ENDPOINT, {
        query: MANDOR_BLOCKS_QUERY,
        variables: {}
      }, { headers });

      if (blocksResponse.data.errors) {
        console.error('mandorBlocks failed:', JSON.stringify(blocksResponse.data.errors, null, 2));
      } else {
        const blocks = blocksResponse.data.data.mandorBlocks;
        console.log(`Success! Retrieved ${blocks.length} blocks.`);
        if (blocks.length > 0) {
          console.log('Sample block:', blocks[0].name);
        }
      }
    } catch (e) {
      console.error('Error executing mandorBlocks:', e.message);
    }

  } catch (error) {
    console.error('Test execution error:', error.message);
    if (error.response) {
      console.error('Response status:', error.response.status);
      console.error('Response data:', error.response.data);
    }
  }
}

runTest();
