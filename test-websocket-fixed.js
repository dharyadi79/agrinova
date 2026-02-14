const WebSocket = require('ws');

console.log('🔌 Testing GraphQL WebSocket Subscriptions (Fixed)...');
console.log('📍 Server: ws://localhost:8080/graphql');

// Create WebSocket connection
const ws = new WebSocket('ws://localhost:8080/graphql');

ws.on('open', function open() {
  console.log('✅ WebSocket connected!');

  // Send GraphQL connection init
  ws.send(JSON.stringify({
    type: 'connection_init',
    payload: {}
  }));
});

ws.on('message', function message(data) {
  const parsed = JSON.parse(data);

  switch(parsed.type) {
    case 'connection_ack':
      console.log('✅ GraphQL connection acknowledged!');

      // Start subscription to high priority notifications (no auth required)
      setTimeout(() => {
        console.log('🚨 Subscribing to highPriorityNotifications...');
        ws.send(JSON.stringify({
          id: '1',
          type: 'start',
          payload: {
            query: 'subscription { highPriorityNotifications { id title message type priority status createdAt } }'
          }
        }));
      }, 500);

      // Subscribe to critical notifications
      setTimeout(() => {
        console.log('⚠️ Subscribing to criticalNotifications...');
        ws.send(JSON.stringify({
          id: '2',
          type: 'start',
          payload: {
            query: 'subscription { criticalNotifications { id title message type priority status createdAt } }'
          }
        }));
      }, 1000);

      // Subscribe to harvest record created (with correct fields)
      setTimeout(() => {
        console.log('🌾 Subscribing to harvestRecordCreated...');
        ws.send(JSON.stringify({
          id: '3',
          type: 'start',
          payload: {
            query: 'subscription { harvestRecordCreated { id tanggal mandorId beratTbs jumlahJanjang status block { kodeBlok nama } createdAt } }'
          }
        }));
      }, 1500);

      // Subscribe to gate check created
      setTimeout(() => {
        console.log('🚪 Subscribing to gateCheckCreated...');
        ws.send(JSON.stringify({
          id: '4',
          type: 'start',
          payload: {
            query: 'subscription { gateCheckCreated { id nomorPolisi supir blok waktu createdAt } }'
          }
        }));
      }, 2000);

      // Subscribe to sync status updates
      setTimeout(() => {
        console.log('🔄 Subscribing to syncStatusUpdate...');
        ws.send(JSON.stringify({
          id: '5',
          type: 'start',
          payload: {
            query: 'subscription { syncStatusUpdate { deviceId status progress message timestamp } }'
          }
        }));
      }, 2500);

      break;

    case 'ka':
      console.log('💓 Keep-alive received');
      break;

    case 'data':
      console.log('📨 SUBSCRIPTION DATA:');
      console.log('   Event:', Object.keys(parsed.payload)[0]);
      console.log('   Data:', JSON.stringify(parsed.payload, null, 2));
      console.log('   ─────────────────────────────────────────────────────');
      break;

    case 'error':
      console.error('❌ ERROR:', parsed.payload.message);
      break;

    case 'complete':
      console.log('✅ Subscription completed for ID:', parsed.id);
      break;

    default:
      console.log('📩 Message type:', parsed.type);
      if (parsed.id) {
        console.log('   ID:', parsed.id);
      }
      console.log('   Payload:', parsed.payload);
  }
});

ws.on('close', function close(code, reason) {
  console.log(`🔌 WebSocket connection closed: ${code} ${reason}`);
});

ws.on('error', function error(err) {
  console.error('❌ WebSocket error:', err.message);
});

// Test connection health every 30 seconds
setInterval(() => {
  if (ws.readyState === WebSocket.OPEN) {
    console.log('📡 Connection health check - still connected');
  } else {
    console.log('⚠️ Connection not ready');
  }
}, 30000);

console.log('⏳ Listening for real-time events...');
console.log('');
console.log('🎯 How to test:');
console.log('   1. Open GraphQL Playground: http://localhost:8080/playground');
console.log('   2. Login with: superadmin / demo123');
console.log('   3. Create notifications or harvest records');
console.log('   4. Watch for real-time updates here!');
console.log('');