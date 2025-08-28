#!/usr/bin/env node

import * as fs from 'fs';
import * as path from 'path';
import { config } from 'dotenv';

/**
 * CLI tool for debugging environment configuration
 * Usage: npx ts-node src/cli/env-debug.cli.ts
 */

function debugEnvironmentFiles() {
  console.log('🔍 Environment File Debug Tool');
  console.log('=' .repeat(50));
  
  const cwd = process.cwd();
  const nodeEnv = process.env.NODE_ENV || 'development';
  
  console.log(`📂 Working Directory: ${cwd}`);
  console.log(`🌍 NODE_ENV: ${nodeEnv}`);
  console.log(`🚀 Process ID: ${process.pid}`);
  console.log(`⚗️  Node Version: ${process.version}`);
  
  // Check all possible environment files
  const envFiles = [
    `.env.${nodeEnv}.local`,
    `.env.local`,
    `.env.${nodeEnv}`,
    '.env',
    '.env.production',
    '.env.development',
    '.env.test'
  ];

  console.log('\n📝 Environment Files Check:');
  
  const existingFiles: string[] = [];
  
  envFiles.forEach(envFile => {
    const envPath = path.resolve(cwd, envFile);
    const exists = fs.existsSync(envPath);
    
    if (exists) {
      existingFiles.push(envFile);
      const stats = fs.statSync(envPath);
      const sizeKB = (stats.size / 1024).toFixed(2);
      
      console.log(`   ✅ ${envFile}`);
      console.log(`      📍 Path: ${envPath}`);
      console.log(`      📏 Size: ${sizeKB} KB`);
      console.log(`      🕒 Modified: ${stats.mtime.toISOString()}`);
      
      // Analyze file content
      try {
        const content = fs.readFileSync(envPath, 'utf-8');
        const lines = content.split('\n');
        const variableLines = lines.filter(line => 
          line.trim() && 
          !line.trim().startsWith('#') && 
          line.includes('=')
        );
        
        console.log(`      🔧 Variables: ${variableLines.length}`);
        
        if (variableLines.length > 0) {
          console.log(`      📋 Variable Names:`);
          variableLines.forEach(line => {
            const [name] = line.split('=');
            const cleanName = name.trim();
            const value = line.split('=').slice(1).join('=');
            const maskedValue = maskValue(cleanName, value);
            console.log(`         ${cleanName}=${maskedValue}`);
          });
        }
      } catch (error) {
        console.log(`      ⚠️  Could not read file: ${error.message}`);
      }
      
      console.log(''); // Empty line for readability
    } else {
      console.log(`   ❌ ${envFile} (not found)`);
    }
  });

  // Show loading order
  if (existingFiles.length > 0) {
    console.log('\n🎯 Files that would be loaded by dotenv (in priority order):');
    existingFiles.forEach((file, index) => {
      console.log(`   ${index + 1}. ${file}`);
    });
  }

  // Test actual dotenv loading
  console.log('\n🔬 Testing dotenv Loading:');
  
  // Save current environment
  const originalEnv = { ...process.env };
  
  // Try loading each existing file
  existingFiles.forEach(envFile => {
    try {
      const result = config({ path: envFile });
      if (result.error) {
        console.log(`   ❌ Error loading ${envFile}: ${result.error.message}`);
      } else {
        const loadedKeys = Object.keys(result.parsed || {});
        console.log(`   ✅ ${envFile}: Loaded ${loadedKeys.length} variables`);
        if (loadedKeys.length > 0) {
          console.log(`      Keys: ${loadedKeys.slice(0, 10).join(', ')}${loadedKeys.length > 10 ? '...' : ''}`);
        }
      }
    } catch (error) {
      console.log(`   ❌ Exception loading ${envFile}: ${error.message}`);
    }
  });

  // Restore original environment
  process.env = originalEnv;

  // Show final environment state
  console.log('\n🌐 Current Environment Variables:');
  const envKeys = Object.keys(process.env).filter(key => 
    !key.startsWith('npm_') && 
    !key.startsWith('NODE_') && 
    key !== 'PATH' &&
    key !== 'PWD'
  );
  
  console.log(`   📊 Total: ${envKeys.length} variables`);
  
  // Show some important ones
  const importantKeys = [
    'NODE_ENV', 'PORT', 'DATABASE_URL', 'JWT_SECRET', 
    'API_PREFIX', 'CORS_ORIGIN', 'FIREBASE_PROJECT_ID'
  ];
  
  console.log('   🔑 Important Variables:');
  importantKeys.forEach(key => {
    const value = process.env[key];
    if (value !== undefined) {
      const maskedValue = maskValue(key, value);
      console.log(`      ${key}=${maskedValue}`);
    } else {
      console.log(`      ${key}=<not set>`);
    }
  });

  console.log('\n✅ Environment debug complete!');
}

function maskValue(key: string, value: string): string {
  if (!value) return '<empty>';
  
  const sensitiveKeys = [
    'SECRET', 'PASSWORD', 'KEY', 'TOKEN', 'DATABASE_URL', 
    'FIREBASE_PRIVATE_KEY', 'JWT_SECRET', 'JWT_REFRESH_SECRET'
  ];
  
  const isSensitive = sensitiveKeys.some(sensitiveKey => 
    key.toUpperCase().includes(sensitiveKey)
  );
  
  if (!isSensitive) {
    return value;
  }
  
  if (value.length <= 8) {
    return '*'.repeat(value.length);
  }
  
  return `${value.substring(0, 4)}${'*'.repeat(Math.min(value.length - 8, 20))}${value.substring(value.length - 4)}`;
}

// Run the debug tool
if (require.main === module) {
  debugEnvironmentFiles();
}

export { debugEnvironmentFiles };