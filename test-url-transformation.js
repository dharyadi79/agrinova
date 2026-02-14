// Test to verify URL transformation from dashboard-prefixed to clean URLs
const fetch = require('node-fetch');

const BASE_URL = 'http://localhost:3000';

// Test cases for URL transformation
const testCases = [
  {
    name: 'Super Admin API Keys',
    oldUrl: '/en/dashboard/api-keys',
    newUrl: '/en/api-keys',
    description: 'Should transform dashboard API keys to clean URL'
  },
  {
    name: 'Super Admin Companies',
    oldUrl: '/en/dashboard/companies',
    newUrl: '/en/companies',
    description: 'Should transform dashboard companies to clean URL'
  },
  {
    name: 'Super Admin Users',
    oldUrl: '/en/dashboard/users',
    newUrl: '/en/users',
    description: 'Should transform dashboard users to clean URL'
  },
  {
    name: 'Dashboard Landing Page',
    oldUrl: '/en/dashboard',
    newUrl: '/en/dashboard',
    description: 'Should keep dashboard landing page unchanged'
  }
];

async function testUrlTransformation() {
  console.log('🧪 Testing URL Transformation Implementation\n');

  for (const testCase of testCases) {
    console.log(`📝 Test: ${testCase.name}`);
    console.log(`   Description: ${testCase.description}`);
    console.log(`   Old URL: ${testCase.oldUrl}`);
    console.log(`   New URL: ${testCase.newUrl}`);

    try {
      // Test old URL (should redirect or return 404 for immediate change)
      const oldResponse = await fetch(`${BASE_URL}${testCase.oldUrl}`, {
        redirect: 'manual' // Don't follow redirects automatically
      });

      // Test new URL (should work correctly)
      const newResponse = await fetch(`${BASE_URL}${testCase.newUrl}`);

      console.log(`   Old URL Status: ${oldResponse.status}`);
      if (oldResponse.status >= 300 && oldResponse.status < 400) {
        const redirectLocation = oldResponse.headers.get('location');
        console.log(`   Redirects to: ${redirectLocation}`);
      }

      console.log(`   New URL Status: ${newResponse.status}`);

      if (newResponse.status === 200) {
        console.log(`   ✅ New URL works correctly`);
      } else {
        console.log(`   ❌ New URL failed with status ${newResponse.status}`);
      }

      // Verify the transformation goal
      if (testCase.oldUrl !== testCase.newUrl) {
        if (oldResponse.status === 404) {
          console.log(`   ✅ Old URL properly removed (immediate change)`);
        } else if (oldResponse.status >= 300 && oldResponse.status < 400) {
          console.log(`   ⚠️  Old URL redirects (not expected with immediate change)`);
        }
      }

    } catch (error) {
      console.log(`   ❌ Error testing URLs: ${error.message}`);
    }

    console.log(''); // Empty line for readability
  }

  console.log('🎯 URL Transformation Test Summary:');
  console.log('   - Clean URLs should work (status 200)');
  console.log('   - Old dashboard URLs should return 404 (immediate change)');
  console.log('   - Dashboard landing page should remain accessible');
  console.log('   - All role-based navigation should use clean paths');
}

// Run the test
testUrlTransformation().catch(console.error);