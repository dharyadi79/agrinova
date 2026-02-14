/**
 * Opens the browser test in the default browser
 */

const { exec } = require('child_process');
const path = require('path');
const fs = require('fs');

const testFile = path.join(__dirname, 'test-web-logout-browser.html');

// Check if file exists
if (!fs.existsSync(testFile)) {
    console.error('❌ Test file not found:', testFile);
    process.exit(1);
}

console.log('🌐 Opening browser test...');
console.log('📁 File:', testFile);
console.log('\n📝 Instructions:');
console.log('1. The browser will open automatically');
console.log('2. Click the "▶ Run All Tests" button');
console.log('3. Watch the test results in the page');
console.log('4. Check if all 4 tests pass');
console.log('\n⏳ Opening browser...\n');

// Open in default browser based on platform
const platform = process.platform;
let command;

if (platform === 'win32') {
    command = `start "" "${testFile}"`;
} else if (platform === 'darwin') {
    command = `open "${testFile}"`;
} else {
    command = `xdg-open "${testFile}"`;
}

exec(command, (error) => {
    if (error) {
        console.error('❌ Failed to open browser:', error.message);
        console.log('\n📌 Manual steps:');
        console.log('1. Open your browser (Chrome, Firefox, Edge)');
        console.log('2. Open this file:');
        console.log('   ' + testFile);
        process.exit(1);
    }

    console.log('✅ Browser opened successfully!');
    console.log('\n🔍 What to look for:');
    console.log('   ✅ All tests should show green checkmarks');
    console.log('   ✅ "ALL TESTS PASSED!" message at the bottom');
    console.log('   ✅ "No auto-login detected in any scenario"');
    console.log('\n💡 If tests fail:');
    console.log('   - Check browser console for errors (F12)');
    console.log('   - Verify GraphQL server is running (http://localhost:8080/health)');
    console.log('   - Clear browser cookies/storage before testing');
});
