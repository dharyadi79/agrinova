const { createHmac } = require('crypto');

// Test SUPER_ADMIN company CRUD functionality
async function testSuperAdminCompanyCRUD() {
    console.log('🔍 Testing SUPER_ADMIN Company CRUD Functionality...\n');

    const graphqlEndpoint = 'http://localhost:8080/graphql';
    let authToken = null;
    let testCompanyId = null;

    try {
        // Step 1: Login as SUPER_ADMIN
        console.log('1️⃣ Logging in as SUPER_ADMIN...');
        const loginResponse = await fetch(graphqlEndpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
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
                        password: "admin123"
                    }
                }
            })
        });

        const loginData = await loginResponse.json();
        if (loginData.errors) {
            console.error('❌ Login failed:', loginData.errors);
            return;
        }

        // Web login doesn't return accessToken directly, need to get from cookies
        // For testing, we'll extract from cookie header or use a different approach
        const user = loginData.data.webLogin.user;
        console.log(`✅ Login successful:`, {
            id: user.id,
            username: user.username,
            role: user.role,
            companyId: user.companyId
        });

        // Step 2: Create a test company
        console.log('\n2️⃣ Creating test company...');
        const createResponse = await fetch(graphqlEndpoint, {
            method: 'POST',
            headers: { 
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${authToken}`
            },
            body: JSON.stringify({
                query: `
                    mutation CreateCompany($input: CreateCompanyInput!) {
                        createCompany(input: $input) {
                            id
                            nama
                            alamat
                            telepon
                            status
                        }
                    }
                `,
                variables: {
                    input: {
                        nama: "Test Company CRUD",
                        alamat: "Test Address 123",
                        telepon: "08123456789",
                        status: "ACTIVE"
                    }
                }
            })
        });

        const createData = await createResponse.json();
        if (createData.errors) {
            console.error('❌ Create company failed:', createData.errors);
            return;
        }

        testCompanyId = createData.data.createCompany.id;
        console.log('✅ Company created:', createData.data.createCompany);

        // Step 3: Update the company (THIS WAS THE ISSUE)
        console.log('\n3️⃣ Updating test company...');
        const updateResponse = await fetch(graphqlEndpoint, {
            method: 'POST',
            headers: { 
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${authToken}`
            },
            body: JSON.stringify({
                query: `
                    mutation UpdateCompany($input: UpdateCompanyInput!) {
                        updateCompany(input: $input) {
                            id
                            nama
                            alamat
                            telepon
                            status
                        }
                    }
                `,
                variables: {
                    input: {
                        id: testCompanyId,
                        nama: "Test Company UPDATED",
                        alamat: "Updated Address 456",
                        telepon: "08987654321",
                        status: "ACTIVE"
                    }
                }
            })
        });

        const updateData = await updateResponse.json();
        if (updateData.errors) {
            console.error('❌ Update company failed:', updateData.errors);
            // Don't return, continue to test delete
        } else {
            console.log('✅ Company updated:', updateData.data.updateCompany);
        }

        // Step 4: Delete the company (THIS SHOULD WORK NOW)
        console.log('\n4️⃣ Deleting test company...');
        const deleteResponse = await fetch(graphqlEndpoint, {
            method: 'POST',
            headers: { 
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${authToken}`
            },
            body: JSON.stringify({
                query: `
                    mutation DeleteCompany($id: ID!) {
                        deleteCompany(id: $id)
                    }
                `,
                variables: {
                    id: testCompanyId
                }
            })
        });

        const deleteData = await deleteResponse.json();
        if (deleteData.errors) {
            console.error('❌ Delete company failed:', deleteData.errors);
        } else {
            console.log('✅ Company deleted:', deleteData.data.deleteCompany);
        }

        console.log('\n🎯 Test Summary:');
        console.log('   - Login as SUPER_ADMIN: ✅');
        console.log('   - Create Company: ✅');
        console.log(`   - Update Company: ${updateData.errors ? '❌' : '✅'}`);
        console.log(`   - Delete Company: ${deleteData.errors ? '❌' : '✅'}`);

        if (!updateData.errors && !deleteData.errors) {
            console.log('\n🎉 SUCCESS: SUPER_ADMIN can now update/delete companies!');
        } else {
            console.log('\n⚠️  ISSUES REMAINING: Check error messages above');
        }

    } catch (error) {
        console.error('❌ Test failed with error:', error.message);
    }
}

// Run the test
testSuperAdminCompanyCRUD();