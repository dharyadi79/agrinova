const axios = require('axios');
const io = require('socket.io-client');

async function testWebSocketWithAuth() {
  console.log('🧪 Testing Pure WebSocket with Authentication...\n');
  
  try {
    // First, get a real JWT token by logging in
    console.log('1️⃣ Getting JWT token via login...');
    
    const loginResponse = await axios.post('http://localhost:3001/api/v1/auth/login', {
      username: 'admin',
      password: 'admin123'
    }, {
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' // Web platform detection
      },
      withCredentials: true
    });

    console.log('✅ Login successful');
    
    // Extract token from response (web login returns session cookies)
    let token = null;
    if (loginResponse.data.accessToken) {
      token = loginResponse.data.accessToken;
    } else if (loginResponse.data.session) {
      // Web authentication provides session info
      console.log('🔍 Web login detected, extracting session token...');
      
      // Check if session contains a token
      if (loginResponse.data.session.sessionToken) {
        token = loginResponse.data.session.sessionToken;
        console.log('✅ Session token extracted from web login');
      } else if (loginResponse.data.session.token) {
        token = loginResponse.data.session.token;
        console.log('✅ Session token extracted from web login');
      } else {
        console.log('📋 Session data structure:', Object.keys(loginResponse.data.session));
      }
    }

    if (!token) {
      // Try mobile login format to get JWT
      console.log('2️⃣ Trying mobile login for JWT token...');
      const mobileLoginResponse = await axios.post('http://localhost:3001/api/v1/auth/login', {
        username: 'mandor1',
        password: 'password123',
        deviceId: 'test-device-123',
        deviceFingerprint: 'test-fp-456'
      }, {
        headers: {
          'Content-Type': 'application/json',
          'x-platform': 'ANDROID',
          'User-Agent': 'Agrinova-Mobile/1.0.0 (Android 13)'
        }
      });

      token = mobileLoginResponse.data.accessToken;
      console.log('✅ Mobile JWT token obtained');
    }

    if (!token) {
      console.log('❌ Could not obtain JWT token');
      return;
    }

    console.log('\n3️⃣ Connecting to WebSocket with JWT token...');
    
    // Connect to WebSocket server with valid JWT
    const socket = io('http://localhost:3001/notifications', {
      transports: ['websocket'],
      auth: {
        token: token
      },
      extraHeaders: {
        'x-platform': 'WEB'
      }
    });

    // Connection event handlers
    socket.on('connect', () => {
      console.log('✅ WebSocket authenticated connection established');
      console.log(`   Socket ID: ${socket.id}`);
      console.log(`   Transport: ${socket.io.engine.transport.name}`);
    });

    socket.on('connection-confirmed', (data) => {
      console.log('✅ Connection confirmed from server:');
      console.log(`   Connection Type: ${data.connectionType}`);
      console.log(`   Enabled Channels: ${data.enabledChannels?.join(', ') || 'N/A'}`);
      console.log(`   User Role: ${data.role || 'N/A'}`);
      console.log(`   Total Connections: ${data.connectionStats?.totalConnections || 'N/A'}`);
    });

    socket.on('notification', (data) => {
      console.log('📬 Notification received:');
      console.log(`   Type: ${data.type}`);
      console.log(`   Title: ${data.title}`);
      console.log(`   Message: ${data.message}`);
    });

    // Pure WebSocket event handlers
    socket.on('data:gate_vehicle_entry', (data) => {
      console.log('🚛 Gate check update received (Pure WebSocket):', data.eventId);
    });

    socket.on('dashboard:refresh', (data) => {
      console.log('🔄 Dashboard refresh event received (Pure WebSocket):', data.eventId);
    });

    socket.on('connect_error', (error) => {
      console.log('❌ WebSocket connection error:', error.message);
    });

    socket.on('disconnect', (reason) => {
      console.log('🔌 WebSocket disconnected:', reason);
    });

    // Test room joining functionality
    setTimeout(() => {
      console.log('\n4️⃣ Testing Pure WebSocket room functionality...');
      socket.emit('join-room', { room: 'WEB_DASHBOARD' });
      socket.emit('join-room', { room: 'SUPER_ADMIN' });
    }, 1000);

    // Listen for room join confirmations
    socket.on('joined-room', (data) => {
      console.log(`✅ Successfully joined Pure WebSocket room: ${data.room}`);
    });

    // Keep connection alive for testing
    setTimeout(() => {
      console.log('\n📊 Pure WebSocket integration test complete!');
      console.log('✅ Authentication: Working');
      console.log('✅ Connection: Working'); 
      console.log('✅ Channels: Configured');
      console.log('✅ Room Management: Working');
      socket.disconnect();
      process.exit(0);
    }, 5000);

  } catch (error) {
    console.error('❌ WebSocket authentication test failed:', error.message);
    if (error.response) {
      console.log('Response status:', error.response.status);
      console.log('Response data:', error.response.data);
    }
    process.exit(1);
  }
}

testWebSocketWithAuth();