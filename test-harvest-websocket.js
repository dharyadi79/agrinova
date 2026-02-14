const WebSocket = require('ws');

console.log('Testing WebSocket subscription for harvest records...');

// Connect to WebSocket
const ws = new WebSocket('ws://localhost:8080/ws');

ws.on('open', function open() {
  console.log('✅ WebSocket connected');

  // Send subscription request
  const subscriptionRequest = {
    id: 'harvest-sub-test',
    type: 'start',
    payload: {
      query: `
        subscription HarvestRecordCreated {
          harvestRecordCreated {
            id
            tanggal
            beratTbs
            jumlahJanjang
            status
            mandor {
              id
              nama
            }
            block {
              id
              kodeBlok
              nama
            }
          }
        }
      `
    }
  };

  ws.send(JSON.stringify(subscriptionRequest));
  console.log('📤 Sent subscription request:', JSON.stringify(subscriptionRequest, null, 2));
});

ws.on('message', function message(data) {
  console.log('📨 Received message:', data.toString());

  try {
    const parsed = JSON.parse(data.toString());
    if (parsed.type === 'data') {
      console.log('✅ Subscription data received:', JSON.stringify(parsed.payload, null, 2));
    } else if (parsed.type === 'error') {
      console.error('❌ Subscription error:', parsed.payload);
    }
  } catch (error) {
    console.error('❌ Failed to parse message:', error);
  }
});

ws.on('error', function error(err) {
  console.error('❌ WebSocket error:', err.message);
});

ws.on('close', function close() {
  console.log('🔌 WebSocket connection closed');
});

// Test creating a harvest record to trigger subscription
setTimeout(() => {
  console.log('\n🧪 Testing harvest record creation to trigger subscription...');

  // Create a test harvest record via HTTP
  const http = require('http');
  const postData = JSON.stringify({
    query: `
      mutation {
        createHarvestRecord(input: {
          tanggal: "2024-10-19",
          mandorId: "test-mandor-id",
          blockId: "test-block-id",
          karyawan: "Test Worker",
          beratTbs: 500.0,
          jumlahJanjang: 75
        }) {
          id
          tanggal
          beratTbs
          status
        }
      }
    `
  });

  const options = {
    hostname: 'localhost',
    port: 8080,
    path: '/graphql',
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Content-Length': Buffer.byteLength(postData)
    }
  };

  const req = http.request(options, (res) => {
    let data = '';
    res.on('data', (chunk) => {
      data += chunk;
    });
    res.on('end', () => {
      console.log('📤 Harvest creation response:', data);
    });
  });

  req.on('error', (error) => {
    console.error('❌ Error creating harvest record:', error.message);
  });

  req.write(postData);
  req.end();
}, 3000);

// Close connection after test
setTimeout(() => {
  console.log('\n🏁 Closing WebSocket connection...');
  ws.close();
}, 10000);