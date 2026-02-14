#!/usr/bin/env node

/**
 * Test Real-time Harvest Notification Workflow
 * 
 * This script tests the complete real-time harvest workflow:
 * 1. Creates a harvest record (MANDOR)
 * 2. Subscribes to real-time updates via GraphQL subscriptions
 * 3. Approves/rejects the harvest (ASISTEN)
 * 4. Verifies MANDOR receives real-time notifications
 * 
 * Requirements:
 * - GraphQL server running on localhost:8080
 * - WebSocket subscriptions enabled
 * - Test users with appropriate roles
 */

const WebSocket = require('ws');
const https = require('https');
const http = require('http');

const GRAPHQL_URL = 'http://localhost:8080/graphql';
const WEBSOCKET_URL = 'ws://localhost:8080/graphql';

// Test users - these should exist in your database
const TEST_USERS = {
  mandor: { username: 'mandor1', password: 'password123', role: 'MANDOR' },
  asisten: { username: 'asisten1', password: 'password123', role: 'ASISTEN' }
};

// GraphQL mutations and subscriptions
const LOGIN_MUTATION = `
  mutation MobileLogin($input: MobileLoginInput!) {
    mobileLogin(input: $input) {
      accessToken
      user {
        id
        username
        role
      }
    }
  }
`;

const CREATE_HARVEST_MUTATION = `
  mutation CreateHarvest($input: CreateHarvestRecordInput!) {
    createHarvestRecord(input: $input) {
      id
      status
      mandor {
        id
        nama
      }
      block {
        id
        nama
      }
      beratTbs
      jumlahJanjang
    }
  }
`;

const APPROVE_HARVEST_MUTATION = `
  mutation ApproveHarvest($input: ApproveHarvestInput!) {
    approveHarvestRecord(input: $input) {
      id
      status
      approvedBy
      approvedAt
      mandor {
        id
        nama
      }
      block {
        nama
      }
    }
  }
`;

const REJECT_HARVEST_MUTATION = `
  mutation RejectHarvest($input: RejectHarvestInput!) {
    rejectHarvestRecord(input: $input) {
      id
      status
      rejectedReason
      mandor {
        id
        nama
      }
      block {
        nama
      }
    }
  }
`;

const HARVEST_CREATED_SUBSCRIPTION = `
  subscription HarvestCreated {
    harvestRecordCreated {
      id
      status
      mandor {
        id
        nama
      }
      block {
        nama
      }
      beratTbs
      jumlahJanjang
    }
  }
`;

const HARVEST_APPROVED_SUBSCRIPTION = `
  subscription HarvestApproved {
    harvestRecordApproved {
      id
      status
      approvedBy
      mandor {
        id
        nama
      }
      block {
        nama
      }
    }
  }
`;

const HARVEST_REJECTED_SUBSCRIPTION = `
  subscription HarvestRejected {
    harvestRecordRejected {
      id
      status
      rejectedReason
      mandor {
        id
        nama
      }
      block {
        nama
      }
    }
  }
`;

class HarvestWorkflowTester {
  constructor() {
    this.tokens = {};
    this.users = {};
    this.subscriptions = [];
    this.events = [];
  }

  async makeGraphQLRequest(query, variables = {}, token = null) {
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
        'Content-Length': data.length,
        ...(token && { 'Authorization': `Bearer ${token}` })
      }
    };

    return new Promise((resolve, reject) => {
      const req = http.request(options, (res) => {
        let body = '';
        
        res.on('data', (chunk) => {
          body += chunk;
        });
        
        res.on('end', () => {
          try {
            const response = JSON.parse(body);
            if (response.errors) {
              reject(new Error(`GraphQL Error: ${JSON.stringify(response.errors)}`));
            } else {
              resolve(response.data);
            }
          } catch (error) {
            reject(new Error(`Failed to parse response: ${error.message}`));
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

  async authenticateUser(userType) {
    console.log(`🔐 Authenticating ${userType}...`);
    
    const user = TEST_USERS[userType];
    if (!user) {
      throw new Error(`Unknown user type: ${userType}`);
    }

    try {
      const response = await this.makeGraphQLRequest(LOGIN_MUTATION, {
        input: {
          identifier: user.username,
          password: user.password,
          platform: 'ANDROID'
        }
      });

      if (!response.mobileLogin || !response.mobileLogin.accessToken) {
        throw new Error(`Authentication failed for ${userType}`);
      }

      this.tokens[userType] = response.mobileLogin.accessToken;
      this.users[userType] = response.mobileLogin.user;
      
      console.log(`✅ ${userType} authenticated: ${this.users[userType].username} (${this.users[userType].role})`);
      return this.tokens[userType];
    } catch (error) {
      console.error(`❌ Authentication failed for ${userType}:`, error.message);
      throw error;
    }
  }

  createWebSocketSubscription(subscriptionQuery, token, name) {
    return new Promise((resolve, reject) => {
      console.log(`🔌 Creating WebSocket subscription: ${name}`);
      
      const ws = new WebSocket(WEBSOCKET_URL, 'graphql-ws', {
        headers: {
          'Sec-WebSocket-Protocol': 'graphql-ws'
        }
      });

      let isInitialized = false;

      ws.on('open', () => {
        console.log(`📡 WebSocket connected for ${name}`);
        
        // Send connection init with authentication
        ws.send(JSON.stringify({
          type: 'connection_init',
          payload: {
            authorization: `Bearer ${token}`
          }
        }));
      });

      ws.on('message', (data) => {
        try {
          const message = JSON.parse(data.toString());
          console.log(`📨 ${name} received:`, message.type);

          switch (message.type) {
            case 'connection_ack':
              console.log(`✅ ${name} connection acknowledged`);
              
              // Start subscription
              ws.send(JSON.stringify({
                id: '1',
                type: 'start',
                payload: {
                  query: subscriptionQuery
                }
              }));
              
              if (!isInitialized) {
                isInitialized = true;
                resolve(ws);
              }
              break;

            case 'data':
              console.log(`🎉 ${name} received event data:`, JSON.stringify(message.payload.data, null, 2));
              this.events.push({
                subscription: name,
                timestamp: new Date(),
                data: message.payload.data
              });
              break;

            case 'error':
              console.error(`❌ ${name} subscription error:`, message.payload);
              break;

            case 'complete':
              console.log(`✅ ${name} subscription completed`);
              break;
          }
        } catch (error) {
          console.error(`❌ Failed to parse WebSocket message for ${name}:`, error.message);
        }
      });

      ws.on('error', (error) => {
        console.error(`❌ WebSocket error for ${name}:`, error.message);
        if (!isInitialized) {
          reject(error);
        }
      });

      ws.on('close', () => {
        console.log(`🔌 WebSocket closed for ${name}`);
      });

      // Store subscription for cleanup
      this.subscriptions.push(ws);
    });
  }

  async createHarvestRecord() {
    console.log(`📝 Creating harvest record...`);
    
    try {
      const mandorToken = this.tokens.mandor;
      const mandorUser = this.users.mandor;
      
      const harvestInput = {
        tanggal: new Date().toISOString(),
        mandorId: mandorUser.id,
        blockId: "blk-001", // This should be a valid block ID in your test data
        karyawan: "Test Worker",
        beratTbs: 150.5,
        jumlahJanjang: 25
      };

      const response = await this.makeGraphQLRequest(CREATE_HARVEST_MUTATION, {
        input: harvestInput
      }, mandorToken);

      if (!response.createHarvestRecord) {
        throw new Error('Failed to create harvest record');
      }

      const harvestRecord = response.createHarvestRecord;
      console.log(`✅ Harvest record created: ${harvestRecord.id} (${harvestRecord.status})`);
      console.log(`   Mandor: ${harvestRecord.mandor.nama}`);
      console.log(`   Block: ${harvestRecord.block.nama}`);
      console.log(`   Weight: ${harvestRecord.beratTbs} kg`);
      
      return harvestRecord;
    } catch (error) {
      console.error(`❌ Failed to create harvest record:`, error.message);
      throw error;
    }
  }

  async approveHarvestRecord(harvestId) {
    console.log(`✅ Approving harvest record: ${harvestId}`);
    
    try {
      const asistenToken = this.tokens.asisten;
      const asistenUser = this.users.asisten;
      
      const response = await this.makeGraphQLRequest(APPROVE_HARVEST_MUTATION, {
        input: {
          id: harvestId,
          approvedBy: asistenUser.id
        }
      }, asistenToken);

      if (!response.approveHarvestRecord) {
        throw new Error('Failed to approve harvest record');
      }

      const approvedRecord = response.approveHarvestRecord;
      console.log(`✅ Harvest record approved: ${approvedRecord.id} (${approvedRecord.status})`);
      console.log(`   Approved by: ${approvedRecord.approvedBy}`);
      console.log(`   Approved at: ${approvedRecord.approvedAt}`);
      
      return approvedRecord;
    } catch (error) {
      console.error(`❌ Failed to approve harvest record:`, error.message);
      throw error;
    }
  }

  async rejectHarvestRecord(harvestId, reason = "Test rejection reason") {
    console.log(`❌ Rejecting harvest record: ${harvestId}`);
    
    try {
      const asistenToken = this.tokens.asisten;
      
      const response = await this.makeGraphQLRequest(REJECT_HARVEST_MUTATION, {
        input: {
          id: harvestId,
          rejectedReason: reason
        }
      }, asistenToken);

      if (!response.rejectHarvestRecord) {
        throw new Error('Failed to reject harvest record');
      }

      const rejectedRecord = response.rejectHarvestRecord;
      console.log(`❌ Harvest record rejected: ${rejectedRecord.id} (${rejectedRecord.status})`);
      console.log(`   Reason: ${rejectedRecord.rejectedReason}`);
      
      return rejectedRecord;
    } catch (error) {
      console.error(`❌ Failed to reject harvest record:`, error.message);
      throw error;
    }
  }

  async waitForEvents(expectedEventCount, timeoutMs = 5000) {
    console.log(`⏳ Waiting for ${expectedEventCount} real-time events (timeout: ${timeoutMs}ms)...`);
    
    const startTime = Date.now();
    while (this.events.length < expectedEventCount && Date.now() - startTime < timeoutMs) {
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    
    console.log(`📊 Received ${this.events.length} events out of ${expectedEventCount} expected`);
    return this.events.length >= expectedEventCount;
  }

  cleanup() {
    console.log(`🧹 Cleaning up subscriptions...`);
    this.subscriptions.forEach(ws => {
      if (ws.readyState === WebSocket.OPEN) {
        ws.close();
      }
    });
  }

  async runCompleteWorkflowTest() {
    console.log(`🚀 Starting Real-time Harvest Workflow Test\n`);
    
    try {
      // Step 1: Authenticate users
      await this.authenticateUser('mandor');
      await this.authenticateUser('asisten');
      
      // Step 2: Set up WebSocket subscriptions
      console.log(`\n📡 Setting up real-time subscriptions...`);
      await Promise.all([
        this.createWebSocketSubscription(HARVEST_CREATED_SUBSCRIPTION, this.tokens.mandor, 'HarvestCreated'),
        this.createWebSocketSubscription(HARVEST_APPROVED_SUBSCRIPTION, this.tokens.mandor, 'HarvestApproved'),
        this.createWebSocketSubscription(HARVEST_REJECTED_SUBSCRIPTION, this.tokens.mandor, 'HarvestRejected')
      ]);
      
      // Wait a bit for subscriptions to be fully established
      await new Promise(resolve => setTimeout(resolve, 1000));
      
      // Step 3: Create harvest record (should trigger harvestRecordCreated event)
      console.log(`\n📝 Testing harvest record creation...`);
      const harvestRecord = await this.createHarvestRecord();
      
      // Wait for creation event
      const createdEventReceived = await this.waitForEvents(1, 3000);
      if (createdEventReceived) {
        console.log(`✅ Harvest creation event received successfully!`);
      } else {
        console.log(`⚠️  Harvest creation event not received within timeout`);
      }
      
      // Step 4: Approve harvest record (should trigger harvestRecordApproved event)
      console.log(`\n✅ Testing harvest record approval...`);
      await this.approveHarvestRecord(harvestRecord.id);
      
      // Wait for approval event
      const approvedEventReceived = await this.waitForEvents(2, 3000);
      if (approvedEventReceived && this.events.length > 1) {
        console.log(`✅ Harvest approval event received successfully!`);
      } else {
        console.log(`⚠️  Harvest approval event not received within timeout`);
      }
      
      // Step 5: Create another harvest for rejection test
      console.log(`\n📝 Creating second harvest record for rejection test...`);
      const harvestRecord2 = await this.createHarvestRecord();
      
      // Wait for second creation event
      await this.waitForEvents(3, 3000);
      
      // Step 6: Reject harvest record (should trigger harvestRecordRejected event)
      console.log(`\n❌ Testing harvest record rejection...`);
      await this.rejectHarvestRecord(harvestRecord2.id, "Test rejection for real-time validation");
      
      // Wait for rejection event
      const rejectedEventReceived = await this.waitForEvents(4, 3000);
      if (rejectedEventReceived && this.events.length > 3) {
        console.log(`✅ Harvest rejection event received successfully!`);
      } else {
        console.log(`⚠️  Harvest rejection event not received within timeout`);
      }
      
      // Step 7: Summary
      console.log(`\n📊 Test Summary:`);
      console.log(`   Total events received: ${this.events.length}`);
      console.log(`   Expected events: 4 (2 created, 1 approved, 1 rejected)`);
      
      if (this.events.length >= 4) {
        console.log(`\n🎉 Real-time harvest workflow test PASSED! All events received.`);
      } else {
        console.log(`\n⚠️  Real-time harvest workflow test INCOMPLETE. Some events missing.`);
      }
      
      // Display all events
      console.log(`\n📋 Event Log:`);
      this.events.forEach((event, index) => {
        console.log(`   ${index + 1}. [${event.timestamp.toISOString()}] ${event.subscription}:`);
        console.log(`      ${JSON.stringify(event.data, null, 8)}`);
      });
      
    } catch (error) {
      console.error(`❌ Test failed:`, error.message);
      console.error(error.stack);
    } finally {
      // Cleanup
      this.cleanup();
    }
  }
}

// Run the test
async function main() {
  const tester = new HarvestWorkflowTester();
  await tester.runCompleteWorkflowTest();
  process.exit(0);
}

if (require.main === module) {
  main().catch(error => {
    console.error('❌ Test execution failed:', error);
    process.exit(1);
  });
}

module.exports = { HarvestWorkflowTester };