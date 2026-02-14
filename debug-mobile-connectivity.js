#!/usr/bin/env node

/**
 * Debug script to test mobile connectivity issues
 * This helps diagnose why the Flutter app cannot connect to the GraphQL server
 */

const fetch = require('node-fetch');

async function testConnectivity() {
    console.log('🔍 Mobile Connectivity Diagnostics');
    console.log('==================================\n');

    // Test different host configurations
    const hosts = [
        'http://localhost:8080/graphql',
        'http://127.0.0.1:8080/graphql',
        'http://10.0.2.2:8080/graphql', // Android emulator mapping
        'http://0.0.0.0:8080/graphql'
    ];

    for (const host of hosts) {
        console.log(`🌐 Testing connectivity to: ${host}`);
        
        try {
            const startTime = Date.now();
            const response = await fetch(host, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Accept': 'application/json'
                },
                body: JSON.stringify({
                    query: '{ __schema { queryType { name } } }'
                }),
                timeout: 10000 // 10 second timeout
            });

            const endTime = Date.now();
            const duration = endTime - startTime;

            if (response.ok) {
                const data = await response.json();
                console.log(`✅ SUCCESS (${duration}ms) - Server accessible`);
                if (data.data) {
                    console.log(`   Response: ${JSON.stringify(data.data)}`);
                }
            } else {
                console.log(`❌ HTTP Error ${response.status}: ${response.statusText}`);
            }
        } catch (error) {
            console.log(`❌ CONNECTION FAILED: ${error.message}`);
            if (error.code) {
                console.log(`   Error Code: ${error.code}`);
            }
        }
        console.log('');
    }
}

async function testMobileLoginEndpoint() {
    console.log('🔐 Testing mobileLogin mutation specifically...\n');

    const query = `
        mutation TestMobileLogin($input: MobileLoginInput!) {
            mobileLogin(input: $input) {
                accessToken
                user {
                    username
                    role
                }
            }
        }
    `;

    const variables = {
        input: {
            identifier: "satpam",
            password: "demo123",
            platform: "ANDROID"
        }
    };

    const hosts = ['http://localhost:8080/graphql', 'http://10.0.2.2:8080/graphql'];

    for (const host of hosts) {
        console.log(`🧪 Testing mobileLogin on: ${host}`);
        
        try {
            const response = await fetch(host, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Accept': 'application/json'
                },
                body: JSON.stringify({
                    query,
                    variables
                }),
                timeout: 10000
            });

            const data = await response.json();

            if (data.errors) {
                console.log(`⚠️  GraphQL Errors: ${JSON.stringify(data.errors, null, 2)}`);
            } else if (data.data?.mobileLogin) {
                console.log(`✅ mobileLogin SUCCESS`);
                console.log(`   User: ${data.data.mobileLogin.user.username}`);
                console.log(`   Role: ${data.data.mobileLogin.user.role}`);
            } else {
                console.log(`❓ Unexpected response: ${JSON.stringify(data, null, 2)}`);
            }
        } catch (error) {
            console.log(`❌ mobileLogin test failed: ${error.message}`);
        }
        console.log('');
    }
}

async function checkServerStatus() {
    console.log('🖥️  Server Status Check...\n');
    
    try {
        const response = await fetch('http://localhost:8080/health', {
            timeout: 5000
        });
        
        if (response.ok) {
            const text = await response.text();
            console.log(`✅ Server health endpoint: ${text}`);
        } else {
            console.log(`⚠️  Health endpoint returned: ${response.status}`);
        }
    } catch (error) {
        console.log(`❌ Health endpoint failed: ${error.message}`);
    }
    
    console.log('');
}

async function provideSolutions() {
    console.log('💡 Potential Solutions for Mobile Connectivity:');
    console.log('==============================================\n');
    
    console.log('1. 🔧 **Android Emulator Network Configuration**:');
    console.log('   - Ensure GraphQL server binds to 0.0.0.0:8080 (not just localhost)');
    console.log('   - Android emulator maps host 10.0.2.2 to host machine localhost');
    console.log('   - Test: curl -X POST http://10.0.2.2:8080/graphql\n');
    
    console.log('2. 📱 **Flutter App Network Settings**:');
    console.log('   - Check android/app/src/main/AndroidManifest.xml for network permissions');
    console.log('   - Add <uses-permission android:name="android.permission.INTERNET" />');
    console.log('   - Consider network_security_config for development\n');
    
    console.log('3. ⏱️  **GraphQL Client Timeout**:');
    console.log('   - Current timeout: 5 seconds (too short for mobile)');
    console.log('   - Increase to 15-30 seconds for mobile connections');
    console.log('   - Add retry logic with exponential backoff\n');
    
    console.log('4. 🌐 **Server Binding Configuration**:');
    console.log('   - Ensure Go server listens on 0.0.0.0:8080');
    console.log('   - Check for firewall restrictions');
    console.log('   - Verify no CORS restrictions for mobile\n');
    
    console.log('5. 🔍 **Debug Mode**:');
    console.log('   - Enable GraphQL client debug logs');
    console.log('   - Test with physical device vs emulator');
    console.log('   - Use network inspector to check actual requests\n');
}

async function main() {
    await checkServerStatus();
    await testConnectivity();
    await testMobileLoginEndpoint();
    await provideSolutions();
}

main().catch(console.error);