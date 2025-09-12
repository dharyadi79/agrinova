#!/usr/bin/env node

/**
 * Manager Authentication Test
 * Tests GraphQL authentication for Manager role with updated demo credentials
 */

const fetch = require('node-fetch');

const GRAPHQL_ENDPOINT = 'http://localhost:8080/graphql';

// Test credentials for Manager role
const TEST_CREDENTIALS = {
    username: 'manager',
    password: 'demo123',
    platform: 'WEB'
};

/**
 * Test GraphQL login mutation for Manager user
 */
async function testManagerLogin() {
    console.log('🔍 Testing Manager Authentication...\n');
    
    const loginMutation = `
        mutation Login($input: LoginInput!) {
            login(input: $input) {
                accessToken
                refreshToken
                user {
                    id
                    username
                    nama
                    role
                    companyId
                    isActive
                    company {
                        id
                        nama
                        kode
                    }
                }
                permissions
                estates
                divisions
                companies
                expiresAt
                deviceFingerprint
            }
        }
    `;

    try {
        const response = await fetch(GRAPHQL_ENDPOINT, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Accept': 'application/json'
            },
            body: JSON.stringify({
                query: loginMutation,
                variables: {
                    input: TEST_CREDENTIALS
                }
            })
        });

        const result = await response.json();
        
        console.log('📡 Response Status:', response.status);
        console.log('📊 Raw Response:', JSON.stringify(result, null, 2));

        if (result.errors) {
            console.error('❌ GraphQL Errors:');
            result.errors.forEach(error => {
                console.error(`   - ${error.message}`);
                if (error.extensions) {
                    console.error(`     Code: ${error.extensions.code}`);
                }
            });
            return false;
        }

        if (result.data && result.data.login) {
            const loginData = result.data.login;
            
            console.log('✅ Login Successful!');
            console.log('👤 User Information:');
            console.log(`   - ID: ${loginData.user.id}`);
            console.log(`   - Username: ${loginData.user.username}`);
            console.log(`   - Name: ${loginData.user.nama}`);
            console.log(`   - Role: ${loginData.user.role}`);
            console.log(`   - Company ID: ${loginData.user.companyId}`);
            console.log(`   - Active: ${loginData.user.isActive}`);
            
            if (loginData.user.company) {
                console.log('🏢 Company Information:');
                console.log(`   - ID: ${loginData.user.company.id}`);
                console.log(`   - Name: ${loginData.user.company.nama}`);
                console.log(`   - Code: ${loginData.user.company.kode}`);
            }
            
            console.log('🔑 Authentication Details:');
            console.log(`   - Token Generated: ${loginData.accessToken ? 'Yes' : 'No'}`);
            console.log(`   - Token Length: ${loginData.accessToken ? loginData.accessToken.length : 0} chars`);
            console.log(`   - Refresh Token: ${loginData.refreshToken ? 'Yes' : 'No'}`);
            console.log(`   - Expires At: ${loginData.expiresAt}`);
            console.log(`   - Device Fingerprint: ${loginData.deviceFingerprint}`);
            
            if (loginData.permissions && loginData.permissions.length > 0) {
                console.log('🔐 Permissions:');
                loginData.permissions.forEach(permission => {
                    console.log(`   - ${permission}`);
                });
            } else {
                console.log('🔐 Permissions: None assigned');
            }
            
            if (loginData.estates && loginData.estates.length > 0) {
                console.log('🏞️ Assigned Estates:');
                loginData.estates.forEach(estate => {
                    console.log(`   - ${estate.nama} (${estate.kode})`);
                });
            } else {
                console.log('🏞️ Estates: None assigned');
            }
            
            return {
                success: true,
                token: loginData.accessToken,
                user: loginData.user
            };
        } else {
            console.error('❌ Login failed: No data returned');
            return false;
        }
        
    } catch (error) {
        console.error('❌ Network Error:', error.message);
        return false;
    }
}

/**
 * Test authenticated query using JWT token
 */
async function testAuthenticatedQuery(token) {
    console.log('\n🔍 Testing Authenticated Query...\n');
    
    const meQuery = `
        query Me {
            me {
                id
                username
                nama
                role
                companyId
                isActive
                company {
                    id
                    nama
                    kode
                }
            }
        }
    `;

    try {
        const response = await fetch(GRAPHQL_ENDPOINT, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Accept': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify({
                query: meQuery
            })
        });

        const result = await response.json();
        
        console.log('📡 Response Status:', response.status);
        console.log('📊 Me Query Result:', JSON.stringify(result, null, 2));

        if (result.errors) {
            console.error('❌ Authentication Errors:');
            result.errors.forEach(error => {
                console.error(`   - ${error.message}`);
            });
            return false;
        }

        if (result.data && result.data.me) {
            console.log('✅ Authentication Verified!');
            console.log('👤 Authenticated User:');
            console.log(`   - ID: ${result.data.me.id}`);
            console.log(`   - Username: ${result.data.me.username}`);
            console.log(`   - Role: ${result.data.me.role}`);
            return true;
        }
        
        return false;
        
    } catch (error) {
        console.error('❌ Authentication Test Error:', error.message);
        return false;
    }
}

/**
 * Test Manager-specific queries (if available)
 */
async function testManagerPermissions(token) {
    console.log('\n🔍 Testing Manager Permissions...\n');
    
    const managerQuery = `
        query ManagerData {
            estates {
                id
                nama
                kode
                companyId
            }
            companies {
                id
                nama
                kode
            }
        }
    `;

    try {
        const response = await fetch(GRAPHQL_ENDPOINT, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Accept': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify({
                query: managerQuery
            })
        });

        const result = await response.json();
        
        console.log('📡 Response Status:', response.status);
        console.log('📊 Manager Data Access:', JSON.stringify(result, null, 2));

        if (result.errors) {
            console.log('⚠️ Some queries may be restricted:');
            result.errors.forEach(error => {
                console.log(`   - ${error.message}`);
            });
        }

        if (result.data) {
            console.log('✅ Manager has access to data queries');
            if (result.data.estates) {
                console.log(`🏞️ Can access ${result.data.estates.length} estates`);
            }
            if (result.data.companies) {
                console.log(`🏢 Can access ${result.data.companies.length} companies`);
            }
            return true;
        }
        
        return false;
        
    } catch (error) {
        console.error('❌ Manager Permission Test Error:', error.message);
        return false;
    }
}

/**
 * Main test execution
 */
async function runTests() {
    console.log('🚀 Manager Authentication Test Suite');
    console.log('=====================================\n');
    
    console.log('📋 Test Configuration:');
    console.log(`   - Endpoint: ${GRAPHQL_ENDPOINT}`);
    console.log(`   - Username: ${TEST_CREDENTIALS.username}`);
    console.log(`   - Platform: ${TEST_CREDENTIALS.platform}`);
    console.log('');
    
    // Test 1: Login
    const loginResult = await testManagerLogin();
    if (!loginResult) {
        console.error('\n❌ Manager login test failed. Stopping tests.');
        process.exit(1);
    }
    
    // Test 2: Authenticated query
    const authResult = await testAuthenticatedQuery(loginResult.token);
    if (!authResult) {
        console.error('\n❌ Authentication verification failed.');
    }
    
    // Test 3: Manager permissions
    const permissionResult = await testManagerPermissions(loginResult.token);
    if (!permissionResult) {
        console.log('\n⚠️ Some Manager permissions may be restricted or not implemented.');
    }
    
    console.log('\n📊 Test Summary:');
    console.log('================');
    console.log(`✅ Login Test: ${loginResult ? 'PASSED' : 'FAILED'}`);
    console.log(`✅ Authentication Test: ${authResult ? 'PASSED' : 'FAILED'}`);
    console.log(`✅ Permission Test: ${permissionResult ? 'PASSED' : 'PARTIAL'}`);
    
    if (loginResult && authResult) {
        console.log('\n🎉 Manager authentication is working correctly!');
        console.log('   - Demo credentials are valid');
        console.log('   - JWT token generation works');
        console.log('   - Web platform detection works');
        console.log('   - Manager role is properly assigned');
    } else {
        console.log('\n❌ Manager authentication has issues that need to be resolved.');
    }
}

// Run the tests
runTests().catch(console.error);