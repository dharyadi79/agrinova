import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as fs from 'fs';
import * as path from 'path';

@Injectable()
export class EnvironmentLoggerService {
  private readonly logger = new Logger(EnvironmentLoggerService.name);

  constructor(private configService: ConfigService) {}

  /**
   * Log detailed environment configuration information
   */
  logEnvironmentInfo(): void {
    const nodeEnv = this.configService.get('NODE_ENV', 'development');
    const cwd = process.cwd();

    this.logger.log('='.repeat(60));
    this.logger.log('🌍 ENVIRONMENT CONFIGURATION DETAILS');
    this.logger.log('='.repeat(60));
    
    // Basic environment info
    this.logger.log(`📂 Working Directory: ${cwd}`);
    this.logger.log(`🌍 NODE_ENV: ${nodeEnv}`);
    this.logger.log(`🚀 Process ID: ${process.pid}`);
    this.logger.log(`⏰ Started at: ${new Date().toISOString()}`);

    // Log which environment files exist and their content (masked for sensitive data)
    this.logEnvironmentFiles();

    // Log key configuration values
    this.logKeyConfigurationValues();

    // Log environment variable sources
    this.logEnvironmentVariableSources();

    this.logger.log('='.repeat(60));
  }

  /**
   * Log information about environment files
   */
  private logEnvironmentFiles(): void {
    const nodeEnv = process.env.NODE_ENV || 'development';
    const cwd = process.cwd();
    
    const envFiles = [
      `.env.${nodeEnv}.local`,
      `.env.local`, 
      `.env.${nodeEnv}`,
      '.env'
    ];

    this.logger.log('\n📝 Environment Files Status:');
    
    envFiles.forEach((envFile) => {
      const envPath = path.resolve(cwd, envFile);
      const exists = fs.existsSync(envPath);
      
      if (exists) {
        const stats = fs.statSync(envPath);
        const sizeKB = (stats.size / 1024).toFixed(2);
        const modified = stats.mtime.toISOString();
        
        this.logger.log(`   ✅ ${envFile}`);
        this.logger.log(`      📍 Path: ${envPath}`);
        this.logger.log(`      📏 Size: ${sizeKB} KB`);
        this.logger.log(`      🕒 Modified: ${modified}`);
        
        // Log number of variables in file (without exposing content)
        this.logEnvironmentFileVariableCount(envPath);
      } else {
        this.logger.log(`   ❌ ${envFile} (not found)`);
      }
    });
  }

  /**
   * Count and log number of variables in an environment file
   */
  private logEnvironmentFileVariableCount(filePath: string): void {
    try {
      const content = fs.readFileSync(filePath, 'utf-8');
      const lines = content.split('\n');
      const variableLines = lines.filter(line => 
        line.trim() && 
        !line.trim().startsWith('#') && 
        line.includes('=')
      );
      
      this.logger.log(`      🔧 Variables: ${variableLines.length}`);
      
      // Log variable names (without values) for debugging
      const variableNames = variableLines.map(line => {
        const [name] = line.split('=');
        return name.trim();
      }).filter(name => name);

      if (variableNames.length > 0) {
        this.logger.log(`      📋 Variable Names: ${variableNames.slice(0, 10).join(', ')}${variableNames.length > 10 ? '...' : ''}`);
      }
    } catch (error) {
      this.logger.warn(`      ⚠️  Could not read file: ${error.message}`);
    }
  }

  /**
   * Log key configuration values (with sensitive data masked)
   */
  private logKeyConfigurationValues(): void {
    this.logger.log('\n⚙️  Key Configuration Values:');
    
    const configKeys = [
      { key: 'PORT', sensitive: false },
      { key: 'API_PREFIX', sensitive: false },
      { key: 'APP_URL', sensitive: false },
      { key: 'DATABASE_URL', sensitive: true },
      { key: 'JWT_SECRET', sensitive: true },
      { key: 'CORS_ORIGIN', sensitive: false },
      { key: 'FIREBASE_PROJECT_ID', sensitive: false },
      { key: 'LOG_LEVEL', sensitive: false },
      { key: 'SWAGGER_ENABLED', sensitive: false }
    ];

    configKeys.forEach(({ key, sensitive }) => {
      const value = this.configService.get(key);
      if (value !== undefined) {
        const displayValue = sensitive ? this.maskSensitiveValue(value) : value;
        this.logger.log(`   ${key}: ${displayValue}`);
      } else {
        this.logger.log(`   ${key}: <not set>`);
      }
    });
  }

  /**
   * Log sources of environment variables
   */
  private logEnvironmentVariableSources(): void {
    this.logger.log('\n🔍 Environment Variable Sources:');
    
    // Check if variables come from system env vs file
    const systemEnvVars = Object.keys(process.env).filter(key => 
      !key.startsWith('npm_') && 
      !key.startsWith('NODE_') && 
      key !== 'PATH'
    );

    this.logger.log(`   💻 System Environment Variables: ${systemEnvVars.length}`);
    
    // Log some example system vars (non-sensitive)
    const exampleSystemVars = systemEnvVars
      .filter(key => ['PORT', 'NODE_ENV', 'API_PREFIX'].includes(key))
      .slice(0, 5);
    
    if (exampleSystemVars.length > 0) {
      this.logger.log(`   📋 Example System Vars: ${exampleSystemVars.join(', ')}`);
    }
  }

  /**
   * Mask sensitive values for logging
   */
  private maskSensitiveValue(value: string): string {
    if (!value) return '<empty>';
    if (value.length <= 8) return '*'.repeat(value.length);
    
    // Show first 4 and last 4 characters, mask the middle
    return `${value.substring(0, 4)}${'*'.repeat(Math.min(value.length - 8, 20))}${value.substring(value.length - 4)}`;
  }

  /**
   * Log configuration validation results
   */
  logConfigurationValidation(): void {
    this.logger.log('\n✅ Configuration Validation:');
    
    const requiredConfigs = [
      { key: 'DATABASE_URL', name: 'Database Connection' },
      { key: 'JWT_SECRET', name: 'JWT Secret' },
      { key: 'PORT', name: 'Server Port' }
    ];

    let validationPassed = true;

    requiredConfigs.forEach(({ key, name }) => {
      const value = this.configService.get(key);
      const isValid = value !== undefined && value !== null && value !== '';
      
      if (isValid) {
        this.logger.log(`   ✅ ${name}: OK`);
      } else {
        this.logger.error(`   ❌ ${name}: MISSING (${key})`);
        validationPassed = false;
      }
    });

    if (validationPassed) {
      this.logger.log('\n🎉 All required configuration values are present!');
    } else {
      this.logger.error('\n💥 Some required configuration values are missing!');
    }
  }

  /**
   * Create a configuration summary for debugging
   */
  createConfigSummary(): {
    environment: string;
    workingDirectory: string;
    loadedFiles: string[];
    configuredValues: Record<string, boolean>;
    timestamp: string;
  } {
    const nodeEnv = this.configService.get('NODE_ENV', 'development');
    const cwd = process.cwd();
    
    // Check which env files exist
    const envFiles = [`.env.${nodeEnv}.local`, `.env.local`, `.env.${nodeEnv}`, '.env'];
    const loadedFiles = envFiles.filter(file => 
      fs.existsSync(path.resolve(cwd, file))
    );

    // Check which values are configured
    const checkKeys = [
      'DATABASE_URL', 'JWT_SECRET', 'PORT', 'API_PREFIX', 
      'CORS_ORIGIN', 'FIREBASE_PROJECT_ID', 'LOG_LEVEL'
    ];
    
    const configuredValues = checkKeys.reduce((acc, key) => {
      acc[key] = this.configService.get(key) !== undefined;
      return acc;
    }, {} as Record<string, boolean>);

    return {
      environment: nodeEnv,
      workingDirectory: cwd,
      loadedFiles,
      configuredValues,
      timestamp: new Date().toISOString()
    };
  }
}