/**
 * Complete Companies Test with Authentication
 * Tests the full flow: login -> companies page -> CRUD operations
 */

const puppeteer = require('puppeteer');

const CREDENTIALS = {
    username: 'superadmin',
    password: 'demo123'
};

const URLS = {
    login: 'http://localhost:3000/login',
    companies: 'http://localhost:3000/dashboard/companies',
    graphql: 'http://localhost:8080/graphql'
};

async function testCompletFlow() {
    console.log('🚀 Starting complete companies test with authentication...\n');
    
    const browser = await puppeteer.launch({ 
        headless: false, // Set to true for automated testing
        devtools: true,
        defaultViewport: { width: 1280, height: 720 }
    });
    
    try {
        const page = await browser.newPage();
        
        // Enable console logging from the page
        page.on('console', msg => {
            console.log(`📺 [Browser]: ${msg.text()}`);
        });
        
        // Step 1: Navigate to login page
        console.log('🔐 Step 1: Navigating to login page...');
        await page.goto(URLS.login, { waitUntil: 'networkidle2' });
        
        // Wait for login form to load
        await page.waitForSelector('input[name="identifier"]', { timeout: 5000 });
        console.log('✅ Login page loaded');
        
        // Step 2: Fill in login credentials
        console.log('📝 Step 2: Filling in login credentials...');
        await page.type('input[name="identifier"]', CREDENTIALS.username);
        await page.type('input[name="password"]', CREDENTIALS.password);
        
        // Step 3: Submit login form
        console.log('🔄 Step 3: Submitting login form...');
        await page.click('button[type="submit"]');
        
        // Wait for login to complete and redirect
        await page.waitForNavigation({ waitUntil: 'networkidle2', timeout: 10000 });
        console.log('✅ Login completed, redirected to:', page.url());
        
        // Step 4: Navigate to companies page
        console.log('🏢 Step 4: Navigating to companies page...');
        await page.goto(URLS.companies, { waitUntil: 'networkidle2' });
        
        // Wait for companies page to load
        try {
            await page.waitForSelector('h1', { timeout: 5000 });
            const pageTitle = await page.$eval('h1', el => el.textContent);
            console.log('✅ Companies page loaded:', pageTitle);
            
            // Check if companies table/list is present
            const hasCompaniesTable = await page.$('table') !== null;
            const hasCompaniesList = await page.$('[data-testid="companies-list"]') !== null;
            const hasCreateButton = await page.$('button') !== null;
            
            console.log('📋 Page elements check:');
            console.log(`  Table: ${hasCompaniesTable ? '✅' : '❌'}`);
            console.log(`  List: ${hasCompaniesList ? '✅' : '❌'}`);
            console.log(`  Buttons: ${hasCreateButton ? '✅' : '❌'}`);
            
            // Wait for any loading states to finish
            await page.waitForTimeout(2000);
            
            // Check for error messages
            const errorElements = await page.$$('[role="alert"], .error, .text-red');
            if (errorElements.length > 0) {
                console.log('⚠️ Found error elements on page');
                for (const errorEl of errorElements) {
                    const errorText = await errorEl.evaluate(el => el.textContent);
                    console.log(`   Error: ${errorText}`);
                }
            }
            
            // Check for loading states
            const loadingElements = await page.$$('.loading, .spinner, [aria-label*="loading"]');
            if (loadingElements.length > 0) {
                console.log('⏳ Found loading states on page');
            }
            
            // Take a screenshot for debugging
            await page.screenshot({ path: 'companies-page-test.png', fullPage: true });
            console.log('📸 Screenshot saved as companies-page-test.png');
            
            // Test create company button if it exists
            const createButton = await page.$('button');
            if (createButton) {
                const buttonText = await createButton.evaluate(el => el.textContent);
                console.log(`🔘 Found button: "${buttonText}"`);
                
                if (buttonText.toLowerCase().includes('add') || buttonText.toLowerCase().includes('create')) {
                    console.log('🎯 Testing create company button...');
                    await createButton.click();
                    await page.waitForTimeout(1000);
                    
                    // Check if modal/form opened
                    const modal = await page.$('[role="dialog"], .modal, .dialog');
                    if (modal) {
                        console.log('✅ Create company dialog opened');
                        
                        // Take screenshot of modal
                        await page.screenshot({ path: 'create-company-modal.png', fullPage: true });
                    } else {
                        console.log('❌ Create company dialog did not open');
                    }
                }
            }
            
        } catch (error) {
            console.error('❌ Error on companies page:', error.message);
            
            // Take screenshot of error state
            await page.screenshot({ path: 'companies-page-error.png', fullPage: true });
            console.log('📸 Error screenshot saved as companies-page-error.png');
            
            // Check page content for debugging
            const pageContent = await page.content();
            if (pageContent.includes('404')) {
                console.log('❌ Page returned 404 Not Found');
            } else if (pageContent.includes('500')) {
                console.log('❌ Page returned 500 Internal Server Error');
            } else if (pageContent.includes('Unauthorized') || pageContent.includes('Access Denied')) {
                console.log('❌ Page returned Unauthorized/Access Denied');
            } else {
                console.log('❓ Page loaded but with unexpected content');
            }
        }
        
        // Step 5: Test GraphQL access with browser cookies
        console.log('\n🔗 Step 5: Testing GraphQL access with browser session...');
        
        const cookies = await page.cookies();
        const cookieString = cookies.map(cookie => `${cookie.name}=${cookie.value}`).join('; ');
        
        console.log('🍪 Browser cookies:', cookieString);
        
        // Test companies query with browser session
        const response = await page.evaluate(async (graphqlUrl) => {
            try {
                const response = await fetch(graphqlUrl, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                    },
                    credentials: 'include', // Include cookies
                    body: JSON.stringify({
                        query: `
                            query GetCompanies {
                                companies {
                                    id
                                    nama
                                    status
                                }
                            }
                        `
                    })
                });
                
                return {
                    status: response.status,
                    data: await response.json()
                };
            } catch (error) {
                return {
                    error: error.message
                };
            }
        }, URLS.graphql);
        
        if (response.error) {
            console.error('❌ GraphQL request failed:', response.error);
        } else if (response.data.errors) {
            console.error('❌ GraphQL errors:', response.data.errors);
        } else {
            console.log('✅ GraphQL query successful from browser context');
            console.log(`📊 Found ${response.data.data.companies.length} companies`);
        }
        
        // Keep browser open for manual inspection
        console.log('\n🔍 Browser will remain open for manual inspection...');
        console.log('Press Ctrl+C to close when done.');
        
        // Wait indefinitely until user closes
        await new Promise(() => {});
        
    } catch (error) {
        console.error('💥 Test failed:', error.message);
        console.error('Stack:', error.stack);
    } finally {
        await browser.close();
    }
}

// Check if we have puppeteer available
try {
    testCompletFlow();
} catch (error) {
    console.log('⚠️ Puppeteer not available, running simplified test...');
    console.log('💡 To run the full browser test, install puppeteer: npm install puppeteer');
    console.log('\n🔧 Running simplified test instead...');
    
    // Fallback to simple fetch-based test
    require('./test-frontend-companies.js');
}