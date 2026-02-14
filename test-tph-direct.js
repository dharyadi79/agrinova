// Test script to debug TPH locations issue
const axios = require('axios');

async function testTPHDirectly() {
    try {
        // 1. Login first to get session
        console.log('Step 1: Login as mandor...');
        const loginResponse = await axios.post('http://localhost:8080/graphql', {
            query: `mutation { 
                webLogin(input: { 
                    identifier: "mandor", 
                    password: "demo123" 
                }) { 
                    success 
                    user { id username role } 
                    message 
                } 
            }`
        }, {
            headers: { 'Content-Type': 'application/json' },
            withCredentials: true
        });

        if (!loginResponse.data.data?.webLogin?.success) {
            console.error('Login failed:', loginResponse.data);
            return;
        }

        const user = loginResponse.data.data.webLogin.user;
        console.log('Login successful:', user);

        // Get cookies from login response
        const cookies = loginResponse.headers['set-cookie'];
        const cookieHeader = cookies ? cookies.join('; ') : '';

        // 2. Test direct TPH query by block ID  
        console.log('\nStep 2: Testing direct TPH query...');
        const tphResponse = await axios.post('http://localhost:8080/graphql', {
            query: `query { 
                tphLocationsByBlock(blockId: "8aa6bac9-0790-4d08-abdb-2d92e1fb9311") { 
                    id nama kode lokasi status 
                } 
            }`
        }, {
            headers: { 
                'Content-Type': 'application/json',
                'Cookie': cookieHeader
            }
        });

        console.log('TPH Direct Query Result:', JSON.stringify(tphResponse.data, null, 2));

    } catch (error) {
        console.error('Test failed:', error.response?.data || error.message);
    }
}

testTPHDirectly();
