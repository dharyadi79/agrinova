#!/usr/bin/env node

/**
 * Test script to verify GraphQL error formatting is working
 */

const API_URL = 'http://localhost:8080/graphql';

// Test invalid query to see error formatting
async function testErrorFormatting() {
  try {
    console.log('🧪 Testing GraphQL error formatting...\n');
    
    const response = await fetch(API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        query: `query TestInvalidQuery {
          nonExistentField {
            id
            invalidField
          }
        }`
      }),
    });

    const result = await response.json();
    
    console.log('📊 GraphQL Response:');
    console.log(JSON.stringify(result, null, 2));
    
    if (result.errors && result.errors.length > 0) {
      console.log('\n✅ Errors detected - checking format:');
      
      result.errors.forEach((error, index) => {
        console.log(`\n🔍 Error ${index + 1}:`);
        console.log(`  Message: ${error.message}`);
        console.log(`  Extensions:`, error.extensions);
        console.log(`  Path:`, error.path);
        console.log(`  Locations:`, error.locations);
        
        // Check if error has proper structure
        if (error.extensions && typeof error.extensions === 'object' && Object.keys(error.extensions).length > 0) {
          console.log('  ✅ Error has extensions - good formatting!');
        } else {
          console.log('  ❌ Error missing extensions - this could be the empty error issue');
        }
      });
    } else {
      console.log('❌ No errors in response - unexpected for invalid query');
    }
    
  } catch (error) {
    console.error('💥 Test failed:', error.message);
  }
}

// Use built-in fetch or require node-fetch as fallback
if (typeof fetch === 'undefined') {
  global.fetch = require('node-fetch');
}

testErrorFormatting().then(() => {
  console.log('\n🎉 Error formatting test completed!');
}).catch((error) => {
  console.log('\n💥 Test failed:', error.message);
});