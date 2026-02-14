const http = require('http');
const https = require('https');

function testRedirect(url) {
  return new Promise((resolve, reject) => {
    const client = url.startsWith('https') ? https : http;

    const req = client.get(url, { redirect: 'manual' }, (res) => {
      resolve({
        statusCode: res.statusCode,
        location: res.headers.location,
        headers: res.headers
      });
    });

    req.on('error', (err) => {
      reject(err);
    });
  });
}

async function main() {
  console.log('🧪 Testing Login Redirect Implementation...\n');

  const tests = [
    { name: 'Root redirect', url: 'http://localhost:3000/' },
    { name: 'Login redirect', url: 'http://localhost:3000/login' },
    { name: 'Dashboard redirect', url: 'http://localhost:3000/dashboard' },
    { name: 'Profile redirect', url: 'http://localhost:3000/profile' },
    { name: 'ID locale page', url: 'http://localhost:3000/id' },
    { name: 'EN locale page', url: 'http://localhost:3000/en' },
  ];

  for (const test of tests) {
    try {
      console.log(`📍 Testing: ${test.name}`);
      console.log(`   URL: ${test.url}`);

      const result = await testRedirect(test.url);

      console.log(`   Status: ${result.statusCode}`);

      if (result.statusCode >= 300 && result.statusCode < 400) {
        console.log(`   ✅ Redirects to: ${result.location}`);
      } else if (result.statusCode === 200) {
        console.log(`   ✅ Page loads successfully`);
      } else {
        console.log(`   ❌ Unexpected status code`);
      }

      console.log('');
    } catch (error) {
      console.log(`   ❌ Error: ${error.message}`);
      console.log('');
    }
  }

  console.log('🎯 Test complete!');
  console.log('\n📝 Expected Results:');
  console.log('- Root (/) should redirect to /id');
  console.log('- Login (/login) should redirect to /id/login');
  console.log('- Dashboard (/dashboard) should redirect to /id/dashboard');
  console.log('- Profile (/profile) should redirect to /id/profile');
  console.log('- /id and /en should load successfully (200 OK)');
}

main().catch(console.error);