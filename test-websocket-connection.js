#!/usr/bin/env node

/**
 * Test WebSocket Connection for Agrinova GraphQL Subscriptions
 * This script tests the WebSocket connection and GraphQL subscription authentication
 */

const WebSocket = require('ws');

// Test configuration
const GRAPHQL_WS_URL = 'ws://localhost:8080/graphql';
const GRAPHQL_HTTP_URL = 'http://localhost:8080/graphql';

// Test credentials for MANDOR role
const TEST_CREDENTIALS = {
  identifier: 'mandor1',
  password: 'demo123'
};

/**
 * Get access token via GraphQL login mutation
 */
async function getAccessToken() {
  const loginMutation = `
    mutation Login($input: MobileLoginInput!) {
      mobileLogin(input: $input) {
        accessToken
        refreshToken
        user {
          id
          username
          role
        }
      }
    }
  `;

  try {
    const response = await fetch(GRAPHQL_HTTP_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        query: loginMutation,
        variables: {
          input: {
            ...TEST_CREDENTIALS,
            platform: 'WEB'
          }
        }
      }),
    });

    const data = await response.json();
    
    if (data.errors) {
      console.error('❌ Login failed:', data.errors);
      return null;
    }

    console.log('✅ Login successful:', {
      username: data.data.mobileLogin.user.username,
      role: data.data.mobileLogin.user.role
    });

    return {
      accessToken: data.data.mobileLogin.accessToken,
      refreshToken: data.data.mobileLogin.refreshToken,
      user: data.data.mobileLogin.user
    };
  } catch (error) {
    console.error('❌ Login request failed:', error.message);
    return null;
  }
}

/**
 * Test GraphQL WebSocket subscription connection
 */
async function testWebSocketSubscription(tokens) {
  console.log('\n🔌 Testing GraphQL WebSocket subscription...');

  return new Promise((resolve, reject) => {
    const ws = new WebSocket(GRAPHQL_WS_URL, 'graphql-ws', {
      headers: {
        'Authorization': `Bearer ${tokens.accessToken}`,
        'Origin': 'http://localhost:3000'
      }
    });

    let connectionInitSent = false;
    let subscriptionStarted = false;

    // Connection timeout
    const timeout = setTimeout(() => {
      console.log('⏰ WebSocket connection timeout');
      ws.close();
      reject(new Error('WebSocket connection timeout'));
    }, 10000);

    ws.on('open', () => {
      console.log('✅ WebSocket connection opened');
      
      // Send connection init message (GraphQL-WS protocol)
      const initMessage = {
        type: 'connection_init',
        payload: {
          authorization: `Bearer ${tokens.accessToken}`,
          origin: 'http://localhost:3000'
        }
      };
      
      console.log('📤 Sending connection_init message');
      ws.send(JSON.stringify(initMessage));
      connectionInitSent = true;
    });

    ws.on('message', (data) => {
      const message = JSON.parse(data.toString());
      console.log('📥 Received message:', message);

      if (message.type === 'connection_ack') {
        console.log('✅ Connection acknowledged by server');
        
        if (!subscriptionStarted) {
          // Start harvest subscription
          const subscriptionMessage = {
            id: 'harvest_created_sub',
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
          subscriptionStarted = true;

          // Wait a bit for subscription to be established
          setTimeout(() => {
            clearTimeout(timeout);
            console.log('✅ WebSocket subscription test completed successfully');
            ws.close();
            resolve();
          }, 3000);
        }
      } else if (message.type === 'error') {
        console.error('❌ WebSocket error from server:', message.payload);
        clearTimeout(timeout);
        ws.close();
        reject(new Error(`WebSocket error: ${JSON.stringify(message.payload)}`));
      } else if (message.type === 'data') {
        console.log('📊 Received subscription data:', message.payload);
      } else if (message.type === 'complete') {
        console.log('✅ Subscription completed');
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
      if (!connectionInitSent || !subscriptionStarted) {
        reject(new Error(`WebSocket closed prematurely: ${code} ${reason}`));
      }
    });
  });
}

/**
 * Main test function
 */
async function main() {
  console.log('🚀 Starting WebSocket connection test for Agrinova GraphQL subscriptions\n');

  try {
    // Step 1: Get access token
    console.log('🔐 Step 1: Getting access token...');
    const tokens = await getAccessToken();
    if (!tokens) {
      throw new Error('Failed to get access token');
    }

    // Step 2: Test WebSocket subscription
    console.log('🔌 Step 2: Testing WebSocket subscription...');
    await testWebSocketSubscription(tokens);

    console.log('\n✅ All tests passed! WebSocket subscriptions are working correctly.');
    
  } catch (error) {
    console.error('\n❌ Test failed:', error.message);
    process.exit(1);
  }
}

// Run tests
main();