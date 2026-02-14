#!/usr/bin/env node

/**
 * Test script to reproduce and debug harvest approval GraphQL error
 * This script will test the complete flow: login -> create harvest -> approve harvest
 */

// Use built-in fetch for Node.js 18+
const fetch = global.fetch || require('node-fetch');

const API_URL = 'http://localhost:8080/graphql';

// GraphQL queries and mutations
const LOGIN_MUTATION = `
  mutation WebLogin($input: WebLoginInput!) {
    webLogin(input: $input) {
      success
      user {
        id
        username
        role
      }
      message
    }
  }
`;

const CREATE_HARVEST_MUTATION = `
  mutation CreateHarvestRecord($input: CreateHarvestRecordInput!) {
    createHarvestRecord(input: $input) {
      id
      status
      mandorId
      blockId
      beratTbs
      jumlahJanjang
      karyawan
    }
  }
`;

const APPROVE_HARVEST_MUTATION = `
  mutation ApproveHarvestRecord($input: ApproveHarvestInput!) {
    approveHarvestRecord(input: $input) {
      id
      status
      approvedBy
      approvedAt
    }
  }
`;

const GET_BLOCKS_QUERY = `
  query GetBlocks {
    blocks {
      id
      kodeBlok
      nama
    }
  }
`;

// Helper function to make GraphQL requests
async function graphqlRequest(query, variables = {}, authToken = null) {
  const headers = {
    'Content-Type': 'application/json',
  };
  
  if (authToken) {
    headers['Authorization'] = `Bearer ${authToken}`;
  }

  const response = await fetch(API_URL, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      query,
      variables,
    }),
  });

  const result = await response.json();
  
  console.log('GraphQL Response:', JSON.stringify(result, null, 2));
  
  if (result.errors) {
    console.error('GraphQL Errors:', result.errors);
    throw new Error(`GraphQL Error: ${JSON.stringify(result.errors)}`);
  }
  
  return result;
}

async function testHarvestApprovalFlow() {
  try {
    console.log('🚀 Starting harvest approval error test...\n');
    
    // Step 1: Login as Mandor to create harvest record
    console.log('1. Logging in as Mandor...');
    const mandorLogin = await graphqlRequest(LOGIN_MUTATION, {
      input: {
        identifier: 'mandor1',
        password: 'password123'
      }
    });
    
    if (!mandorLogin.data.webLogin.success) {
      throw new Error('Mandor login failed');
    }
    
    const mandorUserId = mandorLogin.data.webLogin.user.id;
    console.log(`✅ Mandor logged in successfully. User ID: ${mandorUserId}\n`);
    
    // Step 2: Get available blocks
    console.log('2. Getting available blocks...');
    const blocksResult = await graphqlRequest(GET_BLOCKS_QUERY);
    const blocks = blocksResult.data.blocks;
    
    if (!blocks || blocks.length === 0) {
      throw new Error('No blocks available');
    }
    
    const firstBlock = blocks[0];
    console.log(`✅ Found ${blocks.length} blocks. Using: ${firstBlock.kodeBlok} - ${firstBlock.nama}\n`);
    
    // Step 3: Create harvest record
    console.log('3. Creating harvest record...');
    const harvestInput = {
      tanggal: new Date().toISOString(),
      mandorId: mandorUserId,
      blockId: firstBlock.id,
      karyawan: 'Test Worker',
      beratTbs: 100.5,
      jumlahJanjang: 25
    };
    
    const createResult = await graphqlRequest(CREATE_HARVEST_MUTATION, {
      input: harvestInput
    });
    
    const harvestRecord = createResult.data.createHarvestRecord;
    console.log(`✅ Harvest record created with ID: ${harvestRecord.id}\n`);
    
    // Step 4: Login as Asisten to approve harvest
    console.log('4. Logging in as Asisten...');
    const asistenLogin = await graphqlRequest(LOGIN_MUTATION, {
      input: {
        identifier: 'asisten1',
        password: 'password123'
      }
    });
    
    if (!asistenLogin.data.webLogin.success) {
      throw new Error('Asisten login failed');
    }
    
    const asistenUserId = asistenLogin.data.webLogin.user.id;
    console.log(`✅ Asisten logged in successfully. User ID: ${asistenUserId}\n`);
    
    // Step 5: Attempt to approve the harvest record (this should trigger the error)
    console.log('5. Attempting to approve harvest record...');
    console.log('⚠️  This is where the error should occur...\n');
    
    try {
      const approveResult = await graphqlRequest(APPROVE_HARVEST_MUTATION, {
        input: {
          id: harvestRecord.id,
          approvedBy: asistenUserId
        }
      });
      
      console.log('✅ Harvest record approved successfully:', approveResult.data.approveHarvestRecord);
      
    } catch (approveError) {
      console.error('❌ APPROVAL ERROR CAUGHT:');
      console.error('Error type:', typeof approveError);
      console.error('Error message:', approveError.message);
      console.error('Full error object:', approveError);
      
      // Try to parse the error to understand its structure
      if (approveError.message.includes('GraphQL Error:')) {
        try {
          const errorData = JSON.parse(approveError.message.replace('GraphQL Error: ', ''));
          console.error('Parsed GraphQL errors:', errorData);
          
          // Check if the error is an empty object
          if (Array.isArray(errorData) && errorData.length === 0) {
            console.error('🔍 FOUND THE ISSUE: GraphQL errors array is empty!');
          } else if (typeof errorData === 'object' && Object.keys(errorData).length === 0) {
            console.error('🔍 FOUND THE ISSUE: GraphQL error is an empty object!');
          }
        } catch (parseError) {
          console.error('Could not parse GraphQL error:', parseError.message);
        }
      }
      
      throw approveError;
    }
    
  } catch (error) {
    console.error('\n💥 Test failed with error:');
    console.error('Error type:', typeof error);
    console.error('Error message:', error.message);
    console.error('Error stack:', error.stack);
    
    // Additional debugging for empty error objects
    if (error.message.includes('{}')) {
      console.error('\n🔍 DEBUGGING EMPTY ERROR OBJECT:');
      console.error('This suggests the GraphQL server is returning an empty error response');
      console.error('Possible causes:');
      console.error('1. Server-side error handler not properly formatting errors');
      console.error('2. gqlgen error extensions not being set');
      console.error('3. GORM database error not being properly wrapped');
      console.error('4. Context middleware failing silently');
    }
    
    process.exit(1);
  }
}

// Run the test
testHarvestApprovalFlow().then(() => {
  console.log('\n🎉 Test completed successfully!');
}).catch(() => {
  console.log('\n💥 Test failed - check errors above');
});