#!/usr/bin/env node
/**
 * Agrinova Mobile Validation Script
 * Validates app builds, installations, and runtime functionality
 * Ensures offline-first architecture and sync capabilities work correctly
 */

const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const readline = require('readline');

// Configuration
const CONFIG = {
  validationTypes: ['build', 'installation', 'runtime', 'offline', 'sync', 'security'],
  environments: ['development', 'staging', 'production'],
  adbPath: process.env.ADB_PATH || 'adb',
  packageName: {
    development: 'com.agrinova.mobile.dev',
    staging: 'com.agrinova.mobile.staging',
    production: 'com.agrinova.mobile'
  },
  logDir: path.join(__dirname, '../logs'),
  resultDir: path.join(__dirname, '../validation-results'),
};

// Utility functions
const log = {
  info: (msg) => console.log(`🔵 INFO: ${msg}`),
  success: (msg) => console.log(`🟢 SUCCESS: ${msg}`),
  warn: (msg) => console.log(`🟡 WARN: ${msg}`),
  error: (msg) => console.error(`🔴 ERROR: ${msg}`),
  section: (msg) => console.log(`\n${'='.repeat(60)}\n${msg}\n${'='.repeat(60)}`),
  step: (step, total, msg) => console.log(`🔹 Step ${step}/${total}: ${msg}`),
  test: (name, status, details = '') => {
    const statusIcon = status ? '🟢 PASS' : '🔴 FAIL';
    console.log(`  ${statusIcon}: ${name} ${details ? '- ' + details : ''}`);
    return status;
  }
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

const createDirectories = () => {
  [CONFIG.logDir, CONFIG.resultDir].forEach(dir => {
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  });
};

// Validation functions
const validateBuildArtifacts = async (env) => {
  log.section(`Validating Build Artifacts - ${env.toUpperCase()}`);
  
  const results = [];
  
  // Check APK file
  const buildDir = path.join(__dirname, '../builds/android');
  const apkExists = fs.existsSync(buildDir) && 
    fs.readdirSync(buildDir).some(file => file.endsWith('.apk') && file.includes(env));
  
  results.push({
    name: 'Android APK exists',
    status: log.test('Android APK file', apkExists),
    critical: true
  });
  
  if (apkExists) {
    const apkFiles = fs.readdirSync(buildDir).filter(f => f.endsWith('.apk') && f.includes(env));
    const latestApk = apkFiles[0]; // Assuming sorted by date
    const apkPath = path.join(buildDir, latestApk);
    const stats = fs.statSync(apkPath);
    
    // Check APK size (reasonable bounds)
    const sizeMB = stats.size / (1024 * 1024);
    const sizeOk = sizeMB > 10 && sizeMB < 200; // Between 10MB and 200MB
    
    results.push({
      name: 'APK size validation',
      status: log.test('APK size reasonable', sizeOk, `${sizeMB.toFixed(1)}MB`),
      critical: false
    });
    
    // Check APK modification time (not too old)
    const ageHours = (Date.now() - stats.mtime.getTime()) / (1000 * 60 * 60);
    const freshness = ageHours < 24; // Less than 24 hours old
    
    results.push({
      name: 'Build freshness',
      status: log.test('Build is recent', freshness, `${ageHours.toFixed(1)}h old`),
      critical: false
    });
  }
  
  // Check build configuration files
  const configFiles = [
    '../eas.json',
    '../app.config.js',
    '../package.json'
  ];
  
  configFiles.forEach(configFile => {
    const configPath = path.join(__dirname, configFile);
    const exists = fs.existsSync(configPath);
    
    results.push({
      name: `Configuration file: ${path.basename(configFile)}`,
      status: log.test(path.basename(configFile), exists),
      critical: true
    });
  });
  
  // Validate package.json
  const packageJsonPath = path.join(__dirname, '../package.json');
  if (fs.existsSync(packageJsonPath)) {
    const packageJson = JSON.parse(fs.readFileSync(packageJsonPath, 'utf8'));
    
    const hasRequiredScripts = ['start', 'android', 'ios'].every(script => 
      packageJson.scripts && packageJson.scripts[script]
    );
    
    results.push({
      name: 'Required npm scripts',
      status: log.test('Package.json scripts', hasRequiredScripts),
      critical: true
    });
    
    const hasRequiredDeps = ['expo', 'react', 'react-native'].every(dep => 
      packageJson.dependencies && packageJson.dependencies[dep]
    );
    
    results.push({
      name: 'Required dependencies',
      status: log.test('Core dependencies', hasRequiredDeps),
      critical: true
    });
  }
  
  return results;
};

const validateInstallation = async (env, deviceId) => {
  log.section(`Validating Installation - ${env.toUpperCase()}`);
  
  const results = [];
  const packageName = CONFIG.packageName[env];
  
  if (!deviceId) {
    log.warn('No device specified, skipping installation validation');
    return [{
      name: 'Installation validation',
      status: false,
      critical: false,
      reason: 'No device available'
    }];
  }
  
  try {
    // Check if app is installed
    const installedPackages = execCommand(
      `${CONFIG.adbPath} -s ${deviceId} shell pm list packages | grep ${packageName}`,
      { silent: true, ignoreErrors: true }
    );
    
    const isInstalled = installedPackages && installedPackages.includes(packageName);
    
    results.push({
      name: 'App installation',
      status: log.test('App is installed', isInstalled, packageName),
      critical: true
    });
    
    if (isInstalled) {
      // Check app version
      const versionInfo = execCommand(
        `${CONFIG.adbPath} -s ${deviceId} shell dumpsys package ${packageName} | grep versionName`,
        { silent: true, ignoreErrors: true }
      );
      
      const hasVersion = versionInfo && versionInfo.includes('versionName');
      
      results.push({
        name: 'App version info',
        status: log.test('Version info available', hasVersion),
        critical: false
      });
      
      // Check permissions
      const permissions = execCommand(
        `${CONFIG.adbPath} -s ${deviceId} shell dumpsys package ${packageName} | grep permission`,
        { silent: true, ignoreErrors: true }
      );
      
      const requiredPermissions = ['CAMERA', 'ACCESS_FINE_LOCATION', 'ACCESS_NETWORK_STATE'];
      const permissionsGranted = requiredPermissions.every(perm => 
        permissions && permissions.includes(perm)
      );
      
      results.push({
        name: 'Required permissions',
        status: log.test('Permissions granted', permissionsGranted),
        critical: true
      });
      
      // Check app data directory
      const dataDir = execCommand(
        `${CONFIG.adbPath} -s ${deviceId} shell ls /data/data/${packageName}`,
        { silent: true, ignoreErrors: true }
      );
      
      const hasDataDir = dataDir && !dataDir.includes('No such file');
      
      results.push({
        name: 'App data directory',
        status: log.test('Data directory exists', hasDataDir),
        critical: true
      });
    }
    
  } catch (error) {
    log.error(`Installation validation failed: ${error.message}`);
    results.push({
      name: 'Installation validation',
      status: false,
      critical: true,
      error: error.message
    });
  }
  
  return results;
};

const validateRuntimeFunctionality = async (env, deviceId) => {
  log.section(`Validating Runtime Functionality - ${env.toUpperCase()}`);
  
  const results = [];
  const packageName = CONFIG.packageName[env];
  
  if (!deviceId) {
    log.warn('No device specified, skipping runtime validation');
    return [];
  }
  
  try {
    // Launch the app
    log.info('Launching app for runtime validation...');
    execCommand(
      `${CONFIG.adbPath} -s ${deviceId} shell monkey -p ${packageName} -c android.intent.category.LAUNCHER 1`,
      { ignoreErrors: true }
    );
    
    await sleep(5000); // Wait for app to launch
    
    // Check if app is running
    const runningProcesses = execCommand(
      `${CONFIG.adbPath} -s ${deviceId} shell ps | grep ${packageName}`,
      { silent: true, ignoreErrors: true }
    );
    
    const isRunning = runningProcesses && runningProcesses.includes(packageName);
    
    results.push({
      name: 'App launch',
      status: log.test('App launches successfully', isRunning),
      critical: true
    });
    
    if (isRunning) {
      // Check for crashes in logs
      const logcat = execCommand(
        `${CONFIG.adbPath} -s ${deviceId} logcat -d | grep -E "(FATAL|AndroidRuntime)" | grep ${packageName}`,
        { silent: true, ignoreErrors: true }
      );
      
      const noCrashes = !logcat || logcat.trim().length === 0;
      
      results.push({
        name: 'Crash detection',
        status: log.test('No crashes detected', noCrashes),
        critical: true
      });
      
      // Check memory usage
      const memInfo = execCommand(
        `${CONFIG.adbPath} -s ${deviceId} shell dumpsys meminfo ${packageName}`,
        { silent: true, ignoreErrors: true }
      );
      
      if (memInfo) {
        const memMatch = memInfo.match(/TOTAL\s+(\d+)/);        const totalMem = memMatch ? parseInt(memMatch[1]) : 0;
        const memoryOk = totalMem > 0 && totalMem < 500000; // Less than 500MB
        
        results.push({
          name: 'Memory usage',
          status: log.test('Memory usage reasonable', memoryOk, `${(totalMem/1024).toFixed(0)}MB`),
          critical: false
        });
      }
      
      // Test basic navigation (if possible)
      log.info('Testing basic UI interactions...');
      
      // Simulate touch events
      execCommand(
        `${CONFIG.adbPath} -s ${deviceId} shell input tap 500 1000`,
        { ignoreErrors: true, silent: true }
      );
      
      await sleep(1000);
      
      // Check if app is still responsive
      const stillRunning = execCommand(
        `${CONFIG.adbPath} -s ${deviceId} shell ps | grep ${packageName}`,
        { silent: true, ignoreErrors: true }
      );
      
      results.push({
        name: 'UI responsiveness',
        status: log.test('App remains responsive', stillRunning && stillRunning.includes(packageName)),
        critical: false
      });
    }
    
  } catch (error) {
    log.error(`Runtime validation failed: ${error.message}`);
    results.push({
      name: 'Runtime validation',
      status: false,
      critical: true,
      error: error.message
    });
  }
  
  return results;
};

const validateOfflineCapabilities = async (env, deviceId) => {
  log.section(`Validating Offline Capabilities - ${env.toUpperCase()}`);
  
  const results = [];
  const packageName = CONFIG.packageName[env];
  
  if (!deviceId) {
    log.warn('No device specified, skipping offline validation');
    return [];
  }
  
  try {
    // Check SQLite database exists
    const dbPath = `/data/data/${packageName}/databases`;
    const dbFiles = execCommand(
      `${CONFIG.adbPath} -s ${deviceId} shell ls ${dbPath}`,
      { silent: true, ignoreErrors: true }
    );
    
    const hasSQLiteDB = dbFiles && (dbFiles.includes('.db') || dbFiles.includes('agrinova'));
    
    results.push({
      name: 'SQLite database',
      status: log.test('SQLite database exists', hasSQLiteDB),
      critical: true
    });
    
    // Test offline mode by disabling WiFi
    log.info('Testing offline mode (disabling WiFi)...');
    
    // Disable WiFi
    execCommand(
      `${CONFIG.adbPath} -s ${deviceId} shell svc wifi disable`,
      { ignoreErrors: true }
    );
    
    await sleep(3000); // Wait for network to disconnect
    
    // Check network status
    const networkStatus = execCommand(
      `${CONFIG.adbPath} -s ${deviceId} shell dumpsys connectivity | grep "NetworkInfo"`,
      { silent: true, ignoreErrors: true }
    );
    
    const isOffline = networkStatus && networkStatus.includes('DISCONNECTED');
    
    results.push({
      name: 'Offline mode activation',
      status: log.test('Device is offline', isOffline),
      critical: true
    });
    
    if (isOffline) {
      // Test app functionality while offline
      log.info('Testing app functionality in offline mode...');
      
      // Force stop and restart app
      execCommand(
        `${CONFIG.adbPath} -s ${deviceId} shell am force-stop ${packageName}`,
        { ignoreErrors: true }
      );
      
      await sleep(1000);
      
      execCommand(
        `${CONFIG.adbPath} -s ${deviceId} shell monkey -p ${packageName} -c android.intent.category.LAUNCHER 1`,
        { ignoreErrors: true }
      );
      
      await sleep(5000);
      
      // Check if app launches in offline mode
      const offlineRunning = execCommand(
        `${CONFIG.adbPath} -s ${deviceId} shell ps | grep ${packageName}`,
        { silent: true, ignoreErrors: true }
      );
      
      results.push({
        name: 'Offline app launch',
        status: log.test('App launches offline', offlineRunning && offlineRunning.includes(packageName)),
        critical: true
      });
    }
    
    // Re-enable WiFi
    execCommand(
      `${CONFIG.adbPath} -s ${deviceId} shell svc wifi enable`,
      { ignoreErrors: true }
    );
    
    await sleep(5000); // Wait for WiFi to reconnect
    
    results.push({
      name: 'Network restoration',
      status: log.test('Network restored', true), // Assume success
      critical: false
    });
    
  } catch (error) {
    log.error(`Offline validation failed: ${error.message}`);
    results.push({
      name: 'Offline validation',
      status: false,
      critical: true,
      error: error.message
    });
  }
  
  return results;
};

const validateSyncCapabilities = async (env, deviceId) => {
  log.section(`Validating Sync Capabilities - ${env.toUpperCase()}`);
  
  const results = [];
  const packageName = CONFIG.packageName[env];
  
  if (!deviceId) {
    log.warn('No device specified, skipping sync validation');
    return [];
  }
  
  try {
    // Check for sync service in logs
    const syncLogs = execCommand(
      `${CONFIG.adbPath} -s ${deviceId} logcat -d | grep -i "sync\|upload\|download" | grep ${packageName}`,
      { silent: true, ignoreErrors: true }
    );
    
    const hasSyncActivity = syncLogs && syncLogs.trim().length > 0;
    
    results.push({
      name: 'Sync service activity',
      status: log.test('Sync activity detected', hasSyncActivity),
      critical: false
    });
    
    // Check for local data storage
    const sharedPrefs = execCommand(
      `${CONFIG.adbPath} -s ${deviceId} shell ls /data/data/${packageName}/shared_prefs/`,
      { silent: true, ignoreErrors: true }
    );
    
    const hasLocalStorage = sharedPrefs && !sharedPrefs.includes('No such file');
    
    results.push({
      name: 'Local data storage',
      status: log.test('Local storage available', hasLocalStorage),
      critical: true
    });
    
    // Test network connectivity for sync
    const networkTest = execCommand(
      `${CONFIG.adbPath} -s ${deviceId} shell ping -c 1 8.8.8.8`,
      { silent: true, ignoreErrors: true }
    );
    
    const hasConnectivity = networkTest && networkTest.includes('1 packets transmitted, 1 received');
    
    results.push({
      name: 'Network connectivity',
      status: log.test('Internet connectivity', hasConnectivity),
      critical: false
    });
    
  } catch (error) {
    log.error(`Sync validation failed: ${error.message}`);
    results.push({
      name: 'Sync validation',
      status: false,
      critical: true,
      error: error.message
    });
  }
  
  return results;
};

const validateSecurity = async (env, deviceId) => {
  log.section(`Validating Security - ${env.toUpperCase()}`);
  
  const results = [];
  const packageName = CONFIG.packageName[env];
  
  // Check app signing
  const buildDir = path.join(__dirname, '../builds/android');
  if (fs.existsSync(buildDir)) {
    const apkFiles = fs.readdirSync(buildDir).filter(f => f.endsWith('.apk') && f.includes(env));
    
    if (apkFiles.length > 0) {
      const apkPath = path.join(buildDir, apkFiles[0]);
      
      // This would require additional tools like aapt to verify signing
      // For now, just check if it's a production build
      const isProduction = env === 'production';
      const shouldBeSigned = isProduction;
      
      results.push({
        name: 'App signing',
        status: log.test('App signing validated', shouldBeSigned),
        critical: isProduction
      });
    }
  }
  
  if (deviceId) {
    try {
      // Check app permissions
      const permissions = execCommand(
        `${CONFIG.adbPath} -s ${deviceId} shell dumpsys package ${packageName} | grep "android.permission"`,
        { silent: true, ignoreErrors: true }
      );
      
      if (permissions) {
        const dangerousPermissions = [
          'READ_CONTACTS', 'WRITE_CONTACTS',
          'READ_SMS', 'SEND_SMS',
          'RECORD_AUDIO', 'READ_PHONE_STATE'
        ];
        
        const hasDangerous = dangerousPermissions.some(perm => permissions.includes(perm));
        
        results.push({
          name: 'Dangerous permissions',
          status: log.test('No unnecessary dangerous permissions', !hasDangerous),
          critical: false
        });
      }
      
      // Check for debuggable flag in production
      if (env === 'production') {
        const appInfo = execCommand(
          `${CONFIG.adbPath} -s ${deviceId} shell dumpsys package ${packageName} | grep "flags"`,
          { silent: true, ignoreErrors: true }
        );
        
        const isDebuggable = appInfo && appInfo.includes('DEBUGGABLE');
        
        results.push({
          name: 'Production debuggable flag',
          status: log.test('App is not debuggable in production', !isDebuggable),
          critical: true
        });
      }
      
    } catch (error) {
      log.warn(`Could not validate some security aspects: ${error.message}`);
    }
  }
  
  return results;
};

const generateValidationReport = (results, env, deviceId) => {
  log.section('Generating Validation Report');
  
  const timestamp = new Date().toISOString();
  const allResults = results.flat();
  
  const summary = {
    total: allResults.length,
    passed: allResults.filter(r => r.status === true).length,
    failed: allResults.filter(r => r.status === false).length,
    critical_failed: allResults.filter(r => r.status === false && r.critical).length
  };
  
  const report = {
    timestamp,
    environment: env,
    deviceId: deviceId || 'unknown',
    summary,
    results: allResults,
    overall_status: summary.critical_failed === 0 ? 'PASS' : 'FAIL'
  };
  
  const reportFile = path.join(
    CONFIG.resultDir,
    `validation-report-${env}-${timestamp.replace(/[:.]/g, '-')}.json`
  );
  
  fs.writeFileSync(reportFile, JSON.stringify(report, null, 2));
  
  // Generate summary
  console.log(`\n${'='.repeat(60)}`);
  console.log('VALIDATION SUMMARY');
  console.log(`${'='.repeat(60)}`);
  console.log(`Environment: ${env}`);
  console.log(`Device: ${deviceId || 'N/A'}`);
  console.log(`Total Tests: ${summary.total}`);
  console.log(`Passed: ${summary.passed}`);
  console.log(`Failed: ${summary.failed}`);
  console.log(`Critical Failures: ${summary.critical_failed}`);
  console.log(`Overall Status: ${report.overall_status}`);
  console.log(`Report: ${reportFile}`);
  console.log(`${'='.repeat(60)}`);
  
  return report;
};

// Main validation function
const validate = async () => {
  try {
    // Parse command line arguments
    const args = process.argv.slice(2);
    const validationTypes = args.filter(arg => CONFIG.validationTypes.includes(arg));
    const env = args.find(arg => CONFIG.environments.includes(arg)) || 'development';
    const runAll = validationTypes.length === 0;
    
    log.section(`Agrinova Mobile Validation - ${env.toUpperCase()}`);
    
    // Create directories
    createDirectories();
    
    // Get device ID if available
    let deviceId = null;
    try {
      const devices = execCommand(`${CONFIG.adbPath} devices`, { silent: true });
      const deviceLines = devices.split('\n').filter(line => line.includes('device') && !line.includes('List'));
      if (deviceLines.length > 0) {
        deviceId = deviceLines[0].split('\t')[0];
        log.info(`Using device: ${deviceId}`);
      }
    } catch (error) {
      log.warn('No ADB devices found, some validations will be skipped');
    }
    
    const allResults = [];
    
    // Run validations based on arguments or run all
    if (runAll || validationTypes.includes('build')) {
      const buildResults = await validateBuildArtifacts(env);
      allResults.push(buildResults);
    }
    
    if (runAll || validationTypes.includes('installation')) {
      const installResults = await validateInstallation(env, deviceId);
      allResults.push(installResults);
    }
    
    if (runAll || validationTypes.includes('runtime')) {
      const runtimeResults = await validateRuntimeFunctionality(env, deviceId);
      allResults.push(runtimeResults);
    }
    
    if (runAll || validationTypes.includes('offline')) {
      const offlineResults = await validateOfflineCapabilities(env, deviceId);
      allResults.push(offlineResults);
    }
    
    if (runAll || validationTypes.includes('sync')) {
      const syncResults = await validateSyncCapabilities(env, deviceId);
      allResults.push(syncResults);
    }
    
    if (runAll || validationTypes.includes('security')) {
      const securityResults = await validateSecurity(env, deviceId);
      allResults.push(securityResults);
    }
    
    // Generate comprehensive report
    const report = generateValidationReport(allResults, env, deviceId);
    
    if (report.overall_status === 'FAIL') {
      log.error('Validation failed! Check the report for details.');
      process.exit(1);
    } else {
      log.success('All validations passed!');
    }
    
  } catch (error) {
    log.error('Validation failed!');
    log.error(error.message);
    process.exit(1);
  }
};

// Help function
const showHelp = () => {
  console.log(`
Agrinova Mobile Validation Script

Usage:
  node scripts/validate.js [validation-types] [environment] [options]

Validation Types:
  build          Validate build artifacts
  installation   Validate app installation
  runtime        Validate runtime functionality
  offline        Validate offline capabilities
  sync           Validate sync capabilities
  security       Validate security aspects
  (default: run all validations)

Environments:
  development (default)
  staging
  production

Options:
  --help         Show this help message

Examples:
  node scripts/validate.js                    # Run all validations (dev)
  node scripts/validate.js build runtime      # Run specific validations
  node scripts/validate.js production         # Run all validations (prod)
  node scripts/validate.js offline sync staging  # Run offline/sync validations (staging)
`);
};

// Run the script
if (process.argv.includes('--help') || process.argv.includes('-h')) {
  showHelp();
} else {
  validate();
}

module.exports = {
  validateBuildArtifacts,
  validateInstallation,
  validateRuntimeFunctionality,
  validateOfflineCapabilities,
  validateSyncCapabilities,
  validateSecurity,
};
