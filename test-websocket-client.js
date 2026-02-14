const WebSocket = require('ws');

console.log('🔌 Testing GraphQL WebSocket Subscriptions...');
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

      // Start subscription to notifications
      console.log('📨 Subscribing to notificationReceived...');
      ws.send(JSON.stringify({
        id: '1',
        type: 'start',
        payload: {
          query: 'subscription { notificationReceived { id title message type priority status createdAt } }'
        }
      }));

      // Also subscribe to harvest record created
      setTimeout(() => {
        console.log('🌾 Subscribing to harvestRecordCreated...');
        ws.send(JSON.stringify({
          id: '2',
          type: 'start',
          payload: {
            query: 'subscription { harvestRecordCreated { id kodeBlok jumlahTBS jumlahJanjang createdAt block { nama kodeBlok } } }'
          }
        }));
      }, 1000);

      break;

    case 'ka':
      console.log('💓 Keep-alive received');
      break;

    case 'data':
      console.log('📨 SUBSCRIPTION DATA:', JSON.stringify(parsed.payload, null, 2));
      break;

    case 'error':
      console.error('❌ ERROR:', parsed.payload);
      break;

    case 'complete':
      console.log('✅ Subscription completed');
      break;

    default:
      console.log('📩 Unknown message type:', parsed.type, parsed);
  }
});

ws.on('close', function close() {
  console.log('🔌 WebSocket connection closed');
});

ws.on('error', function error(err) {
  console.error('❌ WebSocket error:', err.message);
});

// Keep the process running
console.log('⏳ Waiting for subscription events...');
console.log('💡 Tip: Create notifications or harvest records in another terminal to test real-time updates');
console.log('🌐 You can also open: http://localhost:8080/playground for manual testing');