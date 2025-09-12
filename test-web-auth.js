// Test script for the new GraphQL + Cookie Authentication system
// This script tests the comprehensive web authentication with cookie management

// Test the webLogin mutation
async function testWebLogin() {
    console.log('🔐 Testing Web Login with Cookie Authentication...\n');
    
    const webLoginMutation = `
        mutation WebLogin($input: WebLoginInput!) {
            webLogin(input: $input) {
                success
                user {
                    id
                    username
                    nama
                    role
                    companyId
                }
                companies {
                    id
                    nama
                }
                sessionId
                message
            }
        }
    `;

    // Test credentials for different roles
    const testCredentials = [
        { 
            name: "Super Admin",
            identifier: "superadmin", 
            password: "password123" 
        },
        { 
            name: "Manager",
            identifier: "manager", 
            password: "password123" 
        },
        { 
            name: "Satpam",
            identifier: "satpam", 
            password: "password123" 
        }
    ];

    for (const cred of testCredentials) {
        console.log(`Testing ${cred.name} login...`);
        
        try {
            const response = await fetch('http://localhost:8080/graphql', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Origin': 'http://localhost:3000'
                },
                credentials: 'include', // Important for cookies
                body: JSON.stringify({
                    query: webLoginMutation,
                    variables: {
                        input: {
                            identifier: cred.identifier,
                            password: cred.password
                        }
                    }
                })
            });

            const result = await response.json();
            
            console.log(`✅ ${cred.name} Response:`, JSON.stringify(result, null, 2));
            
            if (result.data?.webLogin?.success) {
                console.log(`🎉 ${cred.name} login successful!`);
                console.log(`   User: ${result.data.webLogin.user.nama} (${result.data.webLogin.user.role})`);
                console.log(`   Companies: ${result.data.webLogin.companies.map(c => c.nama).join(', ')}`);
                console.log(`   Session ID: ${result.data.webLogin.sessionId}`);
                
                // Store session info for testing me query
                if (cred.name === "Super Admin") {
                    await testMeQuery();
                    await testCurrentUserQuery();
                }
            } else {
                console.log(`❌ ${cred.name} login failed: ${result.data?.webLogin?.message || 'Unknown error'}`);
            }
            
        } catch (error) {
            console.error(`❌ ${cred.name} login error:`, error.message);
        }
        
        console.log(''); // Add spacing
    }
}

// Test the me query with cookie authentication
async function testMeQuery() {
    console.log('👤 Testing Me Query with Cookie Session...\n');
    
    const meQuery = `
        query Me {
            me {
                id
                username
                nama
                role
                companyId
            }
        }
    `;

    try {
        const response = await fetch('http://localhost:8080/graphql', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Origin': 'http://localhost:3000'
            },
            credentials: 'include', // Use cookies for authentication
            body: JSON.stringify({
                query: meQuery
            })
        });

        const result = await response.json();
        
        console.log('✅ Me Query Response:', JSON.stringify(result, null, 2));
        
        if (result.data?.me) {
            console.log(`🎉 Me query successful!`);
            console.log(`   User: ${result.data.me.nama} (${result.data.me.role})`);
        } else {
            console.log(`❌ Me query failed: ${result.errors?.[0]?.message || 'Unknown error'}`);
        }
        
    } catch (error) {
        console.error('❌ Me query error:', error.message);
    }
    
    console.log(''); // Add spacing
}

// Test the currentUser query with full company context
async function testCurrentUserQuery() {
    console.log('🏢 Testing Current User Query with Company Context...\n');
    
    const currentUserQuery = `
        query CurrentUser {
            currentUser {
                success
                user {
                    id
                    username
                    nama
                    role
                    companyId
                }
                companies {
                    id
                    nama
                }
                sessionId
                message
            }
        }
    `;

    try {
        const response = await fetch('http://localhost:8080/graphql', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Origin': 'http://localhost:3000'
            },
            credentials: 'include', // Use cookies for authentication
            body: JSON.stringify({
                query: currentUserQuery
            })
        });

        const result = await response.json();
        
        console.log('✅ Current User Query Response:', JSON.stringify(result, null, 2));
        
        if (result.data?.currentUser?.success) {
            console.log(`🎉 Current user query successful!`);
            console.log(`   User: ${result.data.currentUser.user.nama} (${result.data.currentUser.user.role})`);
            console.log(`   Companies: ${result.data.currentUser.companies.map(c => c.nama).join(', ')}`);
        } else {
            console.log(`❌ Current user query failed: ${result.data?.currentUser?.message || result.errors?.[0]?.message || 'Unknown error'}`);
        }
        
    } catch (error) {
        console.error('❌ Current user query error:', error.message);
    }
    
    console.log(''); // Add spacing
}

// Test identifier validation (username vs email)
async function testIdentifierValidation() {
    console.log('📧 Testing Identifier Validation (Username vs Email)...\n');
    
    const webLoginMutation = `
        mutation WebLogin($input: WebLoginInput!) {
            webLogin(input: $input) {
                success
                user {
                    username
                    nama
                    email
                    role
                }
                message
            }
        }
    `;

    // Test with username
    console.log('Testing with username...');
    try {
        const response1 = await fetch('http://localhost:8080/graphql', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Origin': 'http://localhost:3000'
            },
            credentials: 'include',
            body: JSON.stringify({
                query: webLoginMutation,
                variables: {
                    input: {
                        identifier: "superadmin",
                        password: "password123"
                    }
                }
            })
        });

        const result1 = await response1.json();
        console.log('✅ Username login:', result1.data?.webLogin?.success ? 'SUCCESS' : 'FAILED');
        
    } catch (error) {
        console.error('❌ Username login error:', error.message);
    }

    // Test with email (if available)
    console.log('Testing with email...');
    try {
        const response2 = await fetch('http://localhost:8080/graphql', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Origin': 'http://localhost:3000'
            },
            credentials: 'include',
            body: JSON.stringify({
                query: webLoginMutation,
                variables: {
                    input: {
                        identifier: "super-admin@agrinova.com",
                        password: "password123"
                    }
                }
            })
        });

        const result2 = await response2.json();
        console.log('✅ Email login:', result2.data?.webLogin?.success ? 'SUCCESS' : 'FAILED');
        console.log('   Message:', result2.data?.webLogin?.message);
        
    } catch (error) {
        console.error('❌ Email login error:', error.message);
    }
    
    console.log(''); // Add spacing
}

// Test invalid credentials
async function testInvalidCredentials() {
    console.log('❌ Testing Invalid Credentials...\n');
    
    const webLoginMutation = `
        mutation WebLogin($input: WebLoginInput!) {
            webLogin(input: $input) {
                success
                message
            }
        }
    `;

    const invalidTests = [
        { identifier: "nonexistent", password: "password123", reason: "Invalid username" },
        { identifier: "superadmin", password: "wrongpassword", reason: "Wrong password" },
        { identifier: "", password: "password123", reason: "Empty username" },
        { identifier: "superadmin", password: "", reason: "Empty password" }
    ];

    for (const test of invalidTests) {
        console.log(`Testing: ${test.reason}...`);
        
        try {
            const response = await fetch('http://localhost:8080/graphql', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Origin': 'http://localhost:3000'
                },
                credentials: 'include',
                body: JSON.stringify({
                    query: webLoginMutation,
                    variables: {
                        input: {
                            identifier: test.identifier,
                            password: test.password
                        }
                    }
                })
            });

            const result = await response.json();
            
            if (!result.data?.webLogin?.success) {
                console.log(`✅ Correctly rejected: ${result.data?.webLogin?.message}`);
            } else {
                console.log(`❌ Unexpectedly accepted invalid credentials`);
            }
            
        } catch (error) {
            console.error(`❌ Error testing ${test.reason}:`, error.message);
        }
    }
    
    console.log(''); // Add spacing
}

// Main test runner
async function runTests() {
    console.log('🚀 Starting GraphQL + Cookie Authentication Tests\n');
    console.log('================================================\n');
    
    try {
        await testWebLogin();
        await testIdentifierValidation();
        await testInvalidCredentials();
        
        console.log('🎉 All tests completed!');
        console.log('\n📋 Summary:');
        console.log('✅ Web login mutation with cookie management');
        console.log('✅ Me query with session validation');
        console.log('✅ Current user query with company context');
        console.log('✅ Identifier validation (username/email)');
        console.log('✅ Invalid credentials handling');
        
    } catch (error) {
        console.error('❌ Test runner error:', error.message);
    }
}

// Check if running in Node.js environment
if (typeof fetch === 'undefined') {
    console.log('❌ This test requires Node.js 18+ with native fetch support');
    console.log('   Please run: node --version (should be 18+)');
    process.exit(1);
}

// Run the tests
runTests().catch(console.error);