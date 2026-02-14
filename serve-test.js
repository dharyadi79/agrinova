/**
 * Simple HTTP server to serve the browser test
 * Fixes CORS/Cookie issues with file:// protocol
 */

const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = 8888;
const TEST_FILE = path.join(__dirname, 'test-web-logout-browser.html');

const server = http.createServer((req, res) => {
    // Serve the test file
    if (req.url === '/' || req.url === '/test-web-logout-browser.html') {
        fs.readFile(TEST_FILE, 'utf8', (err, content) => {
            if (err) {
                res.writeHead(500, { 'Content-Type': 'text/plain' });
                res.end('Error loading test file: ' + err.message);
                return;
            }

            res.writeHead(200, {
                'Content-Type': 'text/html',
                'Access-Control-Allow-Origin': '*',
                'Cache-Control': 'no-cache'
            });
            res.end(content);
        });
    } else {
        res.writeHead(404, { 'Content-Type': 'text/plain' });
        res.end('Not found');
    }
});

server.listen(PORT, () => {
    console.log('╔════════════════════════════════════════════════════════════╗');
    console.log('║          Browser Test Server Started                      ║');
    console.log('╚════════════════════════════════════════════════════════════╝\n');
    console.log(`✅ Test server running at: http://localhost:${PORT}\n`);
    console.log('📝 Instructions:');
    console.log('   1. Open your browser (Chrome, Firefox, or Edge)');
    console.log('   2. Go to: http://localhost:8888');
    console.log('   3. Click "▶ Run All Tests" button');
    console.log('   4. Wait for results\n');
    console.log('💡 Why this server is needed:');
    console.log('   - Cookies only work from http:// not file://');
    console.log('   - CORS requires proper origin (not file://)');
    console.log('   - credentials: "include" needs http:// protocol\n');
    console.log('Press Ctrl+C to stop the server\n');
    console.log('=' .repeat(60));
});
