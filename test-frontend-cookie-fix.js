#!/usr/bin/env node

/**
 * Test the fixed frontend cookie-JWT authentication
 * This test verifies that the frontend properly sends Authorization headers
 */

const puppeteer = require('puppeteer');

console.log('🚀 Testing Fixed Frontend Cookie-JWT Authentication');
console.log('===============================================');

async function testFrontendCookieAuth() {
  let browser;
  
  try {
    // Launch browser in non-headless mode to see what's happening
    browser = await puppeteer.launch({
      headless: false,
      defaultViewport: { width: 1200, height: 800 },
      devtools: true
    });
    
    const page = await browser.newPage();
    
    // Enable console logging from the page
    page.on('console', (msg) => {
      const type = msg.type().toUpperCase();
      console.log(`[BROWSER-${type}] ${msg.text()}`);
    });
    
    // Monitor network requests to check for Authorization headers
    const requests = [];
    page.on('request', (request) => {
      requests.push({
        url: request.url(),
        method: request.method(),
        headers: request.headers()
      });
    });
    
    console.log('1. Opening login page...');
    await page.goto('http://localhost:3000/login', { waitUntil: 'networkidle2' });
    
    console.log('2. Filling login form...');
    await page.type('input[name="email"]', 'admin');
    await page.type('input[name="password"]', 'admin123');
    
    console.log('3. Clicking login button...');
    await page.click('button[type="submit"]');
    
    // Wait for login to complete and redirect
    console.log('4. Waiting for login to complete...');
    await page.waitForNavigation({ waitUntil: 'networkidle2', timeout: 10000 });
    
    console.log('5. Current URL after login:', page.url());
    
    // Wait a bit more for the dashboard to load
    await page.waitForTimeout(3000);
    
    console.log('6. Checking for session cookies...');
    const cookies = await page.cookies();
    const sessionCookie = cookies.find(c => c.name === 'session_token');
    
    if (sessionCookie) {
      console.log('✅ Session cookie found:', sessionCookie.name);
      console.log('   Value length:', sessionCookie.value.length);
      console.log('   Domain:', sessionCookie.domain);
      console.log('   Path:', sessionCookie.path);
      console.log('   HttpOnly:', sessionCookie.httpOnly);
      console.log('   SameSite:', sessionCookie.sameSite);
    } else {
      console.log('❌ Session cookie NOT found!');
      console.log('Available cookies:', cookies.map(c => c.name));
    }
    
    console.log('7. Analyzing API requests...');
    
    // Filter API requests
    const apiRequests = requests.filter(r => 
      r.url.includes('localhost:3001/api/v1') && 
      !r.url.includes('/auth/login')
    );
    
    console.log(`Found ${apiRequests.length} API requests (excluding login):`);
    
    apiRequests.forEach((req, index) => {
      console.log(`   Request ${index + 1}: ${req.method} ${req.url}`);
      console.log('   Headers:');
      
      // Check for Authorization header
      if (req.headers.authorization) {
        console.log(`     ✅ Authorization: ${req.headers.authorization.substring(0, 30)}...`);
      } else {
        console.log('     ❌ NO Authorization header!');
      }
      
      // Check for other important headers
      if (req.headers['x-platform']) {
        console.log(`     ✅ x-platform: ${req.headers['x-platform']}`);
      }
      
      if (req.headers.cookie && req.headers.cookie.includes('session_token')) {
        console.log('     ✅ Cookie header includes session_token');
      } else {
        console.log('     ❌ Cookie header missing or no session_token');
      }
      
      console.log('');
    });
    
    // Test a specific API call
    console.log('8. Testing /companies endpoint manually...');
    
    const response = await page.evaluate(async () => {
      try {
        const res = await fetch('http://localhost:3001/api/v1/companies', {
          method: 'GET',
          credentials: 'include',
          headers: {
            'Accept': 'application/json',
            'Content-Type': 'application/json',
            'x-platform': 'WEB'
          }
        });
        
        return {
          status: res.status,
          ok: res.ok,
          headers: Object.fromEntries(res.headers.entries()),
          data: res.ok ? await res.json() : await res.text()
        };
      } catch (error) {
        return {
          error: error.message
        };
      }
    });
    
    console.log('Companies API response:', response);
    
    if (response.ok) {
      console.log('✅ Companies API call successful!');
      console.log('   Status:', response.status);
      console.log('   Data length:', Array.isArray(response.data) ? response.data.length : 'Not an array');
    } else {
      console.log('❌ Companies API call failed!');
      console.log('   Status:', response.status);
      console.log('   Error:', response.data || response.error);
    }
    
    console.log('\n🎉 Frontend Cookie-JWT Authentication Test Completed!');
    
    // Keep browser open for manual inspection
    console.log('Browser will stay open for manual inspection...');
    console.log('Press Ctrl+C to close browser and exit');
    
    // Wait indefinitely
    await new Promise(() => {});
    
  } catch (error) {
    console.error('❌ Frontend test failed:', error.message);
    
    if (error.message.includes('Navigation timeout')) {
      console.log('💡 This might indicate:');
      console.log('   - Login failed due to authentication issues');
      console.log('   - Page redirect is not working correctly');
      console.log('   - API server is not responding');
    }
  } finally {
    if (browser) {
      await browser.close();
    }
  }
}

// Check if puppeteer is available
try {
  require.resolve('puppeteer');
  testFrontendCookieAuth();
} catch (error) {
  console.log('❌ Puppeteer not available. Installing...');
  console.log('Run: npm install -g puppeteer');
  console.log('Then run this test again.');
  
  // Fallback: Simple browser instructions
  console.log('\n📋 Manual Test Instructions:');
  console.log('1. Open http://localhost:3000/login in browser');
  console.log('2. Open browser Developer Tools (F12)');
  console.log('3. Go to Console tab');
  console.log('4. Login with admin/admin123');
  console.log('5. Check console logs for Authorization headers');
  console.log('6. Check Network tab for API requests with Authorization headers');
  console.log('7. Run: fetch("/test-auth-browser.js").then(r => r.text()).then(eval)');
}