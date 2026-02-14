#!/usr/bin/env node

/**
 * GraphQL WebSocket Connection Test for Agrinova
 * This script tests the GraphQL WebSocket connection and subscriptions
 */

const { createClient } = require('graphql-ws');
const WebSocket = require('ws');

// Test configuration
const GRAPHQL_WS_URL = 'ws://localhost:8080/graphql';

/**
 * Test basic GraphQL WebSocket connection
 */
async function testBasicWebSocketConnection() {
  console.log('🔌 Testing basic GraphQL WebSocket connection...');

  return new Promise((resolve, reject) => {
    const client = createClient({
      url: GRAPHQL_WS_URL,
      webSocketImpl: WebSocket,
      connectionParams: () => {
        console.log('🔐 Setting up connection params (no auth for testing)');
        return {
          // No authorization for testing
          origin: 'http://localhost:3000'
        };
      },
      shouldRetry: false, // Don't retry for this test
      onNonLazyError: (error) => {
        console.error('❌ WebSocket non-lazy error:', error);
        reject(error);
      },
    });

    // Test connection timeout
    const timeout = setTimeout(() => {
      console.log('⏰ WebSocket connection timeout');
      client.dispose();
      reject(new Error('WebSocket connection timeout'));
    }, 10000);

    // Test subscription
    const unsubscribe = client.subscribe(
      {
        query: `
          subscription {
            harvestRecordCreated {
              id
              tanggal
              status
            }
          }
        `,
      },
      {
        next: (data) => {
          console.log('📊 Received subscription data:', data);
        },
        error: (error) => {
          console.error('❌ Subscription error:', error);
          clearTimeout(timeout);
          client.dispose();
          reject(error);
        },
        complete: () => {
          console.log('✅ Subscription completed');
          clearTimeout(timeout);
          client.dispose();
          resolve();
        },
      }
    );

    // Test that we can at least establish the subscription
    setTimeout(() => {
      console.log('✅ WebSocket subscription established successfully');
      unsubscribe();
      clearTimeout(timeout);
      client.dispose();
      resolve();
    }, 3000);
  });
}

/**
 * Main test function
 */
async function main() {
  console.log('🚀 Starting GraphQL WebSocket connection test\n');

  try {
    await testBasicWebSocketConnection();
    console.log('\n✅ Basic WebSocket connection test passed!');
  } catch (error) {
    console.error('\n❌ WebSocket connection test failed:', error.message);
    
    // Additional debugging information
    console.log('\n🔍 Debug Information:');
    console.log('- GraphQL WS URL:', GRAPHQL_WS_URL);
    console.log('- Error type:', error.constructor.name);
    console.log('- Error stack:', error.stack);
    
    process.exit(1);
  }
}

// Run tests
main();