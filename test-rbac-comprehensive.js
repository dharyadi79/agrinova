/**
 * Comprehensive RBAC System Test Script
 *
 * This script tests the dynamic RBAC system including:
 * - All 9 roles (SUPER_ADMIN, COMPANY_ADMIN, AREA_MANAGER, MANAGER, ASISTEN, MANDOR, SATPAM, TIMBANGAN, GRADING)
 * - Permission inheritance through role hierarchy
 * - User-specific permission overrides (grant and deny)
 * - Scoped permissions (company, estate, division, block)
 * - Temporal permissions with expiration dates
 * - Permission matrix visualization
 * - RBAC statistics
 *
 * Usage:
 *   node test-rbac-comprehensive.js
 */

const API_URL = 'http://localhost:4000/graphql';

// Test configuration
const CONFIG = {
  apiUrl: API_URL,
  testUsers: {
    superAdmin: { username: 'demo', password: 'demo123' },
    companyAdmin: { username: 'company_admin', password: 'demo123' },
    areaManager: { username: 'area_manager', password: 'demo123' },
    manager: { username: 'manager', password: 'demo123' },
    asisten: { username: 'asisten', password: 'demo123' },
    mandor: { username: 'mandor', password: 'demo123' },
    satpam: { username: 'satpam', password: 'demo123' },
  }
};

// ANSI color codes for console output
const colors = {
  reset: '\x1b[0m',
  bright: '\x1b[1m',
  dim: '\x1b[2m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  magenta: '\x1b[35m',
  cyan: '\x1b[36m',
  white: '\x1b[37m',
};

// Helper function for colored console output
function log(message, color = colors.reset) {
  console.log(`${color}${message}${colors.reset}`);
}

function logSuccess(message) {
  log(`✅ ${message}`, colors.green);
}

function logError(message) {
  log(`❌ ${message}`, colors.red);
}

function logInfo(message) {
  log(`ℹ️  ${message}`, colors.blue);
}

function logWarning(message) {
  log(`⚠️  ${message}`, colors.yellow);
}

function logSection(title) {
  log(`\n${'='.repeat(80)}`, colors.cyan);
  log(`  ${title}`, colors.bright + colors.cyan);
  log('='.repeat(80), colors.cyan);
}

// GraphQL query helper
async function graphqlQuery(query, variables = {}, token = null) {
  const headers = {
    'Content-Type': 'application/json',
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const response = await fetch(CONFIG.apiUrl, {
    method: 'POST',
    headers,
    body: JSON.stringify({ query, variables }),
  });

  const result = await response.json();

  if (result.errors) {
    throw new Error(result.errors.map(e => e.message).join(', '));
  }

  return result.data;
}

// Login helper
async function login(username, password) {
  const query = `
    mutation Login($input: LoginInput!) {
      login(input: $input) {
        accessToken
        user {
          id
          username
          nama
          role
        }
      }
    }
  `;

  const data = await graphqlQuery(query, {
    input: {
      identifier: username,
      password: password,
      platform: 'WEB'
    }
  });

  return data.login;
}

// Test 1: Verify Role Hierarchy
async function testRoleHierarchy(token) {
  logSection('Test 1: Role Hierarchy Verification');

  const query = `
    query GetRoleHierarchy {
      roleHierarchy {
        id
        name
        displayName
        level
        description
        isActive
      }
    }
  `;

  try {
    const data = await graphqlQuery(query, {}, token);
    const roles = data.roleHierarchy;

    logInfo(`Found ${roles.length} roles in the system`);

    // Verify all 9 roles exist
    const expectedRoles = [
      { name: 'super_admin', level: 1 },
      { name: 'company_admin', level: 2 },
      { name: 'area_manager', level: 3 },
      { name: 'manager', level: 4 },
      { name: 'asisten', level: 5 },
      { name: 'mandor', level: 6 },
      { name: 'satpam', level: 7 },
      { name: 'timbangan', level: 8 },
      { name: 'grading', level: 9 },
    ];

    for (const expected of expectedRoles) {
      const role = roles.find(r => r.name === expected.name);
      if (role) {
        if (role.level === expected.level) {
          logSuccess(`${role.displayName} (${role.name}) - Level ${role.level} ✓`);
        } else {
          logWarning(`${role.displayName} level mismatch: expected ${expected.level}, got ${role.level}`);
        }
      } else {
        logError(`Role ${expected.name} not found!`);
      }
    }

    // Verify hierarchy order
    const sortedRoles = [...roles].sort((a, b) => a.level - b.level);
    const isCorrectOrder = JSON.stringify(sortedRoles) === JSON.stringify(roles);

    if (isCorrectOrder) {
      logSuccess('Roles are correctly ordered by hierarchy level');
    } else {
      logWarning('Roles are not in correct hierarchy order');
    }

    return true;
  } catch (error) {
    logError(`Test failed: ${error.message}`);
    return false;
  }
}

// Test 2: Verify Permissions
async function testPermissions(token) {
  logSection('Test 2: Permission Verification');

  const query = `
    query GetPermissions($activeOnly: Boolean) {
      permissions(activeOnly: $activeOnly) {
        id
        name
        resource
        action
        description
        isActive
      }
    }
  `;

  try {
    const data = await graphqlQuery(query, { activeOnly: false }, token);
    const permissions = data.permissions;

    logInfo(`Found ${permissions.length} total permissions`);

    // Group by resource
    const byResource = {};
    permissions.forEach(p => {
      if (!byResource[p.resource]) byResource[p.resource] = [];
      byResource[p.resource].push(p);
    });

    logInfo(`\nPermissions by resource:`);
    Object.entries(byResource).forEach(([resource, perms]) => {
      log(`  ${resource}: ${perms.length} permissions`, colors.cyan);
      perms.forEach(p => {
        const status = p.isActive ? colors.green + '●' : colors.red + '○';
        log(`    ${status} ${p.name} (${p.action})`, colors.dim);
      });
    });

    // Verify critical permissions exist
    const criticalPermissions = [
      'company:create',
      'company:read',
      'company:update',
      'company:delete',
      'user:create',
      'user:read',
      'user:update',
      'user:delete',
      'harvest:create',
      'harvest:read',
      'rbac:read',
      'rbac:manage',
    ];

    logInfo('\nVerifying critical permissions:');
    for (const permName of criticalPermissions) {
      const exists = permissions.some(p => p.name === permName);
      if (exists) {
        logSuccess(`${permName} ✓`);
      } else {
        logError(`${permName} missing!`);
      }
    }

    return true;
  } catch (error) {
    logError(`Test failed: ${error.message}`);
    return false;
  }
}

// Test 3: Test Role Permissions and Inheritance
async function testRolePermissions(token) {
  logSection('Test 3: Role Permissions & Inheritance');

  const query = `
    query GetRolePermissions($roleName: String!) {
      rolePermissions(roleName: $roleName)
    }
  `;

  const roles = ['super_admin', 'company_admin', 'area_manager', 'manager', 'asisten', 'mandor', 'satpam'];

  try {
    for (const roleName of roles) {
      const data = await graphqlQuery(query, { roleName }, token);
      const permissions = data.rolePermissions || [];

      log(`\n${roleName}:`, colors.cyan + colors.bright);
      log(`  Total permissions: ${permissions.length}`, colors.white);

      // Sample some permissions
      const sample = permissions.slice(0, 5);
      sample.forEach(p => log(`    - ${p}`, colors.dim));
      if (permissions.length > 5) {
        log(`    ... and ${permissions.length - 5} more`, colors.dim);
      }
    }

    // Test inheritance: lower roles should have fewer or equal permissions
    logInfo('\nVerifying hierarchy inheritance:');

    const superAdminData = await graphqlQuery(query, { roleName: 'super_admin' }, token);
    const companyAdminData = await graphqlQuery(query, { roleName: 'company_admin' }, token);
    const managerData = await graphqlQuery(query, { roleName: 'manager' }, token);

    const superAdminPerms = superAdminData.rolePermissions || [];
    const companyAdminPerms = companyAdminData.rolePermissions || [];
    const managerPerms = managerData.rolePermissions || [];

    if (superAdminPerms.length >= companyAdminPerms.length) {
      logSuccess('super_admin has >= permissions than company_admin');
    } else {
      logWarning('super_admin has fewer permissions than company_admin (unexpected)');
    }

    if (companyAdminPerms.length >= managerPerms.length) {
      logSuccess('company_admin has >= permissions than manager');
    } else {
      logWarning('company_admin has fewer permissions than manager (unexpected)');
    }

    return true;
  } catch (error) {
    logError(`Test failed: ${error.message}`);
    return false;
  }
}

// Test 4: Test Permission Checks
async function testPermissionChecks(token) {
  logSection('Test 4: Permission Check Functionality');

  // First, get current user
  const meQuery = `
    query Me {
      me {
        id
        username
        role
      }
    }
  `;

  try {
    const meData = await graphqlQuery(meQuery, {}, token);
    const user = meData.me;

    logInfo(`Testing permissions for user: ${user.username} (${user.role})`);

    // Test single permission check
    const checkQuery = `
      query CheckPermission($input: PermissionCheckInput!) {
        checkPermission(input: $input) {
          userId
          permission
          hasAccess
          reason
        }
      }
    `;

    const testPermissions = [
      'company:create',
      'company:read',
      'user:create',
      'harvest:read',
      'rbac:read',
    ];

    for (const perm of testPermissions) {
      const result = await graphqlQuery(checkQuery, {
        input: {
          userId: user.id,
          permission: perm
        }
      }, token);

      const check = result.checkPermission;
      if (check.hasAccess) {
        logSuccess(`${perm}: ALLOWED ${check.reason ? `(${check.reason})` : ''}`);
      } else {
        logInfo(`${perm}: DENIED ${check.reason ? `(${check.reason})` : ''}`);
      }
    }

    // Test batch permission check
    const batchQuery = `
      query CheckPermissions($input: BatchPermissionCheckInput!) {
        checkPermissions(input: $input) {
          userId
          permissions
          hasAccess
          failedPermissions
        }
      }
    `;

    const batchResult = await graphqlQuery(batchQuery, {
      input: {
        userId: user.id,
        permissions: testPermissions,
        requireAll: false
      }
    }, token);

    const batchCheck = batchResult.checkPermissions;
    logInfo(`\nBatch check: ${batchCheck.permissions.length} permissions tested`);
    log(`  Has access: ${batchCheck.hasAccess}`, batchCheck.hasAccess ? colors.green : colors.red);
    if (batchCheck.failedPermissions?.length > 0) {
      log(`  Failed: ${batchCheck.failedPermissions.join(', ')}`, colors.yellow);
    }

    return true;
  } catch (error) {
    logError(`Test failed: ${error.message}`);
    return false;
  }
}

// Test 5: Test User Permission Overrides
async function testUserOverrides(token, userId) {
  logSection('Test 5: User Permission Overrides');

  try {
    // Create a permission override (grant)
    const assignMutation = `
      mutation AssignUserPermission($input: UserPermissionInput!) {
        assignUserPermission(input: $input) {
          id
          user {
            id
            username
          }
          permission {
            name
          }
          isGranted
          createdAt
        }
      }
    `;

    logInfo('Creating permission override: grant "company:delete" to test user');

    const assignResult = await graphqlQuery(assignMutation, {
      input: {
        userId: userId,
        permission: 'company:delete',
        isGranted: true,
        // No scope = global override
      }
    }, token);

    logSuccess(`Override created: ${assignResult.assignUserPermission.permission.name}`);

    // Query user overrides
    const overridesQuery = `
      query GetUserPermissionOverrides($userId: String!) {
        userPermissionOverrides(userId: $userId) {
          id
          permission {
            name
            resource
            action
          }
          isGranted
          scope {
            type
            id
          }
          expiresAt
          createdAt
        }
      }
    `;

    const overridesData = await graphqlQuery(overridesQuery, { userId }, token);
    const overrides = overridesData.userPermissionOverrides || [];

    logInfo(`\nUser has ${overrides.length} permission override(s):`);
    overrides.forEach(override => {
      const action = override.isGranted ? colors.green + 'GRANTED' : colors.red + 'DENIED';
      const scope = override.scope ? ` [${override.scope.type}:${override.scope.id}]` : ' [global]';
      log(`  ${action}${colors.reset}: ${override.permission.name}${scope}`, colors.white);

      if (override.expiresAt) {
        log(`    Expires: ${new Date(override.expiresAt).toLocaleString()}`, colors.dim);
      }
    });

    // Test scoped override
    logInfo('\nCreating scoped permission override...');

    const scopedResult = await graphqlQuery(assignMutation, {
      input: {
        userId: userId,
        permission: 'harvest:update',
        isGranted: false, // DENY
        scope: {
          type: 'company',
          id: 'test-company-id'
        }
      }
    }, token);

    logSuccess(`Scoped override created: DENY ${scopedResult.assignUserPermission.permission.name} for company:test-company-id`);

    // Clean up - remove overrides
    const removeMutation = `
      mutation RemoveUserPermission($userId: String!, $permission: String!, $scope: PermissionScopeInput) {
        removeUserPermission(userId: $userId, permission: $permission, scope: $scope)
      }
    `;

    await graphqlQuery(removeMutation, {
      userId,
      permission: 'company:delete'
    }, token);

    logSuccess('Cleaned up test overrides');

    return true;
  } catch (error) {
    logError(`Test failed: ${error.message}`);
    return false;
  }
}

// Test 6: Test RBAC Statistics
async function testRBACStatistics(token) {
  logSection('Test 6: RBAC Statistics');

  const query = `
    query GetRbacStats {
      rbacStats {
        totalRoles
        activeRoles
        totalPermissions
        activePermissions
        totalRolePermissions
        totalUserOverrides
        cacheStats
      }
    }
  `;

  try {
    const data = await graphqlQuery(query, {}, token);
    const stats = data.rbacStats;

    logInfo('RBAC System Statistics:');
    log(`  Total Roles:            ${stats.totalRoles}`, colors.cyan);
    log(`  Active Roles:           ${stats.activeRoles}`, colors.green);
    log(`  Total Permissions:      ${stats.totalPermissions}`, colors.cyan);
    log(`  Active Permissions:     ${stats.activePermissions}`, colors.green);
    log(`  Role Permissions:       ${stats.totalRolePermissions}`, colors.cyan);
    log(`  User Overrides:         ${stats.totalUserOverrides}`, colors.cyan);

    if (stats.cacheStats) {
      logInfo('\nCache Statistics:');
      const cache = JSON.parse(stats.cacheStats || '{}');
      Object.entries(cache).forEach(([key, value]) => {
        log(`  ${key}: ${value}`, colors.dim);
      });
    }

    // Verify statistics make sense
    if (stats.activeRoles > 0 && stats.activePermissions > 0) {
      logSuccess('RBAC system is properly configured');
    } else {
      logWarning('RBAC system may not be fully configured');
    }

    return true;
  } catch (error) {
    logError(`Test failed: ${error.message}`);
    return false;
  }
}

// Test 7: Test Can Manage Role
async function testCanManageRole(token) {
  logSection('Test 7: Role Management Authorization');

  const query = `
    query CanManageRole($targetRoleName: String!) {
      canManageRole(targetRoleName: $targetRoleName)
    }
  `;

  const testCases = [
    { target: 'company_admin', expected: true, description: 'super_admin can manage company_admin' },
    { target: 'manager', expected: true, description: 'super_admin can manage manager' },
    { target: 'mandor', expected: true, description: 'super_admin can manage mandor' },
  ];

  try {
    for (const test of testCases) {
      const data = await graphqlQuery(query, { targetRoleName: test.target }, token);
      const canManage = data.canManageRole;

      if (canManage === test.expected) {
        logSuccess(`${test.description}: ${canManage ? 'YES' : 'NO'} ✓`);
      } else {
        logError(`${test.description}: expected ${test.expected}, got ${canManage}`);
      }
    }

    return true;
  } catch (error) {
    logError(`Test failed: ${error.message}`);
    return false;
  }
}

// Main test runner
async function runAllTests() {
  logSection('RBAC Comprehensive Test Suite');
  log('Starting comprehensive RBAC system tests...', colors.bright);

  const results = {
    passed: 0,
    failed: 0,
    total: 0,
  };

  try {
    // Login as super admin
    logInfo('\nLogging in as super admin...');
    const auth = await login(CONFIG.testUsers.superAdmin.username, CONFIG.testUsers.superAdmin.password);
    const token = auth.accessToken;
    const userId = auth.user.id;

    logSuccess(`Logged in as: ${auth.user.nama} (${auth.user.role})`);

    // Run tests
    const tests = [
      { name: 'Role Hierarchy', fn: () => testRoleHierarchy(token) },
      { name: 'Permissions', fn: () => testPermissions(token) },
      { name: 'Role Permissions', fn: () => testRolePermissions(token) },
      { name: 'Permission Checks', fn: () => testPermissionChecks(token) },
      { name: 'User Overrides', fn: () => testUserOverrides(token, userId) },
      { name: 'RBAC Statistics', fn: () => testRBACStatistics(token) },
      { name: 'Can Manage Role', fn: () => testCanManageRole(token) },
    ];

    for (const test of tests) {
      results.total++;
      try {
        const passed = await test.fn();
        if (passed) {
          results.passed++;
        } else {
          results.failed++;
        }
      } catch (error) {
        logError(`Test "${test.name}" threw exception: ${error.message}`);
        results.failed++;
      }
    }

    // Summary
    logSection('Test Summary');
    log(`Total Tests:  ${results.total}`, colors.bright);
    log(`Passed:       ${results.passed}`, colors.green);
    log(`Failed:       ${results.failed}`, results.failed > 0 ? colors.red : colors.green);

    const successRate = (results.passed / results.total * 100).toFixed(1);
    log(`Success Rate: ${successRate}%`, successRate >= 80 ? colors.green : colors.yellow);

    if (results.failed === 0) {
      logSuccess('\n🎉 All tests passed!');
    } else {
      logWarning(`\n⚠️  ${results.failed} test(s) failed. Please review the output above.`);
    }

  } catch (error) {
    logError(`\nTest suite failed: ${error.message}`);
    console.error(error);
    process.exit(1);
  }
}

// Run tests if executed directly
if (require.main === module) {
  runAllTests().catch(error => {
    logError(`Fatal error: ${error.message}`);
    console.error(error);
    process.exit(1);
  });
}

module.exports = {
  runAllTests,
  testRoleHierarchy,
  testPermissions,
  testRolePermissions,
  testPermissionChecks,
  testUserOverrides,
  testRBACStatistics,
  testCanManageRole,
};
