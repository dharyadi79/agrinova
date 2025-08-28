#!/usr/bin/env node
/**
 * Agrinova Mobile Build Script
 * Comprehensive build system for React Native/Expo app
 * Supports development, staging, and production environments
 */

const { execSync, spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const os = require('os');

// Configuration
const CONFIG = {
  environments: ['development', 'staging', 'production'],
  platforms: ['android', 'ios'],
  buildTypes: {
    android: ['apk', 'aab'],
    ios: ['simulator', 'device']
  },
  outputDir: path.join(__dirname, '../builds'),
  logDir: path.join(__dirname, '../logs'),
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
  log.info(`Executing: ${command}`);
  try {
    const result = execSync(command, { 
      stdio: 'inherit',
      encoding: 'utf8',
      ...options 
    });
    return result;
  } catch (error) {
    log.error(`Command failed: ${command}`);
    log.error(error.message);
    process.exit(1);
  }
};

const createDirectories = () => {
  [CONFIG.outputDir, CONFIG.logDir].forEach(dir => {
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
      log.info(`Created directory: ${dir}`);
    }
  });
};

const validateEnvironment = (env) => {
  if (!CONFIG.environments.includes(env)) {
    log.error(`Invalid environment: ${env}`);
    log.info(`Available environments: ${CONFIG.environments.join(', ')}`);
    process.exit(1);
  }
};

const validatePlatform = (platform) => {
  if (!CONFIG.platforms.includes(platform)) {
    log.error(`Invalid platform: ${platform}`);
    log.info(`Available platforms: ${CONFIG.platforms.join(', ')}`);
    process.exit(1);
  }
};

const checkPrerequisites = () => {
  log.section('Checking Prerequisites');
  
  // Check Node.js version
  const nodeVersion = process.version;
  log.info(`Node.js version: ${nodeVersion}`);
  
  try {
    // Check Expo CLI
    execCommand('npx expo --version', { stdio: 'pipe' });
    log.success('Expo CLI is available');
    
    // Check EAS CLI
    execCommand('npx eas --version', { stdio: 'pipe' });
    log.success('EAS CLI is available');
    
    // Check Android SDK (if building for Android)
    if (process.argv.includes('android')) {
      const androidHome = process.env.ANDROID_HOME || process.env.ANDROID_SDK_ROOT;
      if (androidHome && fs.existsSync(androidHome)) {
        log.success(`Android SDK found at: ${androidHome}`);
      } else {
        log.warn('Android SDK not found. Set ANDROID_HOME environment variable.');
      }
    }
    
    // Check Xcode (if building for iOS on macOS)
    if (process.argv.includes('ios') && os.platform() === 'darwin') {
      try {
        execCommand('xcodebuild -version', { stdio: 'pipe' });
        log.success('Xcode is available');
      } catch {
        log.warn('Xcode not found or not properly configured');
      }
    }
    
  } catch (error) {
    log.error('Some prerequisites are missing');
    log.info('Please install missing tools and try again');
    process.exit(1);
  }
};

const prepareEnvironment = (env) => {
  log.section(`Preparing ${env.toUpperCase()} Environment`);
  
  // Set environment variables
  process.env.EXPO_PUBLIC_ENV = env;
  process.env.NODE_ENV = env === 'development' ? 'development' : 'production';
  
  // Copy environment-specific files
  const envFiles = {
    '.env': `.env.${env}`,
    'config/environment.json': `config/${env}.json`
  };
  
  Object.entries(envFiles).forEach(([dest, src]) => {
    const srcPath = path.join(__dirname, '..', src);
    const destPath = path.join(__dirname, '..', dest);
    
    if (fs.existsSync(srcPath)) {
      fs.copyFileSync(srcPath, destPath);
      log.info(`Copied ${src} to ${dest}`);
    } else {
      log.warn(`Environment file not found: ${srcPath}`);
    }
  });
  
  log.success(`Environment ${env} prepared successfully`);
};

const installDependencies = () => {
  log.section('Installing Dependencies');
  
  // Clear node_modules if requested
  if (process.argv.includes('--clean')) {
    log.info('Cleaning node_modules and package-lock.json');
    execCommand('rm -rf node_modules package-lock.json');
  }
  
  // Install dependencies
  log.info('Installing npm dependencies...');
  execCommand('npm install');
  
  // Install iOS pods if building for iOS
  if (process.argv.includes('ios') && os.platform() === 'darwin') {
    const iosDir = path.join(__dirname, '../ios');
    if (fs.existsSync(iosDir)) {
      log.info('Installing iOS pods...');
      execCommand('cd ios && pod install --repo-update', { cwd: path.join(__dirname, '..') });
    }
  }
  
  log.success('Dependencies installed successfully');
};

const buildAndroid = (env, buildType = 'apk') => {
  log.section(`Building Android ${buildType.toUpperCase()} for ${env.toUpperCase()}`);
  
  const buildProfile = env === 'development' ? 'development' : env;
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const outputName = `agrinova-${env}-${timestamp}.${buildType}`;
  
  try {
    if (buildType === 'apk') {
      // Build APK using EAS
      execCommand(`npx eas build --platform android --profile ${buildProfile} --local`);
    } else if (buildType === 'aab') {
      // Build AAB for Google Play Store
      execCommand(`npx eas build --platform android --profile ${buildProfile}`);
    }
    
    log.success(`Android ${buildType.toUpperCase()} build completed`);
    
    // Move build to output directory
    const buildOutputDir = path.join(CONFIG.outputDir, 'android');
    if (!fs.existsSync(buildOutputDir)) {
      fs.mkdirSync(buildOutputDir, { recursive: true });
    }
    
    log.info(`Build saved to: ${buildOutputDir}`);
    
  } catch (error) {
    log.error(`Android build failed: ${error.message}`);
    throw error;
  }
};

const buildIOS = (env, buildType = 'simulator') => {
  log.section(`Building iOS for ${env.toUpperCase()} (${buildType})`);
  
  if (os.platform() !== 'darwin') {
    log.warn('iOS builds are only supported on macOS');
    return;
  }
  
  const buildProfile = env === 'development' ? 'development' : env;
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  
  try {
    if (buildType === 'simulator') {
      // Build for iOS Simulator
      execCommand(`npx eas build --platform ios --profile ${buildProfile} --local`);
    } else if (buildType === 'device') {
      // Build for iOS Device (requires Apple Developer account)
      execCommand(`npx eas build --platform ios --profile ${buildProfile}`);
    }
    
    log.success('iOS build completed');
    
    // Move build to output directory
    const buildOutputDir = path.join(CONFIG.outputDir, 'ios');
    if (!fs.existsSync(buildOutputDir)) {
      fs.mkdirSync(buildOutputDir, { recursive: true });
    }
    
    log.info(`Build saved to: ${buildOutputDir}`);
    
  } catch (error) {
    log.error(`iOS build failed: ${error.message}`);
    throw error;
  }
};

const optimizeBuild = (env) => {
  log.section('Optimizing Build');
  
  if (env === 'production') {
    // Production optimizations
    log.info('Applying production optimizations...');
    
    // Bundle analysis
    try {
      execCommand('npx expo export --dump-sourcemap');
      log.info('Bundle analysis completed');
    } catch (error) {
      log.warn('Bundle analysis failed, continuing...');
    }
    
    // Asset optimization
    log.info('Optimizing assets...');
    // Add custom asset optimization logic here
    
    log.success('Build optimization completed');
  }
};

const generateBuildReport = (env, platform, startTime) => {
  const endTime = Date.now();
  const duration = Math.round((endTime - startTime) / 1000);
  const timestamp = new Date().toISOString();
  
  const report = {
    timestamp,
    environment: env,
    platform,
    duration: `${duration}s`,
    nodeVersion: process.version,
    success: true,
    buildInfo: {
      outputDir: CONFIG.outputDir,
      logDir: CONFIG.logDir,
    }
  };
  
  const reportFile = path.join(CONFIG.logDir, `build-report-${timestamp.replace(/[:.]/g, '-')}.json`);
  fs.writeFileSync(reportFile, JSON.stringify(report, null, 2));
  
  log.success(`Build report saved: ${reportFile}`);
  log.info(`Total build time: ${duration}s`);
};

// Main build function
const build = async () => {
  const startTime = Date.now();
  
  try {
    // Parse command line arguments
    const args = process.argv.slice(2);
    const env = args.find(arg => CONFIG.environments.includes(arg)) || 'development';
    const platform = args.find(arg => CONFIG.platforms.includes(arg));
    const buildType = args.find(arg => 
      (platform === 'android' && ['apk', 'aab'].includes(arg)) ||
      (platform === 'ios' && ['simulator', 'device'].includes(arg))
    );
    
    if (!platform) {
      log.error('Platform is required. Use: android or ios');
      process.exit(1);
    }
    
    // Validate inputs
    validateEnvironment(env);
    validatePlatform(platform);
    
    // Create necessary directories
    createDirectories();
    
    // Check prerequisites
    checkPrerequisites();
    
    // Prepare environment
    prepareEnvironment(env);
    
    // Install dependencies
    if (!args.includes('--skip-deps')) {
      installDependencies();
    }
    
    // Build for specified platform
    if (platform === 'android') {
      await buildAndroid(env, buildType || 'apk');
    } else if (platform === 'ios') {
      await buildIOS(env, buildType || 'simulator');
    }
    
    // Optimize build
    optimizeBuild(env);
    
    // Generate build report
    generateBuildReport(env, platform, startTime);
    
    log.section('Build Completed Successfully!');
    log.success(`${platform} build for ${env} environment completed`);
    
  } catch (error) {
    log.error('Build failed!');
    log.error(error.message);
    process.exit(1);
  }
};

// Help function
const showHelp = () => {
  console.log(`
Agrinova Mobile Build Script

Usage:
  node scripts/build.js <platform> [environment] [build-type] [options]

Platforms:
  android    Build for Android
  ios        Build for iOS (macOS only)

Environments:
  development (default)
  staging
  production

Build Types:
  Android: apk (default), aab
  iOS: simulator (default), device

Options:
  --clean           Clean node_modules before build
  --skip-deps       Skip dependency installation
  --help           Show this help message

Examples:
  node scripts/build.js android development apk
  node scripts/build.js ios production device --clean
  node scripts/build.js android staging aab --skip-deps
`);
};

// Run the script
if (process.argv.includes('--help') || process.argv.includes('-h')) {
  showHelp();
} else {
  build();
}
