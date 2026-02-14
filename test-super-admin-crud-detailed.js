// Detailed test for SUPER_ADMIN company CRUD operations
// Test with proper authentication and error capture

async function testSuperAdminCRUDDetailed() {
    console.log('🔍 Testing SUPER_ADMIN Company CRUD Operations...\n');

    const graphqlEndpoint = 'http://localhost:8080/graphql';
    let authToken = null;
    let testCompanyId = null;

    try {
        // Step 1: Get authentication token using web login
        console.log('1️⃣ Authenticating as SUPER_ADMIN...');
        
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
                        password: "demo123"
                    }
                }
            })
        });

        const loginData = await loginResponse.json();
        console.log('Login response:', JSON.stringify(loginData, null, 2));

        if (loginData.errors) {
            console.error('❌ Login failed:', loginData.errors);
            return;
        }

        if (!loginData.data?.webLogin?.success) {
            console.error('❌ Login unsuccessful:', loginData.data?.webLogin?.message);
            return;
        }

        const user = loginData.data.webLogin.user;
        console.log('✅ Login successful:', user);

        // Extract cookies for subsequent requests
        const setCookieHeader = loginResponse.headers.get('set-cookie');
        console.log('Set-Cookie header:', setCookieHeader);

        // Step 2: Create a test company
        console.log('\n2️⃣ Creating test company...');
        const createResponse = await fetch(graphqlEndpoint, {
            method: 'POST',
            headers: { 
                'Content-Type': 'application/json',
                'Cookie': setCookieHeader || ''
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
                        nama: "Test Company CRUD Detailed",
                        alamat: "Test Address 123",
                        telepon: "08123456789",
                        status: "ACTIVE"
                    }
                }
            })
        });

        const createData = await createResponse.json();
        console.log('Create response:', JSON.stringify(createData, null, 2));

        if (createData.errors) {
            console.error('❌ Create company failed:', createData.errors);
            return;
        }

        testCompanyId = createData.data.createCompany.id;
        console.log('✅ Company created with ID:', testCompanyId);

        // Step 3: Update the company
        console.log('\n3️⃣ Updating test company...');
        const updateResponse = await fetch(graphqlEndpoint, {
            method: 'POST',
            headers: { 
                'Content-Type': 'application/json',
                'Cookie': setCookieHeader || ''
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
        console.log('Update response:', JSON.stringify(updateData, null, 2));

        if (updateData.errors) {
            console.error('❌ Update company failed:');
            updateData.errors.forEach((error, index) => {
                console.error(`   Error ${index + 1}:`, error.message);
                console.error(`   Extensions:`, error.extensions);
            });
        } else {
            console.log('✅ Company updated successfully:', updateData.data.updateCompany);
        }

        // Step 4: Delete the company
        console.log('\n4️⃣ Deleting test company...');
        const deleteResponse = await fetch(graphqlEndpoint, {
            method: 'POST',
            headers: { 
                'Content-Type': 'application/json',
                'Cookie': setCookieHeader || ''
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
        console.log('Delete response:', JSON.stringify(deleteData, null, 2));

        if (deleteData.errors) {
            console.error('❌ Delete company failed:');
            deleteData.errors.forEach((error, index) => {
                console.error(`   Error ${index + 1}:`, error.message);
                console.error(`   Extensions:`, error.extensions);
            });
        } else {
            console.log('✅ Company deleted successfully:', deleteData.data.deleteCompany);
        }

        // Step 5: Summary
        console.log('\n🎯 Test Summary:');
        console.log('   - Login as SUPER_ADMIN: ✅');
        console.log('   - Create Company: ✅');
        console.log(`   - Update Company: ${updateData.errors ? '❌' : '✅'}`);
        console.log(`   - Delete Company: ${deleteData.errors ? '❌' : '✅'}`);

        if (!updateData.errors && !deleteData.errors) {
            console.log('\n🎉 SUCCESS: All SUPER_ADMIN company operations work!');
        } else {
            console.log('\n⚠️  ISSUES FOUND: Check error details above');
        }

    } catch (error) {
        console.error('❌ Test failed with error:', error.message);
        console.error('Stack trace:', error.stack);
    }
}

// Run the test
testSuperAdminCRUDDetailed();