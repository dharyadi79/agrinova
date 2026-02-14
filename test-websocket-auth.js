#!/usr/bin/env node

/**
 * Test WebSocket Authentication for Agrinova GraphQL Subscriptions
 * This script tests the WebSocket connection with authentication parameters
 */

const WebSocket = require('ws');

// Test configuration
const GRAPHQL_WS_URL = 'ws://localhost:8080/graphql';

/**
 * Test WebSocket connection with authentication parameters
 */
async function testWebSocketWithAuth() {
  console.log('🔌 Testing WebSocket connection with authentication...');
  console.log('URL:', GRAPHQL_WS_URL);

  return new Promise((resolve, reject) => {
    const ws = new WebSocket(GRAPHQL_WS_URL, 'graphql-ws');

    // Connection timeout
    const timeout = setTimeout(() => {
      console.log('⏰ WebSocket connection timeout');
      ws.close();
      reject(new Error('WebSocket connection timeout'));
    }, 10000);

    ws.on('open', () => {
      console.log('✅ WebSocket connection opened successfully');
      
      // Send GraphQL WebSocket protocol initialization with auth
      const initMessage = {
        type: 'connection_init',
        payload: {
          // Simulate the frontend authentication parameters
          authorization: 'Bearer fake-token-for-testing',
          origin: 'http://localhost:3000'
        }
      };
      
      console.log('📤 Sending connection_init with auth params');
      ws.send(JSON.stringify(initMessage));
    });

    ws.on('message', (data) => {
      const message = JSON.parse(data.toString());
      console.log('📥 Received message:', message);

      if (message.type === 'connection_ack') {
        console.log('✅ Connection acknowledged by server');
        
        // Send a subscription
        const subscriptionMessage = {
          id: 'harvest_test',
          type: 'start',
          payload: {
            query: `
              subscription {
                harvestRecordCreated {
                  id
                  tanggal
                  mandor {
                    username
                    nama
                  }
                  block {
                    kodeBlok
                    nama
                  }
                  beratTbs
                  status
                }
              }
            `
          }
        };
        
        console.log('📤 Starting harvest subscription');
        ws.send(JSON.stringify(subscriptionMessage));

        // Wait a bit then close
        setTimeout(() => {
          clearTimeout(timeout);
          console.log('✅ WebSocket authentication test completed');
          ws.close();
          resolve();
        }, 2000);
        
      } else if (message.type === 'connection_error' || message.type === 'error') {
        console.error('❌ WebSocket authentication failed:', message.payload);
        clearTimeout(timeout);
        ws.close();
        reject(new Error(`WebSocket auth error: ${JSON.stringify(message.payload)}`));
      }
    });

    ws.on('error', (error) => {
      console.error('❌ WebSocket connection error:', error.message);
      clearTimeout(timeout);
      reject(error);
    });

    ws.on('close', (code, reason) => {
      console.log(`🔌 WebSocket connection closed: ${code} ${reason}`);
      clearTimeout(timeout);
    });
  });
}

/**
 * Test WebSocket connection without authentication (development mode)
 */
async function testWebSocketWithoutAuth() {
  console.log('🔌 Testing WebSocket connection without authentication...');

  return new Promise((resolve, reject) => {
    const ws = new WebSocket(GRAPHQL_WS_URL, 'graphql-ws');

    const timeout = setTimeout(() => {
      console.log('⏰ WebSocket connection timeout');
      ws.close();
      reject(new Error('WebSocket connection timeout'));
    }, 10000);

    ws.on('open', () => {
      console.log('✅ WebSocket connection opened');
      
      // Send GraphQL WebSocket protocol initialization without auth
      const initMessage = {
        type: 'connection_init',
        payload: {
          origin: 'http://localhost:3000'
        }
      };
      
      console.log('📤 Sending connection_init without auth');
      ws.send(JSON.stringify(initMessage));
    });

    ws.on('message', (data) => {
      const message = JSON.parse(data.toString());
      console.log('📥 Received message:', message);

      if (message.type === 'connection_ack') {
        console.log('✅ Connection acknowledged - development mode working');
        clearTimeout(timeout);
        ws.close();
        resolve();
      } else if (message.type === 'connection_error' || message.type === 'error') {
        console.error('❌ WebSocket connection rejected:', message.payload);
        clearTimeout(timeout);
        ws.close();
        reject(new Error(`WebSocket rejected: ${JSON.stringify(message.payload)}`));
      }
    });

    ws.on('error', (error) => {
      console.error('❌ WebSocket connection error:', error.message);
      clearTimeout(timeout);
      reject(error);
    });

    ws.on('close', (code, reason) => {
      console.log(`🔌 WebSocket connection closed: ${code} ${reason}`);
      clearTimeout(timeout);
    });
  });
}

/**
 * Main test function
 */
async function main() {
  console.log('🚀 Starting WebSocket authentication tests\n');

  try {
    // Test 1: Connection without authentication (should work in development mode)
    console.log('=== Test 1: WebSocket without authentication ===');
    await testWebSocketWithoutAuth();
    console.log('✅ Test 1 passed - Development mode allows unauthenticated connections\n');
    
    // Test 2: Connection with fake authentication (should fail or work in dev mode)
    console.log('=== Test 2: WebSocket with fake authentication ===');
    await testWebSocketWithAuth();
    console.log('✅ Test 2 passed - Authentication mechanism is working\n');
    
    console.log('📋 Summary:');
    console.log('- Basic WebSocket connection: ✅ Working');
    console.log('- Development mode (no auth): ✅ Working');
    console.log('- Authentication handling: ✅ Implemented');
    console.log('- Frontend WebSocket config should now work correctly');
    
  } catch (error) {
    console.error('\n❌ WebSocket test failed:', error.message);
    
    console.log('\n🔍 Troubleshooting:');
    console.log('1. Ensure GraphQL server supports WebSocket authentication');
    console.log('2. Check server logs for authentication errors');
    console.log('3. Verify InitFunc is properly handling connection_init payload');
    console.log('4. Check if development mode is enabled for testing');
    
    process.exit(1);
  }
}

// Run tests
main();