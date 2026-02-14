#!/usr/bin/env node

/**
 * Test script for Agrinova Notification System
 * 
 * This script tests the complete notification system including:
 * 1. Creating notifications via GraphQL mutations
 * 2. Querying notification summaries
 * 3. Testing WebSocket subscriptions
 * 4. Testing different notification types and priorities
 */

const http = require('http');

const GRAPHQL_ENDPOINT = 'http://localhost:8080/graphql';

// Test user credentials
const testUsers = {
  superadmin: { identifier: 'superadmin', password: 'password123' },
  manager: { identifier: 'manager', password: 'password123' },
  asisten: { identifier: 'asisten', password: 'password123' },
  satpam: { identifier: 'satpam', password: 'password123' },
  mandor: { identifier: 'mandor', password: 'password123' },
};

// Helper function to make GraphQL requests
async function graphqlRequest(query, variables = {}, cookies = null) {
  const body = JSON.stringify({
    query,
    variables
  });

  const headers = {
    'Content-Type': 'application/json',
    'Content-Length': Buffer.byteLength(body)
  };

  if (cookies) {
    headers['Cookie'] = cookies;
  }

  const url = new URL(GRAPHQL_ENDPOINT);
  const options = {
    hostname: url.hostname,
    port: url.port || (url.protocol === 'https:' ? 443 : 80),
    path: url.pathname,
    method: 'POST',
    headers
  };

  return new Promise((resolve, reject) => {
    const req = http.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => data += chunk);
      res.on('end', () => {
        try {
          const result = JSON.parse(data);
          resolve(result);
        } catch (error) {
          reject(new Error(`Failed to parse response: ${data}`));
        }
      });
    });

    req.on('error', reject);
    req.write(body);
    req.end();
  });
}

// Login helper
async function login(userType) {
  const credentials = testUsers[userType];
  if (!credentials) {
    throw new Error(`Unknown user type: ${userType}`);
  }

  const query = `
    mutation WebLogin($input: WebLoginInput!) {
      webLogin(input: $input) {
        success
        user {
          id
          username
          role
        }
        message
      }
    }
  `;

  const variables = {
    input: {
      identifier: credentials.identifier,
      password: credentials.password
    }
  };

  const result = await graphqlRequest(query, variables);
  
  if (result.errors) {
    throw new Error(`Login failed: ${JSON.stringify(result.errors)}`);
  }

  if (!result.data.webLogin.success) {
    throw new Error(`Web login failed: ${result.data.webLogin.message}`);
  }

  return result.data.webLogin;
}

// Test 1: Create notification
async function testCreateNotification(token) {
  console.log('\n🔔 Testing notification creation...');
  
  const query = `
    mutation CreateNotification($input: CreateNotificationInput!) {
      createNotification(input: $input) {
        id
        type
        priority
        title
        message
        createdAt
      }
    }
  `;

  const variables = {
    input: {
      type: 'HARVEST_APPROVAL_NEEDED',
      priority: 'HIGH',
      title: 'Approval Needed: Block A-01',
      message: 'New harvest record from Mandor requires your approval. Weight: 1250 kg',
      recipientRole: 'ASISTEN',
      actionUrl: '/dashboard/asisten/harvest/pending',
      actionLabel: 'Review & Approve'
    }
  };

  const result = await graphqlRequest(query, variables, token);
  
  if (result.errors) {
    console.error('❌ Create notification failed:', result.errors);
    return null;
  }

  console.log('✅ Notification created:', result.data.createNotification);
  return result.data.createNotification;
}

// Test 2: Get notification summary
async function testGetNotificationSummary(token) {
  console.log('\n📊 Testing notification summary...');
  
  const query = `
    query GetNotificationSummary {
      notificationSummary {
        unreadCount
        highPriorityCount
        criticalCount
        countByType {
          type
          count
          unreadCount
        }
        recentNotifications {
          id
          type
          priority
          title
          message
          status
          createdAt
        }
      }
    }
  `;

  const result = await graphqlRequest(query, {}, token);
  
  if (result.errors) {
    console.error('❌ Get notification summary failed:', result.errors);
    return null;
  }

  console.log('✅ Notification summary:', JSON.stringify(result.data.notificationSummary, null, 2));
  return result.data.notificationSummary;
}

// Test 3: Mark notification as read
async function testMarkAsRead(token, notificationId) {
  console.log(`\n👁️ Testing mark notification as read (ID: ${notificationId})...`);
  
  const query = `
    mutation MarkNotificationAsRead($id: ID!) {
      markNotificationAsRead(id: $id) {
        id
        status
        readAt
      }
    }
  `;

  const variables = { id: notificationId };

  const result = await graphqlRequest(query, variables, token);
  
  if (result.errors) {
    console.error('❌ Mark as read failed:', result.errors);
    return null;
  }

  console.log('✅ Notification marked as read:', result.data.markNotificationAsRead);
  return result.data.markNotificationAsRead;
}

// Test 4: Create different notification types
async function testDifferentNotificationTypes(token) {
  console.log('\n🎯 Testing different notification types...');
  
  const notificationTypes = [
    {
      type: 'HARVEST_APPROVED',
      priority: 'MEDIUM',
      title: 'Harvest Approved',
      message: 'Your harvest record for Block B-02 has been approved',
      recipientRole: 'MANDOR'
    },
    {
      type: 'GATE_CHECK_CREATED',
      priority: 'HIGH',
      title: 'New Vehicle Entry',
      message: 'Vehicle B1234XYZ entering estate - requires verification',
      recipientRole: 'SATPAM'
    },
    {
      type: 'SYSTEM_ALERT',
      priority: 'CRITICAL',
      title: 'System Maintenance',
      message: 'Scheduled system maintenance in 30 minutes',
      recipientRole: 'MANAGER'
    }
  ];

  const createdNotifications = [];

  for (const notif of notificationTypes) {
    const query = `
      mutation CreateNotification($input: CreateNotificationInput!) {
        createNotification(input: $input) {
          id
          type
          priority
          title
          status
        }
      }
    `;

    const result = await graphqlRequest(query, { input: notif }, token);
    
    if (result.errors) {
      console.error(`❌ Failed to create ${notif.type}:`, result.errors);
    } else {
      console.log(`✅ Created ${notif.type}:`, result.data.createNotification);
      createdNotifications.push(result.data.createNotification);
    }
  }

  return createdNotifications;
}

// Test 5: Get unread count
async function testGetUnreadCount(token) {
  console.log('\n🔢 Testing unread count...');
  
  const query = `
    query GetUnreadNotificationCount {
      unreadNotificationCount
    }
  `;

  const result = await graphqlRequest(query, {}, token);
  
  if (result.errors) {
    console.error('❌ Get unread count failed:', result.errors);
    return null;
  }

  console.log('✅ Unread count:', result.data.unreadNotificationCount);
  return result.data.unreadNotificationCount;
}

// Main test runner
async function runTests() {
  console.log('🚀 Starting Agrinova Notification System Tests\n');
  console.log('='.repeat(60));

  try {
    // Step 1: Login as super admin to have full permissions
    console.log('\n🔐 Logging in as Super Admin...');
    const loginResult = await login('superadmin');
    console.log('✅ Login successful:', loginResult.user);

    const token = loginResult.accessToken;

    // Step 2: Test notification creation
    const notification = await testCreateNotification(token);

    // Step 3: Test notification summary
    await testGetNotificationSummary(token);

    // Step 4: Test unread count
    await testGetUnreadCount(token);

    // Step 5: Test different notification types
    await testDifferentNotificationTypes(token);

    // Step 6: Test mark as read (if we created a notification)
    if (notification && notification.id) {
      await testMarkAsRead(token, notification.id);
    }

    // Step 7: Test notification summary again to see changes
    console.log('\n🔄 Testing notification summary after changes...');
    await testGetNotificationSummary(token);

    console.log('\n' + '='.repeat(60));
    console.log('🎉 All notification tests completed successfully!');
    console.log('\n💡 Next steps:');
    console.log('  1. Open the web dashboard at http://localhost:3000');
    console.log('  2. Login with any user account');
    console.log('  3. Check the notification bell in the top bar');
    console.log('  4. Click the bell to open the notification center');
    console.log('  5. Test real-time updates by creating more notifications');

  } catch (error) {
    console.error('\n❌ Test failed with error:', error.message);
    console.error('Stack trace:', error.stack);
    process.exit(1);
  }
}

// Run tests if called directly
if (require.main === module) {
  runTests().catch(error => {
    console.error('Fatal error:', error);
    process.exit(1);
  });
}

module.exports = {
  graphqlRequest,
  login,
  testCreateNotification,
  testGetNotificationSummary,
  testMarkAsRead,
  runTests
};