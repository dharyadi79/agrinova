#!/usr/bin/env node
/**
 * Agrinova Mobile Device Setup Script
 * Comprehensive ADB setup, device debugging, and connection management
 * Supports USB debugging, WiFi debugging, and device troubleshooting
 */

const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const os = require('os');
const readline = require('readline');

// Configuration
const CONFIG = {
  adbPath: process.env.ADB_PATH || 'adb',
  androidHome: process.env.ANDROID_HOME || process.env.ANDROID_SDK_ROOT,
  logDir: path.join(__dirname, '../logs'),
  tempDir: path.join(__dirname, '../temp'),
  wifiPort: 5555,
  requiredApiLevel: 21,
};

// Utility functions
const log = {
  info: (msg) => console.log(`🔵 INFO: ${msg}`),
  success: (msg) => console.log(`🟢 SUCCESS: ${msg}`),
  warn: (msg) => console.log(`🟡 WARN: ${msg}`),
  error: (msg) => console.error(`🔴 ERROR: ${msg}`),
  section: (msg) => console.log(`\n${'='.repeat(60)}\n${msg}\n${'='.repeat(60)}`),
  step: (step, total, msg) => console.log(`🔹 Step ${step}/${total}: ${msg}`),
};

const execCommand = (command, options = {}) => {
  try {
    const result = execSync(command, { 
      encoding: 'utf8',
      stdio: options.silent ? 'pipe' : 'inherit',
      ...options 
    });
    return result;
  } catch (error) {
    if (options.ignoreErrors) {
      return null;
    }
    throw error;
  }
};

const promptUser = (question) => {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
  });
  
  return new Promise(resolve => {
    rl.question(question, (answer) => {
      rl.close();
      resolve(answer.trim());
    });
  });
};

const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

// ADB and Android SDK setup functions
const checkAndroidSDK = () => {
  log.section('Checking Android SDK Installation');
  
  if (!CONFIG.androidHome) {
    log.error('ANDROID_HOME environment variable is not set');
    log.info('Please install Android SDK and set ANDROID_HOME environment variable');
    return false;
  }
  
  if (!fs.existsSync(CONFIG.androidHome)) {
    log.error(`Android SDK not found at: ${CONFIG.androidHome}`);
    return false;
  }
  
  log.success(`Android SDK found at: ${CONFIG.androidHome}`);
  
  // Check for platform-tools
  const platformToolsPath = path.join(CONFIG.androidHome, 'platform-tools');
  if (!fs.existsSync(platformToolsPath)) {
    log.error('platform-tools not found in Android SDK');
    log.info('Please install Android SDK Platform Tools');
    return false;
  }
  
  log.success('Platform tools found');
  
  // Check ADB
  const adbPath = path.join(platformToolsPath, os.platform() === 'win32' ? 'adb.exe' : 'adb');
  if (!fs.existsSync(adbPath)) {
    log.error('ADB not found in platform-tools');
    return false;
  }
  
  log.success('ADB executable found');
  return true;
};

const setupADB = () => {
  log.section('Setting up ADB');
  
  try {
    // Check ADB version
    const version = execCommand(`${CONFIG.adbPath} version`, { silent: true });
    log.info('ADB version:');
    console.log(version);
    
    // Start ADB server
    log.info('Starting ADB server...');
    execCommand(`${CONFIG.adbPath} start-server`);
    log.success('ADB server started');
    
    return true;
  } catch (error) {
    log.error(`ADB setup failed: ${error.message}`);
    return false;
  }
};

const listDevices = () => {
  try {
    const result = execCommand(`${CONFIG.adbPath} devices -l`, { silent: true });
    const lines = result.split('\n').filter(line => line.trim() && !line.includes('List of devices'));
    
    const devices = lines.map(line => {
      const parts = line.trim().split(/\s+/);
      const id = parts[0];
      const status = parts[1];
      const info = parts.slice(2).join(' ');
      
      return { id, status, info };
    });
    
    return devices;
  } catch (error) {
    log.error('Failed to list devices');
    return [];
  }
};

const getDeviceDetails = (deviceId) => {
  try {
    const props = {};
    const properties = [
      'ro.product.manufacturer',
      'ro.product.model',
      'ro.product.name',
      'ro.build.version.release',
      'ro.build.version.sdk',
      'ro.build.version.codename',
      'ro.product.cpu.abi',
      'ro.product.cpu.abilist',
      'ro.build.characteristics',
      'persist.vendor.radio.enable_wfc_nv_cfg',
    ];
    
    properties.forEach(prop => {
      try {
        const value = execCommand(`${CONFIG.adbPath} -s ${deviceId} shell getprop ${prop}`, { silent: true }).trim();
        props[prop.split('.').pop()] = value || 'Unknown';
      } catch {
        props[prop.split('.').pop()] = 'Unknown';
      }
    });
    
    // Get battery info
    try {
      const battery = execCommand(`${CONFIG.adbPath} -s ${deviceId} shell dumpsys battery`, { silent: true });
      const batteryLevel = battery.match(/level: (\d+)/)?.[1] || 'Unknown';
      const batteryStatus = battery.match(/status: (\d+)/)?.[1] || 'Unknown';
      props.batteryLevel = batteryLevel + '%';
      props.batteryStatus = batteryStatus === '2' ? 'Charging' : batteryStatus === '5' ? 'Full' : 'Unknown';
    } catch {
      props.batteryLevel = 'Unknown';
      props.batteryStatus = 'Unknown';
    }
    
    // Get screen info
    try {
      const display = execCommand(`${CONFIG.adbPath} -s ${deviceId} shell wm size`, { silent: true });
      props.screenSize = display.match(/Physical size: (\d+x\d+)/)?.[1] || 'Unknown';
    } catch {
      props.screenSize = 'Unknown';
    }
    
    return props;
  } catch (error) {
    return {};
  }
};

const displayDeviceInfo = (device) => {
  const details = getDeviceDetails(device.id);
  
  console.log(`\nDevice: ${device.id}`);
  console.log(`Status: ${device.status}`);
  console.log(`Manufacturer: ${details.manufacturer}`);
  console.log(`Model: ${details.model}`);
  console.log(`Android Version: ${details.release}`);
  console.log(`API Level: ${details.sdk}`);
  console.log(`CPU ABI: ${details.abi}`);
  console.log(`Screen Size: ${details.screenSize}`);
  console.log(`Battery Level: ${details.batteryLevel}`);
  console.log(`Battery Status: ${details.batteryStatus}`);
  
  // Check compatibility
  const apiLevel = parseInt(details.sdk);
  if (apiLevel < CONFIG.requiredApiLevel) {
    log.warn(`Device API level (${apiLevel}) is below minimum requirement (${CONFIG.requiredApiLevel})`);
  } else {
    log.success('Device meets minimum requirements');
  }
};

const enableUSBDebugging = async () => {
  log.section('Enable USB Debugging');
  
  console.log('To enable USB debugging on your Android device:');
  console.log('\n1. Open Settings app');
  console.log('2. Scroll to "About phone" or "About device"');
  console.log('3. Find "Build number" and tap it 7 times');
  console.log('4. You should see "You are now a developer!" message');
  console.log('5. Go back to Settings and find "Developer options"');
  console.log('6. Turn on "Developer options" if not already enabled');
  console.log('7. Turn on "USB debugging"');
  console.log('8. Connect your device via USB cable');
  console.log('9. Accept the "Allow USB debugging?" dialog on your device');
  console.log('10. Check "Always allow from this computer" (recommended)');
  
  console.log('\nTroubleshooting:');
  console.log('- Make sure you\'re using a data cable (not charge-only)');
  console.log('- Try different USB ports');
  console.log('- Enable "File Transfer" or "MTP" mode in USB connection options');
  
  await promptUser('\nPress Enter when USB debugging is enabled and device is connected...');
};

const setupWiFiDebugging = async (deviceId) => {
  log.section('Setting up WiFi Debugging');
  
  try {
    // First, enable TCP/IP mode
    log.step(1, 4, 'Enabling TCP/IP mode on device...');
    execCommand(`${CONFIG.adbPath} -s ${deviceId} tcpip ${CONFIG.wifiPort}`);
    log.success('TCP/IP mode enabled');
    
    await sleep(2000); // Wait for TCP/IP mode to activate
    
    // Get device IP address
    log.step(2, 4, 'Getting device IP address...');
    const ipResult = execCommand(`${CONFIG.adbPath} -s ${deviceId} shell ip route | grep wlan`, { silent: true, ignoreErrors: true });
    let deviceIP = null;
    
    if (ipResult) {
      const match = ipResult.match(/(\d+\.\d+\.\d+\.\d+)/);
      if (match) {
        deviceIP = match[1];
      }
    }
    
    // Alternative method to get IP
    if (!deviceIP) {
      const ipResult2 = execCommand(`${CONFIG.adbPath} -s ${deviceId} shell ifconfig wlan0 | grep 'inet addr'`, { silent: true, ignoreErrors: true });
      if (ipResult2) {
        const match = ipResult2.match(/inet addr:(\d+\.\d+\.\d+\.\d+)/);
        if (match) {
          deviceIP = match[1];
        }
      }
    }
    
    // If we still don't have IP, ask user
    if (!deviceIP) {
      log.warn('Could not automatically detect device IP address');
      console.log('To find your device IP address:');
      console.log('1. Go to Settings > WiFi on your device');
      console.log('2. Tap on connected WiFi network');
      console.log('3. Look for IP address in network details');
      deviceIP = await promptUser('Enter device IP address: ');
    } else {
      log.success(`Device IP address: ${deviceIP}`);
    }
    
    // Disconnect USB and connect via WiFi
    log.step(3, 4, 'You can now disconnect the USB cable');
    await promptUser('Disconnect USB cable and press Enter to continue...');
    
    log.step(4, 4, `Connecting to device via WiFi (${deviceIP}:${CONFIG.wifiPort})...`);
    execCommand(`${CONFIG.adbPath} connect ${deviceIP}:${CONFIG.wifiPort}`);
    
    // Verify connection
    const devices = listDevices();
    const wifiDevice = devices.find(d => d.id.includes(deviceIP));
    
    if (wifiDevice && wifiDevice.status === 'device') {
      log.success('WiFi debugging setup successful!');
      log.info(`Device is now connected via WiFi: ${wifiDevice.id}`);
      return true;
    } else {
      log.error('WiFi connection failed');
      return false;
    }
    
  } catch (error) {
    log.error(`WiFi debugging setup failed: ${error.message}`);
    return false;
  }
};

const disconnectWiFiDevice = async () => {
  log.section('Disconnecting WiFi Devices');
  
  const devices = listDevices();
  const wifiDevices = devices.filter(d => d.id.includes(':'));
  
  if (wifiDevices.length === 0) {
    log.info('No WiFi devices connected');
    return;
  }
  
  for (const device of wifiDevices) {
    try {
      log.info(`Disconnecting ${device.id}...`);
      execCommand(`${CONFIG.adbPath} disconnect ${device.id}`);
      log.success(`Disconnected ${device.id}`);
    } catch (error) {
      log.warn(`Failed to disconnect ${device.id}`);
    }
  }
};

const runDeviceDiagnostics = async (deviceId) => {
  log.section(`Running Diagnostics for ${deviceId}`);
  
  const diagnostics = {
    timestamp: new Date().toISOString(),
    deviceId,
    tests: []
  };
  
  // Test 1: Device connectivity
  log.step(1, 6, 'Testing device connectivity...');
  try {
    execCommand(`${CONFIG.adbPath} -s ${deviceId} shell echo "Connection test"`, { silent: true });
    diagnostics.tests.push({ name: 'Connectivity', status: 'PASS', message: 'Device responds to commands' });
    log.success('Connectivity: PASS');
  } catch (error) {
    diagnostics.tests.push({ name: 'Connectivity', status: 'FAIL', message: error.message });
    log.error('Connectivity: FAIL');
  }
  
  // Test 2: Package manager
  log.step(2, 6, 'Testing package manager...');
  try {
    execCommand(`${CONFIG.adbPath} -s ${deviceId} shell pm list packages | head -5`, { silent: true });
    diagnostics.tests.push({ name: 'Package Manager', status: 'PASS', message: 'PM accessible' });
    log.success('Package Manager: PASS');
  } catch (error) {
    diagnostics.tests.push({ name: 'Package Manager', status: 'FAIL', message: error.message });
    log.error('Package Manager: FAIL');
  }
  
  // Test 3: File system access
  log.step(3, 6, 'Testing file system access...');
  try {
    execCommand(`${CONFIG.adbPath} -s ${deviceId} shell ls /sdcard`, { silent: true });
    diagnostics.tests.push({ name: 'File System', status: 'PASS', message: 'Can access /sdcard' });
    log.success('File System: PASS');
  } catch (error) {
    diagnostics.tests.push({ name: 'File System', status: 'FAIL', message: error.message });
    log.error('File System: FAIL');
  }
  
  // Test 4: System properties
  log.step(4, 6, 'Testing system properties...');
  try {
    execCommand(`${CONFIG.adbPath} -s ${deviceId} shell getprop ro.build.version.release`, { silent: true });
    diagnostics.tests.push({ name: 'System Properties', status: 'PASS', message: 'Can read system properties' });
    log.success('System Properties: PASS');
  } catch (error) {
    diagnostics.tests.push({ name: 'System Properties', status: 'FAIL', message: error.message });
    log.error('System Properties: FAIL');
  }
  
  // Test 5: Performance
  log.step(5, 6, 'Testing performance...');
  const startTime = Date.now();
  try {
    execCommand(`${CONFIG.adbPath} -s ${deviceId} shell echo "Performance test"`, { silent: true });
    const responseTime = Date.now() - startTime;
    diagnostics.tests.push({ 
      name: 'Performance', 
      status: responseTime < 1000 ? 'PASS' : 'WARN', 
      message: `Response time: ${responseTime}ms` 
    });
    log.success(`Performance: ${responseTime}ms`);
  } catch (error) {
    diagnostics.tests.push({ name: 'Performance', status: 'FAIL', message: error.message });
    log.error('Performance: FAIL');
  }
  
  // Test 6: Permissions
  log.step(6, 6, 'Testing permission management...');
  try {
    execCommand(`${CONFIG.adbPath} -s ${deviceId} shell pm list permissions | head -5`, { silent: true });
    diagnostics.tests.push({ name: 'Permissions', status: 'PASS', message: 'Can list permissions' });
    log.success('Permissions: PASS');
  } catch (error) {
    diagnostics.tests.push({ name: 'Permissions', status: 'FAIL', message: error.message });
    log.error('Permissions: FAIL');
  }
  
  // Save diagnostics report
  const reportFile = path.join(CONFIG.logDir, `device-diagnostics-${deviceId}-${Date.now()}.json`);
  if (!fs.existsSync(CONFIG.logDir)) {
    fs.mkdirSync(CONFIG.logDir, { recursive: true });
  }
  fs.writeFileSync(reportFile, JSON.stringify(diagnostics, null, 2));
  
  // Summary
  const passed = diagnostics.tests.filter(t => t.status === 'PASS').length;
  const failed = diagnostics.tests.filter(t => t.status === 'FAIL').length;
  const warned = diagnostics.tests.filter(t => t.status === 'WARN').length;
  
  console.log(`\nDiagnostics Summary:`);
  console.log(`  Passed: ${passed}`);
  console.log(`  Failed: ${failed}`);
  console.log(`  Warnings: ${warned}`);
  console.log(`  Report: ${reportFile}`);
  
  return diagnostics;
};

const clearDeviceCache = async (deviceId) => {
  log.section('Clearing Device Cache');
  
  const confirm = await promptUser('This will clear ADB cache and restart server. Continue? (y/N): ');
  if (confirm.toLowerCase() !== 'y') {
    log.info('Cache clearing cancelled');
    return;
  }
  
  try {
    log.info('Killing ADB server...');
    execCommand(`${CONFIG.adbPath} kill-server`);
    
    await sleep(2000);
    
    log.info('Starting ADB server...');
    execCommand(`${CONFIG.adbPath} start-server`);
    
    log.success('ADB server restarted');
    
    // Verify device connection
    const devices = listDevices();
    const device = devices.find(d => d.id === deviceId);
    
    if (device) {
      log.success(`Device ${deviceId} reconnected successfully`);
    } else {
      log.warn(`Device ${deviceId} not found after restart. You may need to reconnect.`);
    }
    
  } catch (error) {
    log.error(`Failed to clear cache: ${error.message}`);
  }
};

const showTroubleshootingGuide = () => {
  log.section('Troubleshooting Guide');
  
  console.log('Common Issues and Solutions:');
  console.log('');
  console.log('1. Device not detected:');
  console.log('   - Check USB cable (use data cable, not charge-only)');
  console.log('   - Enable USB debugging in Developer Options');
  console.log('   - Try different USB ports');
  console.log('   - Restart ADB server: adb kill-server && adb start-server');
  console.log('');
  console.log('2. "unauthorized" status:');
  console.log('   - Check device screen for authorization dialog');
  console.log('   - Enable "Always allow from this computer"');
  console.log('   - Revoke USB debugging authorizations and try again');
  console.log('');
  console.log('3. "device offline" status:');
  console.log('   - Disconnect and reconnect USB cable');
  console.log('   - Clear device cache and restart ADB');
  console.log('   - Check if device has sufficient battery (>15%)');
  console.log('');
  console.log('4. WiFi debugging issues:');
  console.log('   - Ensure device and computer are on same network');
  console.log('   - Check firewall settings');
  console.log('   - Verify port 5555 is not blocked');
  console.log('');
  console.log('5. Installation failures:');
  console.log('   - Enable "Install unknown apps" for USB debugging');
  console.log('   - Clear space on device storage');
  console.log('   - Uninstall previous app versions');
  console.log('');
};

// Main menu function
const showMainMenu = async () => {
  console.log('\nAgrinova Device Setup - Main Menu:');
  console.log('1. Check Android SDK and ADB');
  console.log('2. List connected devices');
  console.log('3. Enable USB debugging guide');
  console.log('4. Setup WiFi debugging');
  console.log('5. Run device diagnostics');
  console.log('6. Clear device cache');
  console.log('7. Disconnect WiFi devices');
  console.log('8. Troubleshooting guide');
  console.log('9. Exit');
  
  const choice = await promptUser('Select option (1-9): ');
  return choice;
};

// Main function
const main = async () => {
  log.section('Agrinova Mobile Device Setup');
  
  while (true) {
    try {
      const choice = await showMainMenu();
      
      switch (choice) {
        case '1':
          checkAndroidSDK();
          setupADB();
          break;
          
        case '2':
          const devices = listDevices();
          if (devices.length === 0) {
            log.info('No devices connected');
          } else {
            log.success(`Found ${devices.length} device(s):`);
            devices.forEach(device => {
              displayDeviceInfo(device);
            });
          }
          break;
          
        case '3':
          await enableUSBDebugging();
          break;
          
        case '4':
          const connectedDevices = listDevices().filter(d => d.status === 'device' && !d.id.includes(':'));
          if (connectedDevices.length === 0) {
            log.error('No USB devices connected. Please connect a device first.');
          } else if (connectedDevices.length === 1) {
            await setupWiFiDebugging(connectedDevices[0].id);
          } else {
            log.info('Multiple devices found:');
            connectedDevices.forEach((device, index) => {
              console.log(`  ${index + 1}. ${device.id}`);
            });
            const deviceChoice = await promptUser('Select device (1-' + connectedDevices.length + '): ');
            const deviceIndex = parseInt(deviceChoice) - 1;
            if (deviceIndex >= 0 && deviceIndex < connectedDevices.length) {
              await setupWiFiDebugging(connectedDevices[deviceIndex].id);
            }
          }
          break;
          
        case '5':
          const diagDevices = listDevices().filter(d => d.status === 'device');
          if (diagDevices.length === 0) {
            log.error('No devices available for diagnostics');
          } else if (diagDevices.length === 1) {
            await runDeviceDiagnostics(diagDevices[0].id);
          } else {
            log.info('Multiple devices found:');
            diagDevices.forEach((device, index) => {
              console.log(`  ${index + 1}. ${device.id}`);
            });
            const deviceChoice = await promptUser('Select device (1-' + diagDevices.length + '): ');
            const deviceIndex = parseInt(deviceChoice) - 1;
            if (deviceIndex >= 0 && deviceIndex < diagDevices.length) {
              await runDeviceDiagnostics(diagDevices[deviceIndex].id);
            }
          }
          break;
          
        case '6':
          const cacheDevices = listDevices();
          if (cacheDevices.length === 0) {
            await clearDeviceCache();
          } else {
            log.info('This will affect all connected devices.');
            await clearDeviceCache();
          }
          break;
          
        case '7':
          await disconnectWiFiDevice();
          break;
          
        case '8':
          showTroubleshootingGuide();
          break;
          
        case '9':
          log.info('Exiting device setup');
          process.exit(0);
          
        default:
          log.warn('Invalid choice. Please select 1-9.');
      }
      
      await promptUser('\nPress Enter to continue...');
      
    } catch (error) {
      log.error(`Error: ${error.message}`);
      await promptUser('Press Enter to continue...');
    }
  }
};

// Run the script
if (require.main === module) {
  main();
}

module.exports = {
  checkAndroidSDK,
  setupADB,
  listDevices,
  getDeviceDetails,
  setupWiFiDebugging,
  runDeviceDiagnostics,
};
