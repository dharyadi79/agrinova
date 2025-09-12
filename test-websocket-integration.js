const io = require('socket.io-client');

async function testWebSocketIntegration() {
  console.log('🧪 Testing Pure WebSocket Integration...\n');
  
  try {
    // Connect to WebSocket server (using port 3001 where NestJS app is running)
    const socket = io('http://localhost:3001/notifications', {
      transports: ['websocket'],
      auth: {
        token: 'test-jwt-token-placeholder' // This would normally be a valid JWT
      },
      extraHeaders: {
        'x-platform': 'WEB'
      }
    });

    // Connection event handlers
    socket.on('connect', () => {
      console.log('✅ WebSocket connection established');
      console.log(`   Socket ID: ${socket.id}`);
      console.log(`   Transport: ${socket.io.engine.transport.name}`);
    });

    socket.on('connection-confirmed', (data) => {
      console.log('✅ Connection confirmed from server:');
      console.log(`   Connection Type: ${data.connectionType}`);
      console.log(`   Enabled Channels: ${data.enabledChannels?.join(', ') || 'N/A'}`);
      console.log(`   User Role: ${data.role || 'N/A'}`);
      console.log(`   Connected At: ${data.connectedAt}`);
    });

    socket.on('notification', (data) => {
      console.log('📬 Notification received:');
      console.log(`   Type: ${data.type}`);
      console.log(`   Title: ${data.title}`);
      console.log(`   Message: ${data.message}`);
    });

    // Channel events for Pure WebSocket
    socket.on('data:gate_vehicle_entry', (data) => {
      console.log('🚛 Gate check update received:', data);
    });

    socket.on('data:harvest_approval_request', (data) => {
      console.log('✅ Harvest approval request received:', data);
    });

    socket.on('dashboard:refresh', (data) => {
      console.log('🔄 Dashboard refresh event received:', data);
    });

    socket.on('connect_error', (error) => {
      console.log('❌ WebSocket connection error:', error.message);
    });

    socket.on('disconnect', (reason) => {
      console.log('🔌 WebSocket disconnected:', reason);
    });

    // Test room joining functionality
    setTimeout(() => {
      console.log('\n🏠 Testing room joining...');
      socket.emit('join-room', { room: 'WEB_DASHBOARD' });
      socket.emit('join-room', { room: 'SUPER_ADMIN' });
    }, 1000);

    // Listen for room join confirmations
    socket.on('joined-room', (data) => {
      console.log(`✅ Successfully joined room: ${data.room}`);
    });

    // Keep connection alive for testing
    setTimeout(() => {
      console.log('\n📊 Connection test complete. Disconnecting...');
      socket.disconnect();
      process.exit(0);
    }, 5000);

  } catch (error) {
    console.error('❌ WebSocket test failed:', error.message);
    process.exit(1);
  }
}

testWebSocketIntegration();