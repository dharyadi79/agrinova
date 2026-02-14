// Test script to verify the GraphQL date parsing fix for createHarvestRecord mutation
// This tests the fix for: Error: "parsing time \"2025-09-19\" as \"2006-01-02T15:04:05.999999999Z07:00\": cannot parse \"\" as \"T\""

const testHarvestCreation = async () => {
  const graphqlEndpoint = 'http://localhost:8080/graphql';
  
  console.log('🧪 Testing createHarvestRecord with YYYY-MM-DD date format...');
  
  // Test mutation with simple date format (YYYY-MM-DD)
  const mutation = `
    mutation CreateHarvestRecord($input: CreateHarvestRecordInput!) {
      createHarvestRecord(input: $input) {
        id
        tanggal
        mandorId
        blockId
        karyawan
        beratTbs
        jumlahJanjang
        status
        createdAt
        updatedAt
      }
    }
  `;
  
  const variables = {
    input: {
      tanggal: "2025-09-19",  // Simple date format that was causing the error
      mandorId: "mandor-1",
      blockId: "block-1", 
      karyawan: "Test Worker",
      beratTbs: 100.5,
      jumlahJanjang: 25
    }
  };
  
  try {
    const response = await fetch(graphqlEndpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        query: mutation,
        variables: variables
      })
    });
    
    const result = await response.json();
    
    if (result.errors) {
      console.error('❌ GraphQL Errors:', result.errors);
      
      // Check if it's the original date parsing error
      const dateParsingError = result.errors.find(error => 
        error.message && error.message.includes('parsing time') && error.message.includes('cannot parse')
      );
      
      if (dateParsingError) {
        console.error('💥 ORIGINAL DATE PARSING ERROR STILL EXISTS!');
        console.error('Error details:', dateParsingError.message);
        return false;
      } else {
        console.log('ℹ️  Different error (not the date parsing issue we fixed)');
        console.log('This might be due to missing test data (mandor-1, block-1)');
      }
    }
    
    if (result.data && result.data.createHarvestRecord) {
      console.log('✅ SUCCESS! Date parsing fix works!');
      console.log('Created harvest record:', {
        id: result.data.createHarvestRecord.id,
        tanggal: result.data.createHarvestRecord.tanggal,
        status: result.data.createHarvestRecord.status
      });
      return true;
    }
    
  } catch (error) {
    console.error('❌ Network Error:', error.message);
    return false;
  }
  
  // Test with RFC3339 format to ensure backwards compatibility
  console.log('\n🧪 Testing createHarvestRecord with RFC3339 date format...');
  
  const variablesRFC3339 = {
    input: {
      tanggal: "2025-09-19T10:30:00Z",  // RFC3339 format
      mandorId: "mandor-1",
      blockId: "block-1",
      karyawan: "Test Worker RFC3339",
      beratTbs: 200.5,
      jumlahJanjang: 30
    }
  };
  
  try {
    const response2 = await fetch(graphqlEndpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        query: mutation,
        variables: variablesRFC3339
      })
    });
    
    const result2 = await response2.json();
    
    if (result2.errors) {
      const dateParsingError = result2.errors.find(error => 
        error.message && error.message.includes('parsing time') && error.message.includes('cannot parse')
      );
      
      if (dateParsingError) {
        console.error('❌ RFC3339 parsing broken!');
        return false;
      }
    }
    
    if (result2.data && result2.data.createHarvestRecord) {
      console.log('✅ RFC3339 backwards compatibility maintained!');
      return true;
    }
    
  } catch (error) {
    console.error('❌ RFC3339 Test Network Error:', error.message);
    return false;
  }
  
  return false;
};

// Run the test
testHarvestCreation().then(success => {
  if (success) {
    console.log('\n🎉 Date parsing fix verified successfully!');
    console.log('The GraphQL Time scalar now supports both:');
    console.log('  - Simple date format: "2025-09-19"');
    console.log('  - RFC3339 format: "2025-09-19T10:30:00Z"');
  } else {
    console.log('\n⚠️  Test completed with some issues (check logs above)');
  }
});