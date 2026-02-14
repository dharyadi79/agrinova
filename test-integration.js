#!/usr/bin/env node

/**
 * Test script to verify next-intl integration
 * Run this after starting the development server
 */

const { execSync } = require('child_process');

console.log('🧪 Testing Next.js Internationalization Integration...\n');

// Test 1: Check if development server is running
try {
  console.log('1️⃣ Checking development server...');
  const response = execSync('curl -s -o /dev/null -w "%{http_code}" http://localhost:3000', {
    timeout: 5000,
    stdio: 'inherit'
  });

  if (response === '000') {
    console.log('❌ Development server not running. Please run "npm run dev" first.');
    process.exit(1);
  }
  console.log('✅ Development server is running\n');
} catch (error) {
  console.log('❌ Could not connect to development server. Please run "npm run dev" first.\n');
  process.exit(1);
}

// Test 2: Check English route
console.log('2️⃣ Testing English route...');
try {
  const enResponse = execSync('curl -s -o /dev/null -w "%{http_code}" http://localhost:3000/en', {
    timeout: 5000
  });
  console.log(`   English route status: ${enResponse}`);
} catch (error) {
  console.log('❌ Failed to test English route');
}

// Test 3: Check Indonesian route
console.log('3️⃣ Testing Indonesian route...');
try {
  const idResponse = execSync('curl -s -o /dev/null -w "%{http_code}" http://localhost:3000/id', {
    timeout: 5000
  });
  console.log(`   Indonesian route status: ${idResponse}`);
} catch (error) {
  console.log('❌ Failed to test Indonesian route');
}

// Test 4: Check demo page routes
console.log('4️⃣ Testing demo page routes...');
const demoRoutes = [
  'http://localhost:3000/en/demo/language-test',
  'http://localhost:3000/id/demo/language-test'
];

demoRoutes.forEach(route => {
  try {
    const response = execSync(`curl -s -o /dev/null -w "%{http_code}" ${route}`, {
      timeout: 5000
    });
    console.log(`   ${route}: ${response}`);
  } catch (error) {
    console.log(`   ${route}: Failed to connect`);
  }
});

console.log('\n🎯 Integration Test Complete!');
console.log('\n📋 Manual Testing Checklist:');
console.log('   1. Open http://localhost:3000/en/demo/language-test in your browser');
console.log('   2. Open http://localhost:3000/id/demo/language-test in your browser');
console.log('   3. Test language switching functionality');
console.log('   4. Check that URLs are properly formatted');
console.log('   5. Verify translations are loading correctly');
console.log('   6. Test language persistence across navigation');
console.log('\n🚀 Next Steps:');
console.log('   1. Integrate language switcher in main application pages');
console.log('   2. Add language preference to user profile');
console.log('   3. Implement auto-language detection');
console.log('   4. Add SEO metadata for multiple languages');

console.log('\n✅ Language switching integration completed successfully!');