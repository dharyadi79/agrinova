// Test to compare headers and auth between different approaches
const { createHmac } = require('crypto');

async function testHeadersComparison() {
    console.log('🔍 Testing Headers & Authentication Approaches...\n');

    const graphqlEndpoint = 'http://localhost:8080/graphql';

    try {
        // Test 1: Direct cookie-based auth (simulating frontend)
        console.log('1️⃣ Testing cookie-based authentication (frontend style)...');
        
        const loginResponse = await fetch(graphqlEndpoint, {
            method: 'POST',
            headers: { 
                'Content-Type': 'application/json',
                'User-Agent': 'Mozilla/5.0 (compatible; Frontend-Test)'
            },
            body: JSON.stringify({
                query: `
                    mutation WebLogin($input: WebLoginInput!) {
                        webLogin(input: $input) {
                            success
                            message
                            user { 
                                id
                                username 
                                role 
                                companyId
                            }
                        }
                    }
                `,
                variables: {
                    input: {
                        identifier: "superadmin",
                        password: "demo123"
                    }
                }
            })
        });

        const loginData = await loginResponse.json();
        
        if (!loginData.data?.webLogin?.success) {
            console.error('❌ Login failed:', loginData);
            return;
        }

        console.log('✅ Login successful');
        const cookies = loginResponse.headers.get('set-cookie');
        console.log('🍪 Received cookies:', cookies?.substring(0, 100) + '...');

        // Test 2: Test company operations with cookies
        console.log('\n2️⃣ Testing company operations with cookies...');

        // Create company
        console.log('Creating company...');
        const createResponse = await fetch(graphqlEndpoint, {
            method: 'POST',
            headers: { 
                'Content-Type': 'application/json',
                'Cookie': cookies || '',
                'User-Agent': 'Mozilla/5.0 (compatible; Frontend-Test)',
                'Referer': 'http://localhost:3000'
            },
            body: JSON.stringify({
                query: `
                    mutation CreateCompany($input: CreateCompanyInput!) {
                        createCompany(input: $input) {
                            id
                            nama
                            status
                        }
                    }
                `,
                variables: {
                    input: {
                        nama: "Header Test Company",
                        alamat: "Test Address",
                        telepon: "081234567890",
                        status: "ACTIVE"
                    }
                }
            })
        });

        const createData = await createResponse.json();
        console.log('Create response:', createData.errors ? '❌ FAILED' : '✅ SUCCESS');
        if (createData.errors) {
            console.log('Create errors:', createData.errors);
            return;
        }

        const companyId = createData.data.createCompany.id;
        console.log('Company ID:', companyId);

        // Update company
        console.log('\nUpdating company...');
        const updateResponse = await fetch(graphqlEndpoint, {
            method: 'POST',
            headers: { 
                'Content-Type': 'application/json',
                'Cookie': cookies || '',
                'User-Agent': 'Mozilla/5.0 (compatible; Frontend-Test)',
                'Referer': 'http://localhost:3000',
                'X-Requested-With': 'XMLHttpRequest'
            },
            body: JSON.stringify({
                query: `
                    mutation UpdateCompany($input: UpdateCompanyInput!) {
                        updateCompany(input: $input) {
                            id
                            nama
                            status
                        }
                    }
                `,
                variables: {
                    input: {
                        id: companyId,
                        nama: "Header Test Company UPDATED",
                        alamat: "Updated Address",
                        telepon: "081234567891",
                        status: "ACTIVE"
                    }
                }
            })
        });

        const updateData = await updateResponse.json();
        console.log('Update response:', updateData.errors ? '❌ FAILED' : '✅ SUCCESS');
        if (updateData.errors) {
            console.log('Update errors:', JSON.stringify(updateData.errors, null, 2));
        }

        // Delete company  
        console.log('\nDeleting company...');
        const deleteResponse = await fetch(graphqlEndpoint, {
            method: 'POST',
            headers: { 
                'Content-Type': 'application/json',
                'Cookie': cookies || '',
                'User-Agent': 'Mozilla/5.0 (compatible; Frontend-Test)',
                'Referer': 'http://localhost:3000',
                'X-Requested-With': 'XMLHttpRequest'
            },
            body: JSON.stringify({
                query: `
                    mutation DeleteCompany($id: ID!) {
                        deleteCompany(id: $id)
                    }
                `,
                variables: {
                    id: companyId
                }
            })
        });

        const deleteData = await deleteResponse.json();
        console.log('Delete response:', deleteData.errors ? '❌ FAILED' : '✅ SUCCESS');
        if (deleteData.errors) {
            console.log('Delete errors:', JSON.stringify(deleteData.errors, null, 2));
        }

        // Test 3: Check GraphQL introspection
        console.log('\n3️⃣ Testing GraphQL schema access...');
        const introspectionResponse = await fetch(graphqlEndpoint, {
            method: 'POST',
            headers: { 
                'Content-Type': 'application/json',
                'Cookie': cookies || ''
            },
            body: JSON.stringify({
                query: `
                    query {
                        __schema {
                            mutationType {
                                fields {
                                    name
                                    description
                                }
                            }
                        }
                    }
                `
            })
        });

        const introspectionData = await introspectionResponse.json();
        if (introspectionData.data) {
            const companyMutations = introspectionData.data.__schema.mutationType.fields
                .filter(field => field.name.toLowerCase().includes('company'))
                .map(field => `${field.name}: ${field.description || 'No description'}`);
            
            console.log('✅ Available company mutations:');
            companyMutations.forEach(mutation => console.log(`  - ${mutation}`));
        }

        console.log('\n🎯 Summary:');
        console.log('  - Cookie authentication: ✅');
        console.log(`  - Create company: ${createData.errors ? '❌' : '✅'}`);
        console.log(`  - Update company: ${updateData.errors ? '❌' : '✅'}`);
        console.log(`  - Delete company: ${deleteData.errors ? '❌' : '✅'}`);

    } catch (error) {
        console.error('❌ Test failed:', error.message);
    }
}

// Run the test
testHeadersComparison();