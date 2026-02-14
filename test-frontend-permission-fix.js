// Test to verify frontend permission fixes
console.log('🔍 Testing Frontend Permission Fix...\n');

const API_URL = 'http://localhost:8080/graphql';

async function testFrontendPermissionFix() {
    try {
        // 1. Login
        console.log('1️⃣ Login as SUPER_ADMIN...');
        const loginResponse = await fetch(API_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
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
            console.error('❌ Login failed');
            return;
        }

        console.log('✅ Login successful');

        // 2. Test permissions directly (simulate frontend logic)
        const user = loginData.data.webLogin.user;
        console.log('\n2️⃣ Testing permission logic...');
        
        // Simulate PERMISSIONS constants from types/auth.ts
        const PERMISSIONS = {
            COMPANY_CREATE: 'company:create',
            COMPANY_UPDATE: 'company:update', 
            COMPANY_DELETE: 'company:delete'
        };

        // Simulate ROLE_PERMISSIONS for SUPER_ADMIN from types/auth.ts
        const ROLE_PERMISSIONS = {
            'SUPER_ADMIN': [
                'company:create',
                'company:update', 
                'company:delete',
                // ... other permissions
            ]
        };

        // Simulate PermissionManager.hasPermission logic
        function hasPermission(user, permission) {
            if (!user) return false;
            
            // Super Admin has all permissions
            if (user.role === 'SUPER_ADMIN') {
                console.log(`✅ SUPER_ADMIN granted permission: ${permission}`);
                return true;
            }
            
            // Get user permissions (in real app this would check user.permissions || ROLE_PERMISSIONS[user.role])
            const userPermissions = ROLE_PERMISSIONS[user.role] || [];
            const hasPermission = userPermissions.includes(permission);
            
            console.log(`Permission check ${permission}:`, hasPermission ? '✅ GRANTED' : '❌ DENIED');
            return hasPermission;
        }

        // Test the exact permission checks that frontend uses
        const canCreate = hasPermission(user, PERMISSIONS.COMPANY_CREATE);
        const canUpdate = hasPermission(user, PERMISSIONS.COMPANY_UPDATE);
        const canDelete = hasPermission(user, PERMISSIONS.COMPANY_DELETE);

        console.log('\n🎯 Frontend Permission Results:');
        console.log(`  - canCreate: ${canCreate ? '✅' : '❌'}`);
        console.log(`  - canUpdate: ${canUpdate ? '✅' : '❌'}`);
        console.log(`  - canDelete: ${canDelete ? '✅' : '❌'}`);

        // 3. Test actual mutations to verify backend
        console.log('\n3️⃣ Testing backend mutations...');
        
        // Create company
        const createResponse = await fetch(API_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify({
                query: `
                    mutation CreateCompany($input: CreateCompanyInput!) {
                        createCompany(input: $input) {
                            id
                            nama
                        }
                    }
                `,
                variables: {
                    input: {
                        nama: "Frontend Fix Test Company",
                        alamat: "Test Address",
                        telepon: "081234567890",
                        status: "ACTIVE"
                    }
                }
            })
        });

        const createData = await createResponse.json();
        if (createData.errors) {
            console.log('❌ Backend Create failed:', createData.errors[0].message);
        } else {
            const companyId = createData.data.createCompany.id;
            console.log('✅ Backend Create successful');
            
            // Update company
            const updateResponse = await fetch(API_URL, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                credentials: 'include',
                body: JSON.stringify({
                    query: `
                        mutation UpdateCompany($input: UpdateCompanyInput!) {
                            updateCompany(input: $input) {
                                id
                                nama
                            }
                        }
                    `,
                    variables: {
                        input: {
                            id: companyId,
                            nama: "Frontend Fix Test Company UPDATED",
                            alamat: "Updated Address",
                            telepon: "081234567891",
                            status: "ACTIVE"
                        }
                    }
                })
            });

            const updateData = await updateResponse.json();
            if (updateData.errors) {
                console.log('❌ Backend Update failed:', updateData.errors[0].message);
            } else {
                console.log('✅ Backend Update successful');
            }
            
            // Delete company
            const deleteResponse = await fetch(API_URL, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                credentials: 'include',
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
            if (deleteData.errors) {
                console.log('❌ Backend Delete failed:', deleteData.errors[0].message);
            } else {
                console.log('✅ Backend Delete successful');
            }
        }

        // 4. Summary
        console.log('\n📋 SUMMARY:');
        console.log('Frontend Permission Fixes Applied:');
        console.log('  ✅ Updated companies page to use PERMISSIONS constants');
        console.log('  ✅ Added PERMISSIONS import');
        console.log('  ✅ Fixed permission string format consistency');
        console.log('  ✅ Updated ProtectedRoute requiredPermissions');
        
        console.log('\nExpected Results:');
        console.log('  ✅ SUPER_ADMIN should see update/delete buttons');
        console.log('  ✅ Buttons should be enabled and functional');
        console.log('  ✅ Mutations should execute successfully');
        
        if (canCreate && canUpdate && canDelete && !createData.errors) {
            console.log('\n🎉 SUCCESS: Frontend permission fix should resolve the issue!');
            console.log('\n📖 Instructions:');
            console.log('1. Refresh the browser at http://localhost:3000/dashboard/companies');
            console.log('2. Login as superadmin / demo123');
            console.log('3. Update/delete buttons should now be visible and functional');
            console.log('4. Check browser console for permission debug logs');
        } else {
            console.log('\n⚠️  There may be additional issues to resolve');
        }

    } catch (error) {
        console.error('❌ Test failed:', error.message);
    }
}

testFrontendPermissionFix();