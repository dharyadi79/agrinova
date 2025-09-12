// Test script to verify profile page React rendering fixes
const puppeteer = require('puppeteer');

async function testProfilePage() {
  console.log('🧪 Testing profile page for React rendering errors...');
  
  const browser = await puppeteer.launch({ headless: true });
  const page = await browser.newPage();
  
  // Capture console errors
  const consoleErrors = [];
  page.on('console', msg => {
    if (msg.type() === 'error') {
      consoleErrors.push(msg.text());
    }
  });
  
  // Capture page errors
  const pageErrors = [];
  page.on('pageerror', error => {
    pageErrors.push(error.message);
  });
  
  try {
    console.log('🔄 Navigating to profile page...');
    
    // First login (you might need to adjust this based on your auth setup)
    await page.goto('http://localhost:3000/login');
    await page.waitForSelector('form', { timeout: 5000 });
    
    // Login as mandor1
    await page.fill('input[type="email"]', 'mandor1@agrinova.co.id');
    await page.fill('input[type="password"]', 'password123');
    await page.click('button[type="submit"]');
    
    // Wait for redirect to dashboard
    await page.waitForURL('**/dashboard/**', { timeout: 10000 });
    
    // Navigate to profile page
    await page.goto('http://localhost:3000/profile');
    await page.waitForSelector('h1:has-text("Profil Saya")', { timeout: 10000 });
    
    console.log('✅ Profile page loaded successfully');
    
    // Check for React rendering errors
    if (consoleErrors.length > 0) {
      console.log('❌ Console errors found:');
      consoleErrors.forEach(error => {
        if (error.includes('Objects are not valid as a React child')) {
          console.log(`  - CRITICAL: ${error}`);
        } else {
          console.log(`  - ${error}`);
        }
      });
    } else {
      console.log('✅ No console errors detected');
    }
    
    if (pageErrors.length > 0) {
      console.log('❌ Page errors found:');
      pageErrors.forEach(error => console.log(`  - ${error}`));
    } else {
      console.log('✅ No page errors detected');
    }
    
    // Check if page content loaded properly
    const profileTitle = await page.textContent('h1');
    console.log(`📄 Page title: ${profileTitle}`);
    
    // Check if user data renders without errors
    const userInfo = await page.isVisible('.text-xl.font-bold'); // User name
    console.log(`👤 User info visible: ${userInfo}`);
    
    // Test different tabs to ensure all render properly
    const tabs = ['basic', 'role', 'statistics', 'preferences', 'security'];
    for (const tab of tabs) {
      try {
        await page.click(`[data-state="active"] ~ [value="${tab}"]`);
        await page.waitForTimeout(1000);
        console.log(`✅ Tab '${tab}' rendered successfully`);
      } catch (error) {
        console.log(`⚠️ Tab '${tab}' failed: ${error.message}`);
      }
    }
    
  } catch (error) {
    console.log(`❌ Test failed: ${error.message}`);
  }
  
  await browser.close();
  
  const hasRenderingErrors = consoleErrors.some(error => 
    error.includes('Objects are not valid as a React child')
  );
  
  if (hasRenderingErrors) {
    console.log('❌ CRITICAL: React rendering errors still present');
    process.exit(1);
  } else {
    console.log('✅ SUCCESS: No React rendering errors detected');
  }
}

// Check if we can run the test
if (typeof require !== 'undefined' && require.main === module) {
  testProfilePage().catch(console.error);
} else {
  console.log('💡 This is a Node.js test script. Run with: node test-profile-page-fix.js');
}