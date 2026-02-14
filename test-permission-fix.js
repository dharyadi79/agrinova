// Test script to debug the permission validation issue
const fetch = require('node-fetch');

async function testHarvestApproval() {
  console.log('🔍 Testing Harvest Approval Permission Issue');
  
  try {
    // First, login to get a valid token
    const loginResponse = await fetch('http://localhost:8080/graphql', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        query: `
          mutation {
            login(input: {
              identifier: "asisten",
              password: "password123",
              platform: WEB
            }) {
              accessToken
              user {
                id
                username
                role
                permissions
              }
            }
          }
        `
      })
    });

    const loginData = await loginResponse.json();
    console.log('📝 Login Response:', JSON.stringify(loginData, null, 2));

    if (loginData.errors) {
      console.error('❌ Login failed:', loginData.errors);
      return;
    }

    const { accessToken, user } = loginData.data.login;
    console.log('✅ Login successful');
    console.log('👤 User:', user.username, 'Role:', user.role);
    console.log('🔑 Permissions:', user.permissions);

    // Check if user has approve:harvest permission
    const hasApproveHarvest = user.permissions.includes('approve:harvest');
    console.log('🔐 Has approve:harvest permission:', hasApproveHarvest);

    // Now try to get pending harvest records to approve
    const recordsResponse = await fetch('http://localhost:8080/graphql', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${accessToken}`
      },
      body: JSON.stringify({
        query: `
          query {
            harvestRecordsByStatus(status: PENDING) {
              id
              tanggal
              mandor {
                nama
              }
              status
            }
          }
        `
      })
    });

    const recordsData = await recordsResponse.json();
    console.log('📊 Pending Records Response:', JSON.stringify(recordsData, null, 2));

    if (recordsData.data && recordsData.data.harvestRecordsByStatus.length > 0) {
      const firstRecord = recordsData.data.harvestRecordsByStatus[0];
      console.log('🎯 Testing approval for record:', firstRecord.id);

      // Try to approve the first pending record
      const approvalResponse = await fetch('http://localhost:8080/graphql', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${accessToken}`
        },
        body: JSON.stringify({
          query: `
            mutation {
              approveHarvestRecord(input: {
                id: "${firstRecord.id}",
                approvedBy: "${user.id}"
              }) {
                id
                status
                approvedBy
                approvedAt
              }
            }
          `
        })
      });

      const approvalData = await approvalResponse.json();
      console.log('✅ Approval Response:', JSON.stringify(approvalData, null, 2));

      if (approvalData.errors) {
        console.error('❌ Approval failed:', approvalData.errors[0].message);
        
        // Check if the error is related to permissions
        if (approvalData.errors[0].message.includes('permission')) {
          console.log('🔍 Permission error detected. User permissions:', user.permissions);
          console.log('🔍 Required permission: approve:harvest');
          console.log('🔍 Has required permission:', user.permissions.includes('approve:harvest'));
        }
      } else {
        console.log('✅ Harvest record approved successfully!');
      }
    } else {
      console.log('📝 No pending records found to test approval');
      
      // Create a test record first
      console.log('🎯 Creating a test harvest record...');
      
      const createResponse = await fetch('http://localhost:8080/graphql', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${accessToken}`
        },
        body: JSON.stringify({
          query: `
            mutation {
              createHarvestRecord(input: {
                tanggal: "2025-09-20",
                mandorId: "mandor1-id",
                blockId: "block1-id", 
                karyawan: 5,
                beratTbs: 1000.0,
                jumlahJanjang: 50
              }) {
                id
                status
                tanggal
              }
            }
          `
        })
      });

      const createData = await createResponse.json();
      console.log('📝 Create Record Response:', JSON.stringify(createData, null, 2));
    }

  } catch (error) {
    console.error('💥 Test failed with error:', error.message);
  }
}

// Run the test
testHarvestApproval().catch(console.error);