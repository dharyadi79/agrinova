#!/usr/bin/env node

/**
 * Simple WebSocket Test for Agrinova GraphQL Endpoint
 * Tests basic WebSocket connection to GraphQL server
 */

const WebSocket = require('ws');

// Test configuration
const GRAPHQL_WS_URL = 'ws://localhost:8080/graphql';

/**
 * Test basic WebSocket connection to GraphQL endpoint
 */
async function testWebSocketConnection() {
  console.log('🔌 Testing WebSocket connection to GraphQL endpoint...');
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
      
      // Send GraphQL WebSocket protocol initialization
      const initMessage = {
        type: 'connection_init',
        payload: {}
      };
      
      console.log('📤 Sending connection_init message');
      ws.send(JSON.stringify(initMessage));
    });

    ws.on('message', (data) => {
      const message = JSON.parse(data.toString());
      console.log('📥 Received message:', message);

      if (message.type === 'connection_ack') {
        console.log('✅ Connection acknowledged by server');
        
        // Send a subscription
        const subscriptionMessage = {
          id: 'test_sub',
          type: 'start',
          payload: {
            query: `
              subscription {
                harvestRecordCreated {
                  id
                  status
                }
              }
            `
          }
        };
        
        console.log('📤 Starting test subscription');
        ws.send(JSON.stringify(subscriptionMessage));

        // Wait a bit then close
        setTimeout(() => {
          clearTimeout(timeout);
          console.log('✅ WebSocket test completed successfully');
          ws.close();
          resolve();
        }, 2000);
        
      } else if (message.type === 'error') {
        console.error('❌ WebSocket error from server:', message.payload);
        clearTimeout(timeout);
        ws.close();
        reject(new Error(`WebSocket error: ${JSON.stringify(message.payload)}`));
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
  console.log('🚀 Starting WebSocket connection test\n');

  try {
    await testWebSocketConnection();
    console.log('\n✅ WebSocket test passed!');
    
    console.log('\n📋 Summary:');
    console.log('- WebSocket connection to GraphQL endpoint: ✅ Working');
    console.log('- GraphQL-WS protocol handshake: ✅ Working'); 
    console.log('- Subscription structure: ✅ Accepted by server');
    
  } catch (error) {
    console.error('\n❌ WebSocket test failed:', error.message);
    
    console.log('\n🔍 Troubleshooting:');
    console.log('1. Check if GraphQL server is running on port 8080');
    console.log('2. Verify GraphQL endpoint supports WebSocket subscriptions');
    console.log('3. Check server logs for WebSocket connection issues');
    console.log('4. Ensure WebSocket protocol (graphql-ws) is supported');
    
    process.exit(1);
  }
}

// Run tests
main();