#!/usr/bin/env node
/**
 * Agrinova Mobile Deployment Script
 * Handles device installation, ADB connections, and app deployment
 * Supports multiple deployment methods: USB, WiFi, and OTA
 */

const { execSync, spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const os = require('os');
const readline = require('readline');

// Configuration
const CONFIG = {
  adbPath: process.env.ADB_PATH || 'adb',
  buildDir: path.join(__dirname, '../builds'),
  tempDir: path.join(__dirname, '../temp'),
  logDir: path.join(__dirname, '../logs'),
  packageName: {
    development: 'com.agrinova.mobile.dev',
    staging: 'com.agrinova.mobile.staging',
    production: 'com.agrinova.mobile'
  }
};

// Utility functions
const log = {
  info: (msg) => console.log(`🔵 INFO: ${msg}`),
  success: (msg) => console.log(`🟢 SUCCESS: ${msg}`),
  warn: (msg) => console.log(`🟡 WARN: ${msg}`),
  error: (msg) => console.error(`🔴 ERROR: ${msg}`),
  section: (msg) => console.log(`\n${'='.repeat(60)}\n${msg}\n${'='.repeat(60)}`),
};

const execCommand = (command, options = {}) => {
  try {
    const result = execSync(command, { 
      encoding: 'utf8',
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

const checkADB = () => {
  try {
    execCommand(`${CONFIG.adbPath} version`, { stdio: 'pipe' });
    log.success('ADB is available and working');
    return true;
  } catch (error) {
    log.error('ADB not found or not working');
    log.info('Please install Android SDK Platform Tools and add adb to PATH');
    log.info('Or set ADB_PATH environment variable to point to adb executable');
    return false;
  }
};

const listConnectedDevices = () => {
  try {
    const result = execCommand(`${CONFIG.adbPath} devices`, { stdio: 'pipe' });
    const lines = result.split('\n').filter(line => line.trim() && !line.includes('List of devices'));
    const devices = lines.map(line => {
      const [id, status] = line.trim().split('\t');
      return { id, status };
    }).filter(device => device.status === 'device');
    
    return devices;
  } catch (error) {
    log.error('Failed to list connected devices');
    return [];
  }
};

const getDeviceInfo = (deviceId) => {
  try {
    const manufacturer = execCommand(`${CONFIG.adbPath} -s ${deviceId} shell getprop ro.product.manufacturer`, { stdio: 'pipe' }).trim();
    const model = execCommand(`${CONFIG.adbPath} -s ${deviceId} shell getprop ro.product.model`, { stdio: 'pipe' }).trim();
    const android = execCommand(`${CONFIG.adbPath} -s ${deviceId} shell getprop ro.build.version.release`, { stdio: 'pipe' }).trim();
    const api = execCommand(`${CONFIG.adbPath} -s ${deviceId} shell getprop ro.build.version.sdk`, { stdio: 'pipe' }).trim();
    
    return {
      manufacturer,
      model,
      android,
      api: parseInt(api)
    };
  } catch (error) {
    return { manufacturer: 'Unknown', model: 'Unknown', android: 'Unknown', api: 0 };
  }
};

const selectDevice = async (devices) => {
  if (devices.length === 0) {
    log.error('No devices connected');
    log.info('Please connect a device via USB or enable WiFi debugging');
    return null;
  }
  
  if (devices.length === 1) {
    const device = devices[0];
    const info = getDeviceInfo(device.id);
    log.info(`Using device: ${device.id} (${info.manufacturer} ${info.model})`);
    return device;
  }
  
  // Multiple devices - let user choose
  log.info('Multiple devices found:');
  devices.forEach((device, index) => {
    const info = getDeviceInfo(device.id);
    console.log(`  ${index + 1}. ${device.id} - ${info.manufacturer} ${info.model} (Android ${info.android})`);
  });
  
  const choice = await promptUser('Select device (1-' + devices.length + '): ');
  const deviceIndex = parseInt(choice) - 1;
  
  if (deviceIndex >= 0 && deviceIndex < devices.length) {
    return devices[deviceIndex];
  } else {
    log.error('Invalid selection');
    return null;
  }
};

const enableUSBDebugging = async () => {
  log.section('Enable USB Debugging');
  log.info('To enable USB debugging on your Android device:');
  console.log('1. Go to Settings > About Phone');
  console.log('2. Tap "Build number" 7 times to enable Developer Options');
  console.log('3. Go to Settings > Developer Options');
  console.log('4. Enable "USB Debugging"');
  console.log('5. Connect your device via USB cable');
  console.log('6. Accept the debugging permission dialog on your device');
  
  await promptUser('Press Enter when USB debugging is enabled...');
};

const connectWiFiDevice = async () => {
  log.section('WiFi ADB Connection');
  
  const ipAddress = await promptUser('Enter device IP address (or press Enter to skip): ');
  if (!ipAddress) {
    return false;
  }
  
  const port = await promptUser('Enter port (default 5555): ') || '5555';
  
  try {
    log.info(`Connecting to ${ipAddress}:${port}...`);
    execCommand(`${CONFIG.adbPath} connect ${ipAddress}:${port}`);
    log.success('WiFi connection established');
    return true;
  } catch (error) {
    log.error(`Failed to connect via WiFi: ${error.message}`);
    log.info('Make sure WiFi debugging is enabled on the device');
    return false;
  }
};

const findAPKFile = (env) => {
  const buildDir = path.join(CONFIG.buildDir, 'android');
  if (!fs.existsSync(buildDir)) {
    return null;
  }
  
  const files = fs.readdirSync(buildDir);
  const apkFiles = files.filter(file => 
    file.endsWith('.apk') && 
    file.includes(env) &&
    !file.includes('unaligned')
  );
  
  if (apkFiles.length === 0) {
    return null;
  }
  
  // Return the most recent APK file
  const apkFile = apkFiles.sort((a, b) => {
    const aStat = fs.statSync(path.join(buildDir, a));
    const bStat = fs.statSync(path.join(buildDir, b));
    return bStat.mtime - aStat.mtime;
  })[0];
  
  return path.join(buildDir, apkFile);
};

const installAPK = async (deviceId, apkPath, packageName) => {
  log.section(`Installing APK: ${path.basename(apkPath)}`);
  
  try {
    // Check if app is already installed
    const isInstalled = execCommand(
      `${CONFIG.adbPath} -s ${deviceId} shell pm list packages | grep ${packageName}`,
      { stdio: 'pipe', ignoreErrors: true }
    );
    
    if (isInstalled) {
      log.info('App is already installed, uninstalling first...');
      try {
        execCommand(`${CONFIG.adbPath} -s ${deviceId} uninstall ${packageName}`);
        log.info('Previous version uninstalled');
      } catch (error) {
        log.warn('Failed to uninstall previous version, continuing...');
      }
    }
    
    // Install APK
    log.info('Installing APK...');
    execCommand(`${CONFIG.adbPath} -s ${deviceId} install -r "${apkPath}"`);
    log.success('APK installed successfully');
    
    // Grant permissions
    await grantPermissions(deviceId, packageName);
    
    return true;
  } catch (error) {
    log.error(`Installation failed: ${error.message}`);
    return false;
  }
};

const grantPermissions = async (deviceId, packageName) => {
  log.info('Granting permissions...');
  
  const permissions = [
    'android.permission.CAMERA',
    'android.permission.ACCESS_FINE_LOCATION',
    'android.permission.ACCESS_COARSE_LOCATION',
    'android.permission.WRITE_EXTERNAL_STORAGE',
    'android.permission.READ_EXTERNAL_STORAGE',
  ];
  
  for (const permission of permissions) {
    try {
      execCommand(
        `${CONFIG.adbPath} -s ${deviceId} shell pm grant ${packageName} ${permission}`,
        { stdio: 'pipe', ignoreErrors: true }
      );
    } catch (error) {
      // Some permissions might not be grantable or already granted
    }
  }
  
  log.success('Permissions granted');
};

const launchApp = async (deviceId, packageName) => {
  try {
    log.info('Launching app...');
    execCommand(`${CONFIG.adbPath} -s ${deviceId} shell monkey -p ${packageName} -c android.intent.category.LAUNCHER 1`);
    log.success('App launched successfully');
    return true;
  } catch (error) {
    log.error(`Failed to launch app: ${error.message}`);
    return false;
  }
};

const deployOTA = async (env) => {
  log.section('Deploying via OTA (Over-The-Air)');
  
  try {
    // Check if EAS Update is configured
    const easJson = path.join(__dirname, '../eas.json');
    if (!fs.existsSync(easJson)) {
      log.error('eas.json not found. OTA updates require EAS configuration.');
      return false;
    }
    
    log.info(`Publishing OTA update for ${env} environment...`);
    execCommand(`npx eas update --branch ${env} --message "Deployment via OTA script"`);
    
    log.success('OTA update published successfully');
    log.info('Users will receive the update automatically');
    
    return true;
  } catch (error) {
    log.error(`OTA deployment failed: ${error.message}`);
    return false;
  }
};

const showDeviceInfo = (device) => {
  const info = getDeviceInfo(device.id);
  
  console.log('\nDevice Information:');
  console.log(`  Device ID: ${device.id}`);
  console.log(`  Manufacturer: ${info.manufacturer}`);
  console.log(`  Model: ${info.model}`);
  console.log(`  Android Version: ${info.android}`);
  console.log(`  API Level: ${info.api}`);
  
  // Check minimum requirements
  if (info.api < 21) {
    log.warn('Device API level is below minimum requirement (21)');
    log.warn('App may not work properly on this device');
  }
};

const generateDeploymentReport = (env, method, success, details) => {
  const report = {
    timestamp: new Date().toISOString(),
    environment: env,
    method,
    success,
    details,
    platform: os.platform(),
    nodeVersion: process.version
  };
  
  const reportFile = path.join(
    CONFIG.logDir, 
    `deployment-${new Date().toISOString().replace(/[:.]/g, '-')}.json`
  );
  
  if (!fs.existsSync(CONFIG.logDir)) {
    fs.mkdirSync(CONFIG.logDir, { recursive: true });
  }
  
  fs.writeFileSync(reportFile, JSON.stringify(report, null, 2));
  log.info(`Deployment report saved: ${reportFile}`);
};

// Main deployment function
const deploy = async () => {
  try {
    // Parse command line arguments
    const args = process.argv.slice(2);
    const env = args.find(arg => ['development', 'staging', 'production'].includes(arg)) || 'development';
    const method = args.find(arg => ['usb', 'wifi', 'ota'].includes(arg)) || 'usb';
    
    log.section(`Agrinova Mobile Deployment - ${env.toUpperCase()} via ${method.toUpperCase()}`);
    
    if (method === 'ota') {
      const success = await deployOTA(env);
      generateDeploymentReport(env, method, success, { type: 'ota' });
      return;
    }
    
    // Check ADB for USB/WiFi deployment
    if (!checkADB()) {
      process.exit(1);
    }
    
    // Handle WiFi connection
    if (method === 'wifi') {
      const connected = await connectWiFiDevice();
      if (!connected) {
        process.exit(1);
      }
    }
    
    // List and select device
    let devices = listConnectedDevices();
    
    if (devices.length === 0 && method === 'usb') {
      await enableUSBDebugging();
      devices = listConnectedDevices();
    }
    
    const selectedDevice = await selectDevice(devices);
    if (!selectedDevice) {
      process.exit(1);
    }
    
    // Show device information
    showDeviceInfo(selectedDevice);
    
    // Find APK file
    const apkPath = findAPKFile(env);
    if (!apkPath) {
      log.error(`No APK file found for ${env} environment`);
      log.info('Please build the app first using: npm run build:android');
      process.exit(1);
    }
    
    log.info(`Found APK: ${apkPath}`);
    
    // Install APK
    const packageName = CONFIG.packageName[env];
    const installed = await installAPK(selectedDevice.id, apkPath, packageName);
    
    if (installed) {
      // Launch app
      await launchApp(selectedDevice.id, packageName);
      
      // Generate deployment report
      generateDeploymentReport(env, method, true, {
        deviceId: selectedDevice.id,
        apkPath: path.basename(apkPath),
        packageName
      });
      
      log.section('Deployment Completed Successfully!');
      log.success(`App deployed to ${selectedDevice.id} via ${method}`);
    } else {
      generateDeploymentReport(env, method, false, {
        error: 'Installation failed'
      });
      process.exit(1);
    }
    
  } catch (error) {
    log.error('Deployment failed!');
    log.error(error.message);
    generateDeploymentReport('unknown', 'unknown', false, {
      error: error.message
    });
    process.exit(1);
  }
};

// Help function
const showHelp = () => {
  console.log(`
Agrinova Mobile Deployment Script

Usage:
  node scripts/deploy.js [environment] [method] [options]

Environments:
  development (default)
  staging
  production

Methods:
  usb        Deploy via USB connection (default)
  wifi       Deploy via WiFi ADB connection
  ota        Deploy via Over-The-Air updates

Options:
  --help     Show this help message

Examples:
  node scripts/deploy.js development usb
  node scripts/deploy.js staging wifi
  node scripts/deploy.js production ota

Prerequisites:
  - Android SDK Platform Tools (for adb)
  - USB debugging enabled on device (for USB/WiFi)
  - EAS CLI configured (for OTA)
`);
};

// Run the script
if (process.argv.includes('--help') || process.argv.includes('-h')) {
  showHelp();
} else {
  deploy();
}
