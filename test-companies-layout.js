#!/usr/bin/env node

/**
 * Test script to verify companies page layout integration
 * Tests: Next.js compilation, GraphQL server connectivity, and layout structure
 */

const http = require('http');

async function testNextJSServer() {
  return new Promise((resolve, reject) => {
    const req = http.get('http://localhost:3000/login', (res) => {
      console.log('✅ Next.js server is running on port 3000');
      console.log(`   Status: ${res.statusCode}`);
      resolve(true);
    });
    
    req.on('error', (err) => {
      console.log('❌ Next.js server not accessible:', err.message);
      reject(false);
    });
    
    req.setTimeout(5000, () => {
      console.log('❌ Next.js server timeout');
      req.destroy();
      reject(false);
    });
  });
}

async function testGraphQLServer() {
  return new Promise((resolve, reject) => {
    const req = http.get('http://localhost:8080/health', (res) => {
      console.log('✅ GraphQL server is running on port 8080');
      console.log(`   Status: ${res.statusCode}`);
      resolve(true);
    });
    
    req.on('error', (err) => {
      console.log('❌ GraphQL server not accessible:', err.message);
      reject(false);
    });
    
    req.setTimeout(5000, () => {
      console.log('❌ GraphQL server timeout');
      req.destroy();
      reject(false);
    });
  });
}

async function testCompaniesPageStructure() {
  const fs = require('fs');
  const path = require('path');
  
  try {
    const companiesPagePath = '/mnt/e/agrinova/apps/web/app/dashboard/companies/page.tsx';
    const content = fs.readFileSync(companiesPagePath, 'utf8');
    
    // Check for SuperAdminDashboardLayout import
    if (content.includes('SuperAdminDashboardLayout')) {
      console.log('✅ Companies page imports SuperAdminDashboardLayout');
    } else {
      console.log('❌ Companies page missing SuperAdminDashboardLayout import');
      return false;
    }
    
    // Check for layout wrapper
    if (content.includes('<SuperAdminDashboardLayout')) {
      console.log('✅ Companies page uses SuperAdminDashboardLayout wrapper');
    } else {
      console.log('❌ Companies page missing SuperAdminDashboardLayout wrapper');
      return false;
    }
    
    // Check for proper content structure
    if (content.includes('<CompaniesDashboard />')) {
      console.log('✅ Companies page properly wraps CompaniesDashboard component');
    } else {
      console.log('❌ Companies page missing CompaniesDashboard component');
      return false;
    }
    
    // Check for breadcrumb configuration
    if (content.includes('breadcrumbItems')) {
      console.log('✅ Companies page includes breadcrumb configuration');
    } else {
      console.log('❌ Companies page missing breadcrumb configuration');
      return false;
    }
    
    return true;
  } catch (error) {
    console.log('❌ Error reading companies page file:', error.message);
    return false;
  }
}

async function testSuperAdminSidebarNavigation() {
  const fs = require('fs');
  
  try {
    const sidebarPath = '/mnt/e/agrinova/apps/web/components/sidebars/role-sidebars/SuperAdminSidebar.tsx';
    const content = fs.readFileSync(sidebarPath, 'utf8');
    
    // Check for companies navigation link
    if (content.includes("path: '/dashboard/companies'")) {
      console.log('✅ SuperAdminSidebar includes companies navigation link');
    } else {
      console.log('❌ SuperAdminSidebar missing companies navigation link');
      return false;
    }
    
    // Check for Company Management label
    if (content.includes('Company Management')) {
      console.log('✅ SuperAdminSidebar includes Company Management label');
    } else {
      console.log('❌ SuperAdminSidebar missing Company Management label');
      return false;
    }
    
    return true;
  } catch (error) {
    console.log('❌ Error reading SuperAdminSidebar file:', error.message);
    return false;
  }
}

async function runTests() {
  console.log('🧪 Testing Companies Page Layout Integration\n');
  
  const tests = [
    { name: 'Next.js Server Connectivity', test: testNextJSServer },
    { name: 'GraphQL Server Connectivity', test: testGraphQLServer },
    { name: 'Companies Page Structure', test: testCompaniesPageStructure },
    { name: 'SuperAdmin Sidebar Navigation', test: testSuperAdminSidebarNavigation }
  ];
  
  let passed = 0;
  let failed = 0;
  
  for (const { name, test } of tests) {
    console.log(`\n📋 Testing: ${name}`);
    try {
      const result = await test();
      if (result) {
        passed++;
      } else {
        failed++;
      }
    } catch (error) {
      console.log(`❌ Test failed: ${error.message}`);
      failed++;
    }
  }
  
  console.log('\n📊 Test Summary:');
  console.log(`✅ Passed: ${passed}`);
  console.log(`❌ Failed: ${failed}`);
  console.log(`📈 Success Rate: ${((passed / tests.length) * 100).toFixed(1)}%`);
  
  if (failed === 0) {
    console.log('\n🎉 All tests passed! Companies page layout integration is working correctly.');
    console.log('\n📍 Access the companies page at: http://localhost:3000/dashboard/companies');
    console.log('   (Login first with SUPER_ADMIN credentials: superadmin / demo123)');
  } else {
    console.log('\n⚠️  Some tests failed. Please check the issues above.');
  }
}

runTests().catch(console.error);