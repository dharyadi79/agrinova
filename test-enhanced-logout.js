const testEnhancedLogout = async () => {
  const backendUrl = 'http://localhost:8080/graphql';
  const frontendUrl = 'http://localhost:3001';

  console.log('🧪 Testing Enhanced Unified Logout System');
  console.log('========================================\n');

  // Step 1: Login to get a session
  console.log('1️⃣ Logging in to establish session...');
  const loginResponse = await fetch(backendUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      query: `
        mutation WebLogin($input: WebLoginInput!) {
          webLogin(input: $input) {
            success
            user {
              id
              username
              nama
              role
            }
            sessionId
            message
          }
        }
      `,
      variables: {
        input: {
          identifier: 'superadmin',
          password: 'demo123'
        }
      }
    }),
    credentials: 'include'
  });

  const loginResult = await loginResponse.json();
  console.log('Login Response:', JSON.stringify(loginResult, null, 2));

  if (!loginResult.data?.webLogin?.success) {
    console.error('❌ Login failed');
    return;
  }

  const user = loginResult.data.webLogin.user;
  console.log(`✅ Logged in as: ${user.nama} (${user.role})\n`);

  // Step 2: Test Enhanced Logout
  console.log('2️⃣ Testing Enhanced Logout...');
  const enhancedLogoutResponse = await fetch(backendUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      query: `
        mutation EnhancedLogout($input: LogoutInput!) {
          enhancedLogout(input: $input) {
            success
            sessionTerminated
            tokensInvalidated
            message
            serverTimestamp
            requiresSync
            auditLogId
            remainingSessions
          }
        }
      `,
      variables: {
        input: {
          logoutType: 'USER_INITIATED',
          reason: 'Testing enhanced logout functionality',
          deviceContext: {
            deviceId: 'test-device-123',
            platform: 'WEB',
            appVersion: '1.0.0-test',
            osVersion: 'Windows 10 Test'
          }
        }
      }
    }),
    credentials: 'include'
  });

  const enhancedLogoutResult = await enhancedLogoutResponse.json();
  console.log('Enhanced Logout Response:', JSON.stringify(enhancedLogoutResult, null, 2));

  if (enhancedLogoutResult.data?.enhancedLogout?.success) {
    console.log('✅ Enhanced logout successful\n');
  } else {
    console.error('❌ Enhanced logout failed\n');
  }

  // Step 3: Login again to test logout all devices
  console.log('3️⃣ Logging in again to test logout all devices...');
  const secondLoginResponse = await fetch(backendUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      query: `
        mutation WebLogin($input: WebLoginInput!) {
          webLogin(input: $input) {
            success
            user {
              id
              username
            }
            sessionId
          }
        }
      `,
      variables: {
        input: {
          identifier: 'superadmin',
          password: 'demo123'
        }
      }
    }),
    credentials: 'include'
  });

  const secondLoginResult = await secondLoginResponse.json();

  if (!secondLoginResult.data?.webLogin?.success) {
    console.error('❌ Second login failed');
    return;
  }

  console.log('✅ Second login successful\n');

  // Step 4: Test Logout All Devices
  console.log('4️⃣ Testing Logout All Devices...');
  const logoutAllDevicesResponse = await fetch(backendUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      query: `
        mutation EnhancedLogoutAllDevices($deviceContext: DeviceContextInput) {
          enhancedLogoutAllDevices(deviceContext: $deviceContext) {
            success
            sessionsTerminated
            message
            serverTimestamp
            auditLogId
          }
        }
      `,
      variables: {
        deviceContext: {
          deviceId: 'test-device-123',
          platform: 'WEB',
          appVersion: '1.0.0-test'
        }
      }
    }),
    credentials: 'include'
  });

  const logoutAllDevicesResult = await logoutAllDevicesResponse.json();
  console.log('Logout All Devices Response:', JSON.stringify(logoutAllDevicesResult, null, 2));

  if (logoutAllDevicesResult.data?.enhancedLogoutAllDevices?.success) {
    console.log('✅ Logout all devices successful\n');
  } else {
    console.error('❌ Logout all devices failed\n');
  }

  // Step 5: Test Emergency Logout
  console.log('5️⃣ Logging in again to test emergency logout...');
  const thirdLoginResponse = await fetch(backendUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      query: `
        mutation WebLogin($input: WebLoginInput!) {
          webLogin(input: $input) {
            success
          }
        }
      `,
      variables: {
        input: {
          identifier: 'superadmin',
          password: 'demo123'
        }
      }
    }),
    credentials: 'include'
  });

  const thirdLoginResult = await thirdLoginResponse.json();

  if (!thirdLoginResult.data?.webLogin?.success) {
    console.error('❌ Third login failed');
    return;
  }

  console.log('✅ Third login successful\n');

  console.log('6️⃣ Testing Emergency Logout...');
  const emergencyLogoutResponse = await fetch(backendUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      query: `
        mutation EmergencyLogout($deviceContext: DeviceContextInput) {
          emergencyLogout(deviceContext: $deviceContext)
        }
      `,
      variables: {
        deviceContext: {
          deviceId: 'test-device-123',
          platform: 'WEB',
          appVersion: '1.0.0-test'
        }
      }
    }),
    credentials: 'include'
  });

  const emergencyLogoutResult = await emergencyLogoutResponse.json();
  console.log('Emergency Logout Response:', JSON.stringify(emergencyLogoutResult, null, 2));

  if (emergencyLogoutResult.data?.emergencyLogout) {
    console.log('✅ Emergency logout successful\n');
  } else {
    console.error('❌ Emergency logout failed\n');
  }

  console.log('🎉 Enhanced Unified Logout Testing Complete!');
  console.log('========================================');
  console.log('You can now test the UI at:', frontendUrl);
  console.log('GraphQL Playground available at: http://localhost:8080/playground');
};

testEnhancedLogout().catch(console.error);