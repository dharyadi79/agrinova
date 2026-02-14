// Debug script untuk test Company field resolvers
const { execSync } = require('child_process');

console.log('🔍 Debug Company Field Resolvers');
console.log('================================');

// Introspection query untuk melihat Company schema
const introspectionQuery = `
  query IntrospectCompany {
    __type(name: "Company") {
      name
      fields {
        name
        type {
          name
          kind
        }
      }
    }
  }
`;

console.log('📋 Testing Company schema introspection...');

try {
  const requestBody = {
    query: introspectionQuery.replace(/\s+/g, ' ').trim()
  };
  
  const curlCommand = `curl -s -X POST http://localhost:8080/graphql \\
    -H "Content-Type: application/json" \\
    -d '${JSON.stringify(requestBody)}'`;
  
  console.log('🚀 Executing introspection query...');
  const response = execSync(curlCommand, { encoding: 'utf8' });
  const result = JSON.parse(response);
  
  if (result.errors) {
    console.log('❌ Introspection Failed:');
    result.errors.forEach(error => {
      console.log(`   Error: ${error.message}`);
    });
  } else if (result.data && result.data.__type) {
    console.log('✅ Company Schema Analysis:');
    const companyType = result.data.__type;
    console.log(`   Type Name: ${companyType.name}`);
    console.log('   Fields:');
    
    companyType.fields.forEach(field => {
      console.log(`     - ${field.name}: ${field.type.name || field.type.kind}`);
    });
    
    // Check if users and estates fields exist
    const hasUsers = companyType.fields.some(f => f.name === 'users');
    const hasEstates = companyType.fields.some(f => f.name === 'estates');
    
    console.log('\n📊 Field Resolver Analysis:');
    console.log(`   - users field: ${hasUsers ? '✅ Present' : '❌ Missing'}`);
    console.log(`   - estates field: ${hasEstates ? '✅ Present' : '❌ Missing'}`);
    
    if (hasUsers && hasEstates) {
      console.log('\n🎯 Schema is correct. Testing minimal query...');
      
      // Test minimal query that should trigger field resolvers
      const minimalQuery = `
        query TestMinimal {
          companies {
            id
            nama
          }
        }
      `;
      
      try {
        const minimalRequestBody = {
          query: minimalQuery.replace(/\s+/g, ' ').trim()
        };
        
        const minimalCurlCommand = `curl -s -X POST http://localhost:8080/graphql \\
          -H "Content-Type: application/json" \\
          -d '${JSON.stringify(minimalRequestBody)}'`;
        
        console.log('🚀 Testing minimal query (no users/estates fields)...');
        const minimalResponse = execSync(minimalCurlCommand, { encoding: 'utf8' });
        const minimalResult = JSON.parse(minimalResponse);
        
        if (minimalResult.errors) {
          console.log('❌ Minimal Query Failed:');
          minimalResult.errors.forEach(error => {
            console.log(`   Error: ${error.message}`);
          });
        } else {
          console.log('✅ Minimal query works! Field resolvers are not the issue.');
          console.log('🔍 The error might be in frontend cache or mutation response handling.');
        }
        
      } catch (error) {
        console.log(`❌ Minimal query error: ${error.message}`);
      }
    }
  }
  
} catch (error) {
  console.log(`❌ Test failed: ${error.message}`);
}

console.log('\n💡 Debugging Tips:');
console.log('   1. Clear frontend Apollo cache');
console.log('   2. Check if UPDATE_COMPANY mutation is being called with users/estates fields');
console.log('   3. Verify gqlgen regenerated the schema correctly');
console.log('   4. Check server logs for field resolver calls');