// Test script untuk verify SUPER_ADMIN dashboard access fix
// Test Role Navigation Access

// Import navigation constants yang sudah diupdate
const { ROLE_SPECIFIC_NAVIGATION } = require('./apps/web/lib/constants/navigation.ts');

// Test function
function testSuperAdminAccess() {
    console.log('Testing SUPER_ADMIN Dashboard Access Fix...\n');

    const role = 'SUPER_ADMIN';
    const path = '/dashboard';

    // Check if navigation config exists for SUPER_ADMIN
    const navigation = ROLE_SPECIFIC_NAVIGATION[role];
    console.log('Role:', role);
    console.log('Navigation found:', !!navigation);

    if (navigation && navigation.length > 0) {
        console.log('Navigation items:', navigation.length);

        // Check if dashboard path exists
        const hasDashboardAccess = navigation.some(item => {
            if (item.path === path) return true;
            if (item.children) {
                return checkNestedPaths(item.children, path);
            }
            return false;
        });

        console.log('Dashboard access:', hasDashboardAccess);
        console.log('Available paths:', navigation.map(item => item.path));

        if (hasDashboardAccess) {
            console.log('\n✅ SUCCESS: SUPER_ADMIN should be able to access /dashboard');
        } else {
            console.log('\n❌ FAILED: SUPER_ADMIN cannot access /dashboard');
        }
    } else {
        console.log('\n❌ FAILED: No navigation configuration found for SUPER_ADMIN');
    }
}

function checkNestedPaths(children, path) {
    return children.some(child => {
        if (child.path === path) return true;
        if (child.children) {
            return checkNestedPaths(child.children, path);
        }
        return false;
    });
}

// Test all roles
function testAllRoles() {
    console.log('\n\nTesting All Roles Uppercase Format...\n');

    const expectedRoles = [
        'SUPER_ADMIN', 'COMPANY_ADMIN', 'AREA_MANAGER', 'MANAGER',
        'ASISTEN', 'MANDOR', 'SATPAM', 'TIMBANGAN', 'GRADING'
    ];

    expectedRoles.forEach(role => {
        const navigation = ROLE_SPECIFIC_NAVIGATION[role];
        console.log(`${role}: ${navigation ? '✅ Found' : '❌ Missing'} (${navigation ? navigation.length : 0} items)`);
    });
}

// Run tests
testSuperAdminAccess();
testAllRoles();

console.log('\nFix Summary:');
console.log('1. ✅ Removed role conversion in GraphQL auth service');
console.log('2. ✅ Updated navigation config to uppercase for all roles');
console.log('3. ✅ Simplified canRoleAccessPath function');
console.log('4. ✅ Updated UserRole type definitions');
console.log('5. ✅ Updated role constants (labels, descriptions, paths)');
console.log('\nExpected Result: SUPER_ADMIN users should now be able to access /dashboard');