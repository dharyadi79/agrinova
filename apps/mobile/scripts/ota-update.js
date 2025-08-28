#!/usr/bin/env node
/**
 * Agrinova Mobile OTA (Over-The-Air) Update Script
 * Manages EAS Updates for seamless app updates without app store deployment
 * Supports staged rollouts, rollbacks, and update monitoring
 */

const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const readline = require('readline');

// Configuration
const CONFIG = {
  environments: ['development', 'staging', 'production'],
  channels: {
    development: 'dev',
    staging: 'staging',
    production: 'production'
  },
  rolloutPercentages: [10, 25, 50, 75, 100],
  logDir: path.join(__dirname, '../logs'),
  updateDir: path.join(__dirname, '../updates'),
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

const createDirectories = () => {
  [CONFIG.logDir, CONFIG.updateDir].forEach(dir => {
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  });
};

// EAS Update functions
const checkEASCLI = () => {
  log.section('Checking EAS CLI');
  
  try {
    const version = execCommand('npx eas --version', { silent: true });
    log.success(`EAS CLI version: ${version.trim()}`);
    return true;
  } catch (error) {
    log.error('EAS CLI not found');
    log.info('Install EAS CLI: npm install -g @expo/eas-cli');
    return false;
  }
};

const checkEASLogin = () => {
  try {
    const whoami = execCommand('npx eas whoami', { silent: true });
    log.success(`Logged in as: ${whoami.trim()}`);
    return true;
  } catch (error) {
    log.warn('Not logged in to EAS');
    return false;
  }
};

const loginToEAS = async () => {
  log.section('EAS Authentication');
  
  try {
    execCommand('npx eas login');
    log.success('Successfully logged in to EAS');
    return true;
  } catch (error) {
    log.error('Failed to login to EAS');
    return false;
  }
};

const validateEnvironment = (env) => {
  if (!CONFIG.environments.includes(env)) {
    log.error(`Invalid environment: ${env}`);
    log.info(`Available environments: ${CONFIG.environments.join(', ')}`);
    return false;
  }
  return true;
};

const getUpdateMessage = async (env) => {
  console.log('\nUpdate message examples:');
  console.log('- "Fix offline sync issue in harvest data"');
  console.log('- "Add new gate check validation rules"');
  console.log('- "Improve biometric authentication reliability"');
  console.log('- "Performance improvements for SQLite queries"');
  
  const message = await promptUser('Enter update message: ');
  if (!message) {
    log.error('Update message is required');
    return null;
  }
  return message;
};

const publishUpdate = async (env, message, rolloutPercentage = 100) => {
  log.section(`Publishing OTA Update - ${env.toUpperCase()}`);
  
  const channel = CONFIG.channels[env];
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  
  try {
    log.step(1, 3, 'Preparing update...');
    
    // Set environment variables
    process.env.EXPO_PUBLIC_ENV = env;
    
    log.step(2, 3, 'Publishing update to EAS...');
    
    let command = `npx eas update --branch ${channel} --message "${message}"`;
    
    // Add rollout percentage for production
    if (env === 'production' && rolloutPercentage < 100) {
      command += ` --rollout ${rolloutPercentage}%`;
    }
    
    const result = execCommand(command, { silent: true });
    
    log.step(3, 3, 'Extracting update information...');
    
    // Parse update ID from result
    const updateIdMatch = result.match(/Update ID: ([a-f0-9-]+)/);
    const updateId = updateIdMatch ? updateIdMatch[1] : 'unknown';
    
    // Create update record
    const updateRecord = {
      id: updateId,
      timestamp,
      environment: env,
      channel,
      message,
      rolloutPercentage,
      status: 'published',
      publishedBy: await getCurrentUser(),
    };
    
    // Save update record
    const recordFile = path.join(CONFIG.updateDir, `update-${timestamp}.json`);
    fs.writeFileSync(recordFile, JSON.stringify(updateRecord, null, 2));
    
    log.success('OTA update published successfully!');
    console.log(`Update ID: ${updateId}`);
    console.log(`Channel: ${channel}`);
    console.log(`Environment: ${env}`);
    console.log(`Rollout: ${rolloutPercentage}%`);
    console.log(`Record: ${recordFile}`);
    
    return updateRecord;
    
  } catch (error) {
    log.error(`Failed to publish update: ${error.message}`);
    throw error;
  }
};

const listUpdates = async (env) => {
  log.section(`Listing Updates - ${env.toUpperCase()}`);
  
  const channel = CONFIG.channels[env];
  
  try {
    const result = execCommand(`npx eas update:list --branch ${channel} --json`, { silent: true });
    const updates = JSON.parse(result);
    
    if (updates.length === 0) {
      log.info(`No updates found for ${env} environment`);
      return [];
    }
    
    console.log(`\nFound ${updates.length} updates for ${env}:`);
    console.log('\n' + '='.repeat(80));
    
    updates.forEach((update, index) => {
      console.log(`${index + 1}. Update ID: ${update.id}`);
      console.log(`   Message: ${update.message}`);
      console.log(`   Created: ${new Date(update.createdAt).toLocaleString()}`);
      console.log(`   Runtime Version: ${update.runtimeVersion}`);
      console.log(`   Platform: ${update.platform}`);
      if (update.rolloutPercentage) {
        console.log(`   Rollout: ${update.rolloutPercentage}%`);
      }
      console.log('   ' + '-'.repeat(75));
    });
    
    return updates;
    
  } catch (error) {
    log.error(`Failed to list updates: ${error.message}`);
    return [];
  }
};

const rollbackUpdate = async (env) => {
  log.section(`Rolling Back Update - ${env.toUpperCase()}`);
  
  try {
    // Get list of updates
    const updates = await listUpdates(env);
    
    if (updates.length < 2) {
      log.error('Need at least 2 updates to perform rollback');
      return false;
    }
    
    // Show current update (first in list)
    const currentUpdate = updates[0];
    console.log(`\nCurrent update:`);
    console.log(`  ID: ${currentUpdate.id}`);
    console.log(`  Message: ${currentUpdate.message}`);
    console.log(`  Created: ${new Date(currentUpdate.createdAt).toLocaleString()}`);
    
    // Show previous updates for rollback selection
    console.log('\nAvailable updates for rollback:');
    updates.slice(1, 6).forEach((update, index) => {
      console.log(`  ${index + 1}. ${update.message} (${new Date(update.createdAt).toLocaleString()})`);
    });
    
    const choice = await promptUser('\nSelect update to rollback to (1-5, or 0 to cancel): ');
    const updateIndex = parseInt(choice);
    
    if (updateIndex === 0) {
      log.info('Rollback cancelled');
      return false;
    }
    
    if (updateIndex < 1 || updateIndex > Math.min(5, updates.length - 1)) {
      log.error('Invalid selection');
      return false;
    }
    
    const targetUpdate = updates[updateIndex];
    const channel = CONFIG.channels[env];
    
    // Confirm rollback
    const confirm = await promptUser(`\nConfirm rollback to "${targetUpdate.message}"? (y/N): `);
    if (confirm.toLowerCase() !== 'y') {
      log.info('Rollback cancelled');
      return false;
    }
    
    // Perform rollback
    log.info('Performing rollback...');
    execCommand(`npx eas update --branch ${channel} --republish --group ${targetUpdate.group}`);
    
    log.success('Rollback completed successfully!');
    console.log(`Rolled back to: ${targetUpdate.message}`);
    console.log(`Update ID: ${targetUpdate.id}`);
    
    return true;
    
  } catch (error) {
    log.error(`Rollback failed: ${error.message}`);
    return false;
  }
};

const rolloutUpdate = async (env, updateId) => {
  log.section('Managing Update Rollout');
  
  if (env !== 'production') {
    log.warn('Staged rollouts are typically used only for production environment');
  }
  
  console.log('\nStaged rollout allows you to gradually release updates:');
  console.log('1. Start with 10% of users');
  console.log('2. Monitor for issues');
  console.log('3. Gradually increase to 25%, 50%, 75%, then 100%');
  
  console.log('\nCurrent rollout percentages:');
  CONFIG.rolloutPercentages.forEach((percentage, index) => {
    console.log(`  ${index + 1}. ${percentage}%`);
  });
  
  const choice = await promptUser('Select rollout percentage (1-5): ');
  const percentageIndex = parseInt(choice) - 1;
  
  if (percentageIndex < 0 || percentageIndex >= CONFIG.rolloutPercentages.length) {
    log.error('Invalid selection');
    return false;
  }
  
  const percentage = CONFIG.rolloutPercentages[percentageIndex];
  
  try {
    log.info(`Setting rollout to ${percentage}% for update ${updateId}...`);
    execCommand(`npx eas update:configure --id ${updateId} --rollout ${percentage}%`);
    
    log.success(`Update rollout set to ${percentage}%`);
    log.info('Monitor your app analytics for any issues before increasing rollout');
    
    return true;
    
  } catch (error) {
    log.error(`Failed to configure rollout: ${error.message}`);
    return false;
  }
};

const monitorUpdate = async (env) => {
  log.section(`Monitoring Updates - ${env.toUpperCase()}`);
  
  try {
    const channel = CONFIG.channels[env];
    
    // Get update statistics
    log.info('Fetching update statistics...');
    const result = execCommand(`npx eas update:view --branch ${channel} --json`, { silent: true });
    const updateInfo = JSON.parse(result);
    
    if (!updateInfo) {
      log.info('No active updates found');
      return;
    }
    
    console.log('\nUpdate Statistics:');
    console.log('='.repeat(50));
    console.log(`Update ID: ${updateInfo.id}`);
    console.log(`Message: ${updateInfo.message}`);
    console.log(`Created: ${new Date(updateInfo.createdAt).toLocaleString()}`);
    console.log(`Runtime Version: ${updateInfo.runtimeVersion}`);
    
    if (updateInfo.rolloutPercentage) {
      console.log(`Rollout Percentage: ${updateInfo.rolloutPercentage}%`);
    }
    
    if (updateInfo.downloadCount) {
      console.log(`Downloads: ${updateInfo.downloadCount}`);
    }
    
    // Show recent activity
    console.log('\nUpdate Guidelines:');
    console.log('- Monitor crash reports and error logs');
    console.log('- Check user feedback and app store reviews');
    console.log('- Watch for performance metrics changes');
    console.log('- Be prepared to rollback if issues are detected');
    
  } catch (error) {
    log.warn('Could not fetch detailed update statistics');
    log.info('Check your Expo dashboard for detailed analytics');
  }
};

const getCurrentUser = async () => {
  try {
    const whoami = execCommand('npx eas whoami', { silent: true });
    return whoami.trim();
  } catch {
    return 'unknown';
  }
};

const validateUpdatePrerequisites = () => {
  log.section('Validating Prerequisites');
  
  // Check if eas.json exists
  const easJsonPath = path.join(__dirname, '../eas.json');
  if (!fs.existsSync(easJsonPath)) {
    log.error('eas.json not found');
    log.info('Initialize EAS: npx eas build:configure');
    return false;
  }
  
  // Check if app.json/app.config.js exists
  const appJsonPath = path.join(__dirname, '../app.json');
  const appConfigPath = path.join(__dirname, '../app.config.js');
  
  if (!fs.existsSync(appJsonPath) && !fs.existsSync(appConfigPath)) {
    log.error('app.json or app.config.js not found');
    return false;
  }
  
  log.success('Configuration files found');
  return true;
};

// Main menu function
const showMainMenu = async () => {
  console.log('\nAgrinova OTA Update Manager:');
  console.log('1. Publish new update');
  console.log('2. List updates');
  console.log('3. Rollback update');
  console.log('4. Configure rollout percentage');
  console.log('5. Monitor update statistics');
  console.log('6. Login to EAS');
  console.log('7. Exit');
  
  const choice = await promptUser('Select option (1-7): ');
  return choice;
};

// Main function
const main = async () => {
  log.section('Agrinova Mobile OTA Update Manager');
  
  // Create necessary directories
  createDirectories();
  
  // Validate prerequisites
  if (!validateUpdatePrerequisites()) {
    process.exit(1);
  }
  
  // Check EAS CLI
  if (!checkEASCLI()) {
    process.exit(1);
  }
  
  // Check login status
  if (!checkEASLogin()) {
    const login = await promptUser('Login to EAS? (y/N): ');
    if (login.toLowerCase() === 'y') {
      if (!await loginToEAS()) {
        process.exit(1);
      }
    } else {
      log.warn('Some features may not work without EAS authentication');
    }
  }
  
  // Main menu loop
  while (true) {
    try {
      const choice = await showMainMenu();
      
      switch (choice) {
        case '1': // Publish new update
          const env = await promptUser('Environment (development/staging/production): ');
          if (!validateEnvironment(env)) break;
          
          const message = await getUpdateMessage(env);
          if (!message) break;
          
          let rolloutPercentage = 100;
          if (env === 'production') {
            const useRollout = await promptUser('Use staged rollout? (y/N): ');
            if (useRollout.toLowerCase() === 'y') {
              console.log('\nRollout percentages: 10%, 25%, 50%, 75%, 100%');
              const rolloutChoice = await promptUser('Select percentage (10/25/50/75/100): ');
              rolloutPercentage = parseInt(rolloutChoice) || 100;
            }
          }
          
          await publishUpdate(env, message, rolloutPercentage);
          break;
          
        case '2': // List updates
          const listEnv = await promptUser('Environment (development/staging/production): ');
          if (!validateEnvironment(listEnv)) break;
          await listUpdates(listEnv);
          break;
          
        case '3': // Rollback update
          const rollbackEnv = await promptUser('Environment (development/staging/production): ');
          if (!validateEnvironment(rollbackEnv)) break;
          await rollbackUpdate(rollbackEnv);
          break;
          
        case '4': // Configure rollout
          const rolloutEnv = await promptUser('Environment (development/staging/production): ');
          if (!validateEnvironment(rolloutEnv)) break;
          const updateId = await promptUser('Update ID: ');
          if (updateId) {
            await rolloutUpdate(rolloutEnv, updateId);
          }
          break;
          
        case '5': // Monitor updates
          const monitorEnv = await promptUser('Environment (development/staging/production): ');
          if (!validateEnvironment(monitorEnv)) break;
          await monitorUpdate(monitorEnv);
          break;
          
        case '6': // Login
          await loginToEAS();
          break;
          
        case '7': // Exit
          log.info('Exiting OTA Update Manager');
          process.exit(0);
          
        default:
          log.warn('Invalid choice. Please select 1-7.');
      }
      
      await promptUser('\nPress Enter to continue...');
      
    } catch (error) {
      log.error(`Error: ${error.message}`);
      await promptUser('Press Enter to continue...');
    }
  }
};

// Help function
const showHelp = () => {
  console.log(`
Agrinova Mobile OTA Update Script

Usage:
  node scripts/ota-update.js [command] [options]

Commands:
  publish <env> <message>    Publish new update
  list <env>                 List updates for environment
  rollback <env>             Rollback to previous update
  monitor <env>              Monitor update statistics
  login                      Login to EAS

Environments:
  development
  staging
  production

Examples:
  node scripts/ota-update.js publish production "Fix critical sync bug"
  node scripts/ota-update.js list staging
  node scripts/ota-update.js rollback production

Interactive Mode:
  node scripts/ota-update.js
`);
};

// Command line interface
if (require.main === module) {
  const args = process.argv.slice(2);
  
  if (args.includes('--help') || args.includes('-h')) {
    showHelp();
  } else if (args.length === 0) {
    // Interactive mode
    main();
  } else {
    // Command mode
    const [command, env, ...messageWords] = args;
    const message = messageWords.join(' ');
    
    switch (command) {
      case 'publish':
        if (!env || !message) {
          log.error('Usage: publish <env> <message>');
          process.exit(1);
        }
        publishUpdate(env, message).catch(() => process.exit(1));
        break;
        
      case 'list':
        if (!env) {
          log.error('Usage: list <env>');
          process.exit(1);
        }
        listUpdates(env).catch(() => process.exit(1));
        break;
        
      case 'rollback':
        if (!env) {
          log.error('Usage: rollback <env>');
          process.exit(1);
        }
        rollbackUpdate(env).catch(() => process.exit(1));
        break;
        
      case 'monitor':
        if (!env) {
          log.error('Usage: monitor <env>');
          process.exit(1);
        }
        monitorUpdate(env).catch(() => process.exit(1));
        break;
        
      default:
        log.error('Unknown command. Use --help for usage information.');
        process.exit(1);
    }
  }
}

module.exports = {
  publishUpdate,
  listUpdates,
  rollbackUpdate,
  rolloutUpdate,
  monitorUpdate,
};
