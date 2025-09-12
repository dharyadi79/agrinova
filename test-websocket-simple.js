const io = require('socket.io-client');

async function testWebSocketConnection() {
  console.log('🧪 Testing WebSocket Connection (Simple)...\n');
  
  // Test connection to different port configurations
  const testPorts = [3001, 3002];
  const testNamespaces = ['/', '/notifications'];
  
  for (const port of testPorts) {
    for (const namespace of testNamespaces) {
      const url = `http://localhost:${port}${namespace}`;
      console.log(`🔍 Testing: ${url}`);
      
      try {
        const socket = io(url, {
          transports: ['websocket', 'polling'],
          timeout: 3000,
          forceNew: true
        });

        await new Promise((resolve, reject) => {
          const timeoutId = setTimeout(() => {
            reject(new Error('Connection timeout'));
          }, 3000);

          socket.on('connect', () => {
            clearTimeout(timeoutId);
            console.log(`✅ SUCCESS: Connected to ${url}`);
            console.log(`   Transport: ${socket.io.engine.transport.name}`);
            socket.disconnect();
            resolve();
          });

          socket.on('connect_error', (error) => {
            clearTimeout(timeoutId);
            console.log(`❌ FAILED: ${url} - ${error.message}`);
            resolve();
          });
        });
        
      } catch (error) {
        console.log(`❌ ERROR: ${url} - ${error.message}`);
      }
      
      console.log(''); // Empty line for readability
    }
  }
  
  console.log('🏁 WebSocket connection testing complete');
  process.exit(0);
}

testWebSocketConnection();