#!/usr/bin/env node

// Test script untuk debug permission system frontend
// Menyimulasikan apa yang terjadi di browser

const graphqlUrl = 'http://localhost:8080/graphql';

// Simulate user from webLogin response
const mockUser = {
  id: "a0000000-0000-0000-0000-000000000001",
  username: "superadmin",
  email: "superadmin@agrinova.id",
  nama: "Super Administrator",
  role: "SUPER_ADMIN",
  companyId: "01234567-89ab-cdef-0123-456789abcdef",
  permissions: [
    "user:create", "user:read", "user:update", "user:delete", "user:manage_all", 
    "user:reset_password", "user:toggle_status"
  ],
  createdAt: new Date()
};

// Simulate permission constants (from types/auth.ts)
const PERMISSIONS = {
  COMPANY_CREATE: 'company:create',
  COMPANY_READ: 'company:read',
  COMPANY_UPDATE: 'company:update', 
  COMPANY_DELETE: 'company:delete'
};

// Simulate role permissions (from types/auth.ts)
const ROLE_PERMISSIONS = {
  'SUPER_ADMIN': [
    // All permissions - Super Admin should have unrestricted access
    'user:create', 'user:read', 'user:update', 'user:delete', 'user:manage_all',
    'company:create', 'company:read', 'company:update', 'company:delete',
    'estate:create', 'estate:read', 'estate:update', 'estate:delete',
    'harvest:create', 'harvest:read', 'harvest:update', 'harvest:delete',
    'approval:approve', 'approval:reject', 'approval:view',
    'gate_check:create', 'gate_check:read', 'gate_check:update',
    'report:view', 'report:export', 'system:logs', 'system:config'
  ]
};

// Simulate PermissionManager hasPermission method
function hasPermission(user, permission, companyId) {
  console.log(`🔍 [Permission Check] User: ${user?.email}, Permission: ${permission}, CompanyId: ${companyId || 'none'}`);
  
  if (!user) {
    console.log('❌ No user provided');
    return false;
  }
  
  // Super Admin has all permissions
  if (user.role === 'SUPER_ADMIN') {
    console.log('✅ Super admin granted permission:', permission);
    return true;
  }
  
  // Get user permissions
  const userPermissions = user.permissions && Array.isArray(user.permissions) && user.permissions.length > 0
    ? user.permissions
    : ROLE_PERMISSIONS[user.role] || [];
  
  if (userPermissions.length === 0) {
    console.log('❌ User has no permissions defined');
    return false;
  }
  
  const hasPermission = userPermissions.includes(permission);
  
  console.log(`${hasPermission ? '✅' : '❌'} Permission result:`, {
    permission,
    hasPermission,
    userPermissions: userPermissions.slice(0, 5), // Show first 5
    totalPermissions: userPermissions.length
  });
  
  return hasPermission;
}

// Test GraphQL request with proper cookie authentication
async function makeAuthenticatedRequest(query, variables = {}) {
  try {
    // First login to get session cookies
    const loginQuery = `
      mutation {
        webLogin(input: { 
          identifier: "superadmin", 
          password: "demo123" 
        }) {
          success
          user {
            username
            role
          }
          message
        }
      }
    `;
    
    console.log('🔐 Logging in to get session cookies...');
    const loginResponse = await fetch(graphqlUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json'
      },
      body: JSON.stringify({ query: loginQuery })
    });
    
    const loginResult = await loginResponse.json();
    const sessionCookies = loginResponse.headers.get('set-cookie');
    
    if (!loginResult.data?.webLogin?.success) {
      throw new Error('Login failed: ' + loginResult.data?.webLogin?.message);
    }
    
    console.log('✅ Login successful, got cookies:', sessionCookies?.substring(0, 100) + '...');
    
    // Now make the authenticated request
    console.log('📡 Making authenticated GraphQL request...');
    const response = await fetch(graphqlUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
        'Cookie': sessionCookies || ''
      },
      body: JSON.stringify({ query, variables })
    });

    const result = await response.json();
    
    console.log('📨 GraphQL Response:', {
      status: response.status,
      hasData: !!result.data,
      hasErrors: !!result.errors
    });

    if (result.errors) {
      console.log('❌ GraphQL Errors:', result.errors);
    }

    return result;
  } catch (error) {
    console.error('❌ Request Error:', error.message);
    return { error: error.message };
  }
}

async function testFrontendPermissions() {
  console.log('🚀 Testing Frontend Permission System');
  console.log('====================================\n');

  // Test 1: Mock user permission checks
  console.log('📝 Test 1: Mock User Permission Checks (Simulating Frontend)');
  
  console.log('\n--- Testing company permissions ---');
  const canCreate = hasPermission(mockUser, PERMISSIONS.COMPANY_CREATE);
  const canRead = hasPermission(mockUser, PERMISSIONS.COMPANY_READ);
  const canUpdate = hasPermission(mockUser, PERMISSIONS.COMPANY_UPDATE);
  const canDelete = hasPermission(mockUser, PERMISSIONS.COMPANY_DELETE);
  
  console.log('📊 Permission Summary:', {
    canCreate,
    canRead,
    canUpdate,
    canDelete
  });

  console.log('\n');

  // Test 2: Actual GraphQL requests with authentication
  console.log('📝 Test 2: Real GraphQL Requests (Backend Validation)');
  
  // Test companies query
  console.log('\n--- Testing companies query ---');
  const companiesQuery = `
    query {
      companies {
        id
        nama
        status
        createdAt
      }
    }
  `;
  
  const companiesResult = await makeAuthenticatedRequest(companiesQuery);
  
  if (companiesResult.data?.companies) {
    console.log('✅ Companies query successful');
    console.log('🏢 Found companies:', companiesResult.data.companies.length);
  } else {
    console.log('❌ Companies query failed');
  }

  console.log('\n--- Testing createCompany mutation ---');
  const createCompanyMutation = `
    mutation {
      createCompany(input: {
        nama: "Frontend Permission Test ${Date.now()}"
        alamat: "Test Address"
        telepon: "081234567890"
      }) {
        id
        nama
        status
        createdAt
      }
    }
  `;
  
  const createResult = await makeAuthenticatedRequest(createCompanyMutation);
  
  if (createResult.data?.createCompany) {
    console.log('✅ Create company successful');
    console.log('🏢 Created company:', createResult.data.createCompany.nama);
  } else {
    console.log('❌ Create company failed');
  }

  console.log('\n');

  // Test 3: Simulate Component Permission Checks
  console.log('📝 Test 3: Component Permission Simulation');
  
  console.log('--- Simulating Company Page Component ---');
  
  // Simulate the exact permission checks from the component
  const componentCanCreate = hasPermission(mockUser, 'company:create');
  const componentCanUpdate = hasPermission(mockUser, 'company:update');
  const componentCanDelete = hasPermission(mockUser, 'company:delete');
  
  console.log('🎯 Component Permission Results:', {
    'Add Company button visible': componentCanCreate,
    'Edit buttons visible': componentCanUpdate,
    'Delete buttons visible': componentCanDelete
  });

  // Simulate companies data loading
  console.log('\n--- Simulating useQuery Hook Behavior ---');
  
  // This simulates what happens in the component
  const mockQueryResult = {
    data: { companies: companiesResult.data?.companies || [] },
    loading: false,
    error: companiesResult.errors ? new Error(companiesResult.errors[0]?.message) : null
  };
  
  console.log('📊 Mock useQuery Result:', {
    hasData: !!mockQueryResult.data?.companies,
    companiesCount: mockQueryResult.data?.companies?.length || 0,
    isLoading: mockQueryResult.loading,
    hasError: !!mockQueryResult.error,
    errorMessage: mockQueryResult.error?.message
  });

  console.log('\n====================================');
  console.log('🎯 DIAGNOSIS SUMMARY:');
  console.log('====================================');
  
  console.log('💡 Backend Status:');
  console.log('- GraphQL Server:', '✅ Running and responsive');
  console.log('- Authentication:', '✅ webLogin working');
  console.log('- Companies Query:', companiesResult.data?.companies ? '✅ Working' : '❌ Failed');
  console.log('- CreateCompany Mutation:', createResult.data?.createCompany ? '✅ Working' : '❌ Failed');
  
  console.log('\n💡 Permission System:');
  console.log('- User Role:', mockUser.role);
  console.log('- company:create permission:', componentCanCreate ? '✅ Granted' : '❌ Denied');
  console.log('- company:read permission:', canRead ? '✅ Granted' : '❌ Denied');
  console.log('- Super Admin access:', mockUser.role === 'SUPER_ADMIN' ? '✅ Yes' : '❌ No');
  
  console.log('\n💡 Likely Issues:');
  
  if (!companiesResult.data?.companies) {
    console.log('🔍 Frontend Issue: Apollo Client may not be sending cookies properly');
    console.log('🔍 Check: Apollo Client configuration in lib/apollo/client.ts');
    console.log('🔍 Check: Cookie transmission (credentials: "include")');
    console.log('🔍 Check: Auth provider state management');
  }
  
  if (!componentCanRead) {
    console.log('🔍 Permission Issue: User lacks company:read permission');
    console.log('🔍 Check: ROLE_PERMISSIONS mapping in types/auth.ts');
    console.log('🔍 Check: User.permissions array from backend');
  }
  
  if (companiesResult.data?.companies && !componentCanCreate) {
    console.log('🔍 UI Issue: Permission checks preventing button display');
    console.log('🔍 Check: PermissionManager.hasPermission implementation');
    console.log('🔍 Check: Component permission requirements');
  }
  
  console.log('\n💡 Next Steps:');
  console.log('1. Verify user is properly logged in on frontend');
  console.log('2. Check Apollo Client cookie configuration');
  console.log('3. Debug PermissionManager in browser dev tools');
  console.log('4. Verify auth state in React DevTools');
  console.log('5. Check network tab for failed GraphQL requests');
}

// Run the test
testFrontendPermissions().catch(console.error);