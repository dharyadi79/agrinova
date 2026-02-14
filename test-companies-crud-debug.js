#!/usr/bin/env node

/**
 * Comprehensive Companies CRUD Debug Test
 * Tests authentication, permissions, and GraphQL operations
 */

const https = require('https');
const http = require('http');

const API_URL = 'http://localhost:8080/graphql';
const WEB_URL = 'http://localhost:3000';

// Test user credentials for different roles
const testUsers = {
  superAdmin: { identifier: 'superadmin', password: 'demo123' },
  companyAdmin: { identifier: 'companyadmin', password: 'demo123' },
  mandor: { identifier: 'mandor1', password: 'demo123' }
};

class CompanyCRUDTester {
  constructor() {
    this.authTokens = {};
    this.cookies = {};
    this.testResults = [];
  }

  async makeGraphQLRequest(query, variables = {}, authToken = null, cookies = null) {
    return new Promise((resolve, reject) => {
      const data = JSON.stringify({
        query,
        variables
      });

      const options = {
        hostname: 'localhost',
        port: 8080,
        path: '/graphql',
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(data),
        }
      };

      // Add authentication headers
      if (authToken) {
        options.headers['Authorization'] = `Bearer ${authToken}`;
      }
      if (cookies) {
        options.headers['Cookie'] = cookies;
      }

      const req = http.request(options, (res) => {
        let responseData = '';
        
        res.on('data', (chunk) => {
          responseData += chunk;
        });

        res.on('end', () => {
          try {
            const parsed = JSON.parse(responseData);
            resolve({
              data: parsed,
              statusCode: res.statusCode,
              headers: res.headers,
              cookies: res.headers['set-cookie'] || []
            });
          } catch (error) {
            reject(new Error(`Failed to parse JSON: ${responseData}`));
          }
        });
      });

      req.on('error', (error) => {
        reject(error);
      });

      req.write(data);
      req.end();
    });
  }

  async testLogin(userType, credentials) {
    console.log(`\n🔐 Testing login for ${userType}...`);
    
    const loginMutation = `
      mutation WebLogin($input: WebLoginInput!) {
        webLogin(input: $input) {
          success
          message
          sessionId
          user {
            id
            username
            nama
            email
            role
            companyId
            company {
              id
              nama
            }
          }
          companies {
            id
            nama
            status
          }
          assignments {
            companies {
              id
              nama
            }
            estates {
              id
              nama
            }
            divisions {
              id
              nama
            }
          }
        }
      }
    `;

    try {
      const response = await this.makeGraphQLRequest(loginMutation, {
        input: {
          identifier: credentials.identifier,
          password: credentials.password
        }
      });

      if (response.data.errors) {
        console.error(`❌ Login failed for ${userType}:`, response.data.errors);
        return null;
      }

      const loginData = response.data.data.webLogin;
      
      if (!loginData.success) {
        console.error(`❌ Login failed for ${userType}: ${loginData.message}`);
        return null;
      }
      
      // Store cookies for web authentication (webLogin uses cookie-based auth)
      if (response.cookies && response.cookies.length > 0) {
        this.cookies[userType] = response.cookies.join('; ');
      }

      console.log(`✅ Login successful for ${userType}:`);
      console.log(`   Role: ${loginData.user.role}`);
      console.log(`   Company ID: ${loginData.user.companyId || 'None'}`);
      console.log(`   Company Name: ${loginData.user.company?.nama || 'None'}`);
      console.log(`   Available Companies: ${loginData.companies?.length || 0} companies`);
      console.log(`   Session ID: ${loginData.sessionId ? 'Present' : 'Missing'}`);
      console.log(`   Cookies: ${response.cookies?.length || 0} cookies set`);
      console.log(`   Message: ${loginData.message}`);

      return loginData;
    } catch (error) {
      console.error(`❌ Login error for ${userType}:`, error.message);
      return null;
    }
  }

  async testGetCompanies(userType) {
    console.log(`\n📋 Testing GET companies for ${userType}...`);
    
    const query = `
      query GetCompanies {
        companies {
          id
          nama
          alamat
          telepon
          status
          users {
            id
            username
          }
          estates {
            id
            nama
          }
          createdAt
          updatedAt
        }
      }
    `;

    try {
      const response = await this.makeGraphQLRequest(
        query, 
        {}, 
        null, // webLogin uses cookies, not tokens
        this.cookies[userType]
      );

      if (response.data.errors) {
        console.error(`❌ Get companies failed for ${userType}:`, response.data.errors);
        return false;
      }

      const companies = response.data.data.companies;
      console.log(`✅ Get companies successful for ${userType}: ${companies?.length || 0} companies`);
      
      if (companies && companies.length > 0) {
        console.log(`   First company: ${companies[0].nama} (ID: ${companies[0].id})`);
        console.log(`   Users: ${companies[0].users?.length || 0}, Estates: ${companies[0].estates?.length || 0}`);
      }

      return companies;
    } catch (error) {
      console.error(`❌ Get companies error for ${userType}:`, error.message);
      return false;
    }
  }

  async testCreateCompany(userType) {
    console.log(`\n➕ Testing CREATE company for ${userType}...`);
    
    const testCompanyData = {
      nama: `Test Company ${Date.now()}`,
      alamat: 'Test Address for Company Creation',
      telepon: '+62123456789',
      status: 'ACTIVE'
    };

    const mutation = `
      mutation CreateCompany($input: CreateCompanyInput!) {
        createCompany(input: $input) {
          id
          nama
          alamat
          telepon
          status
          createdAt
          updatedAt
        }
      }
    `;

    try {
      const response = await this.makeGraphQLRequest(
        mutation, 
        { input: testCompanyData }, 
        null, // webLogin uses cookies, not tokens
        this.cookies[userType]
      );

      if (response.data.errors) {
        console.error(`❌ Create company failed for ${userType}:`, response.data.errors);
        return null;
      }

      const createdCompany = response.data.data.createCompany;
      console.log(`✅ Create company successful for ${userType}:`);
      console.log(`   ID: ${createdCompany.id}`);
      console.log(`   Name: ${createdCompany.nama}`);
      console.log(`   Status: ${createdCompany.status}`);

      return createdCompany;
    } catch (error) {
      console.error(`❌ Create company error for ${userType}:`, error.message);
      return null;
    }
  }

  async testUpdateCompany(userType, companyId) {
    console.log(`\n✏️ Testing UPDATE company for ${userType}...`);
    
    const updateData = {
      id: companyId,
      nama: `Updated Company ${Date.now()}`,
      alamat: 'Updated Address',
      telepon: '+62987654321',
      status: 'INACTIVE'
    };

    const mutation = `
      mutation UpdateCompany($input: UpdateCompanyInput!) {
        updateCompany(input: $input) {
          id
          nama
          alamat
          telepon
          status
          updatedAt
        }
      }
    `;

    try {
      const response = await this.makeGraphQLRequest(
        mutation, 
        { input: updateData }, 
        null, // webLogin uses cookies, not tokens
        this.cookies[userType]
      );

      if (response.data.errors) {
        console.error(`❌ Update company failed for ${userType}:`, response.data.errors);
        return false;
      }

      const updatedCompany = response.data.data.updateCompany;
      console.log(`✅ Update company successful for ${userType}:`);
      console.log(`   ID: ${updatedCompany.id}`);
      console.log(`   New Name: ${updatedCompany.nama}`);
      console.log(`   New Status: ${updatedCompany.status}`);
      console.log(`   Updated At: ${updatedCompany.updatedAt}`);

      return true;
    } catch (error) {
      console.error(`❌ Update company error for ${userType}:`, error.message);
      return false;
    }
  }

  async testDeleteCompany(userType, companyId) {
    console.log(`\n🗑️ Testing DELETE company for ${userType}...`);
    
    const mutation = `
      mutation DeleteCompany($id: ID!) {
        deleteCompany(id: $id)
      }
    `;

    try {
      const response = await this.makeGraphQLRequest(
        mutation, 
        { id: companyId }, 
        null, // webLogin uses cookies, not tokens
        this.cookies[userType]
      );

      if (response.data.errors) {
        console.error(`❌ Delete company failed for ${userType}:`, response.data.errors);
        console.error(`   Full error details:`, JSON.stringify(response.data.errors, null, 2));
        return false;
      }

      const deleteResult = response.data.data.deleteCompany;
      console.log(`✅ Delete company result for ${userType}: ${deleteResult}`);

      return deleteResult;
    } catch (error) {
      console.error(`❌ Delete company error for ${userType}:`, error.message);
      return false;
    }
  }

  async testPermissionChecks(userType, loginData) {
    console.log(`\n🔒 Testing permission checks for ${userType}...`);
    
    const user = loginData.user;
    
    console.log(`   Role: ${user.role}`);
    console.log(`   Company ID: ${user.companyId}`);
    console.log(`   Available Companies: ${loginData.companies?.length || 0}`);
    
    // For webLogin, we determine permissions based on role
    const rolePermissions = {
      'SUPER_ADMIN': ['company:read', 'company:create', 'company:update', 'company:delete'],
      'COMPANY_ADMIN': ['company:read', 'company:create', 'company:update', 'company:delete'],
      'AREA_MANAGER': ['company:read'],
      'MANAGER': ['company:read'],
      'ASISTEN': [],
      'MANDOR': [],
      'SATPAM': []
    };
    
    const userPermissions = rolePermissions[user.role] || [];
    console.log(`   Expected Permissions: ${userPermissions.join(', ') || 'None'}`);
    
    // Check for required permissions
    const requiredPerms = ['company:read', 'company:create', 'company:update', 'company:delete'];
    requiredPerms.forEach(perm => {
      const hasPermission = userPermissions.includes(perm);
      console.log(`   ${perm}: ${hasPermission ? '✅' : '❌'}`);
    });

    return {
      hasRead: userPermissions.includes('company:read'),
      hasCreate: userPermissions.includes('company:create'),
      hasUpdate: userPermissions.includes('company:update'),
      hasDelete: userPermissions.includes('company:delete')
    };
  }

  async runComprehensiveTest() {
    console.log('🚀 Starting Comprehensive Companies CRUD Debug Test\n');
    console.log('=' .repeat(60));

    // Test authentication for different user roles
    const loginResults = {};
    for (const [userType, credentials] of Object.entries(testUsers)) {
      loginResults[userType] = await this.testLogin(userType, credentials);
      if (loginResults[userType]) {
        await this.testPermissionChecks(userType, loginResults[userType]);
      }
    }

    console.log('\n' + '='.repeat(60));
    console.log('📊 CRUD OPERATIONS TESTING');
    console.log('=' .repeat(60));

    // Test CRUD operations for each successfully logged in user
    for (const [userType, loginData] of Object.entries(loginResults)) {
      if (!loginData) continue;

      console.log(`\n🔄 Testing CRUD operations for ${userType.toUpperCase()}`);
      console.log('-'.repeat(40));

      // Test READ operation
      const companies = await this.testGetCompanies(userType);
      
      // Test CREATE operation
      const createdCompany = await this.testCreateCompany(userType);
      
      if (createdCompany) {
        // Test UPDATE operation
        const updateSuccess = await this.testUpdateCompany(userType, createdCompany.id);
        
        // Test DELETE operation
        const deleteSuccess = await this.testDeleteCompany(userType, createdCompany.id);
        
        this.testResults.push({
          userType,
          role: loginData.user.role,
          operations: {
            read: Array.isArray(companies),
            create: !!createdCompany,
            update: updateSuccess,
            delete: deleteSuccess
          }
        });
      } else {
        this.testResults.push({
          userType,
          role: loginData.user.role,
          operations: {
            read: Array.isArray(companies),
            create: false,
            update: false,
            delete: false
          }
        });
      }
    }

    this.generateReport();
  }

  generateReport() {
    console.log('\n' + '='.repeat(60));
    console.log('📋 COMPREHENSIVE TEST REPORT');
    console.log('='.repeat(60));

    this.testResults.forEach(result => {
      console.log(`\n👤 ${result.userType.toUpperCase()} (${result.role})`);
      console.log(`   READ:   ${result.operations.read ? '✅' : '❌'}`);
      console.log(`   CREATE: ${result.operations.create ? '✅' : '❌'}`);
      console.log(`   UPDATE: ${result.operations.update ? '✅' : '❌'}`);
      console.log(`   DELETE: ${result.operations.delete ? '✅' : '❌'}`);
    });

    // Generate recommendations
    console.log('\n' + '='.repeat(60));
    console.log('💡 RECOMMENDATIONS');
    console.log('='.repeat(60));

    const failedOperations = this.testResults.filter(r => 
      !r.operations.update || !r.operations.delete
    );

    if (failedOperations.length === 0) {
      console.log('✅ All CRUD operations working correctly!');
    } else {
      console.log('⚠️  Issues detected:');
      failedOperations.forEach(result => {
        if (!result.operations.update) {
          console.log(`   - UPDATE failing for ${result.userType} (${result.role})`);
        }
        if (!result.operations.delete) {
          console.log(`   - DELETE failing for ${result.userType} (${result.role})`);
        }
      });

      console.log('\n🔧 Suggested fixes:');
      console.log('   1. Check user permissions in database');
      console.log('   2. Verify GraphQL resolver implementations');
      console.log('   3. Check service layer input type handling');
      console.log('   4. Verify authentication token/cookie handling');
      console.log('   5. Check for dependency validation issues');
    }

    console.log('\n' + '='.repeat(60));
    console.log('Test completed at:', new Date().toISOString());
  }
}

// Run the test
if (require.main === module) {
  const tester = new CompanyCRUDTester();
  tester.runComprehensiveTest().catch(console.error);
}

module.exports = CompanyCRUDTester;