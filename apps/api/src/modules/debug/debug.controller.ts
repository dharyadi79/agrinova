import { Controller, Get, UseGuards } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { EnvironmentLoggerService } from '../../config/environment-logger.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { UserRole } from '../../types/user-roles.enum';

@ApiTags('Debug')
@Controller('debug')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
export class DebugController {
  constructor(
    private readonly configService: ConfigService,
    private readonly envLogger: EnvironmentLoggerService,
  ) {}

  @Get('env-info')
  @Roles(UserRole.SUPER_ADMIN) // Only super admin can access debug info
  @ApiOperation({ summary: 'Get environment configuration information (Super Admin only)' })
  @ApiResponse({ 
    status: 200, 
    description: 'Environment configuration details',
    schema: {
      type: 'object',
      properties: {
        environment: { type: 'string' },
        workingDirectory: { type: 'string' },
        loadedFiles: { type: 'array', items: { type: 'string' } },
        configuredValues: { type: 'object' },
        timestamp: { type: 'string' },
        nodeVersion: { type: 'string' },
        processId: { type: 'number' },
        uptime: { type: 'number' }
      }
    }
  })
  async getEnvironmentInfo() {
    const summary = this.envLogger.createConfigSummary();
    
    return {
      ...summary,
      nodeVersion: process.version,
      processId: process.pid,
      uptime: process.uptime(),
      memoryUsage: process.memoryUsage(),
      platform: process.platform,
      architecture: process.arch
    };
  }

  @Get('config-values')
  @Roles(UserRole.SUPER_ADMIN)
  @ApiOperation({ summary: 'Get masked configuration values (Super Admin only)' })
  @ApiResponse({ status: 200, description: 'Masked configuration values' })
  async getConfigValues() {
    const configKeys = [
      'NODE_ENV',
      'PORT', 
      'API_PREFIX',
      'APP_URL',
      'DATABASE_URL',
      'JWT_SECRET',
      'CORS_ORIGIN',
      'FIREBASE_PROJECT_ID',
      'LOG_LEVEL',
      'SWAGGER_ENABLED'
    ];

    const config = {};
    configKeys.forEach(key => {
      const value = this.configService.get(key);
      if (value !== undefined) {
        // Mask sensitive values
        const sensitiveKeys = ['DATABASE_URL', 'JWT_SECRET', 'JWT_REFRESH_SECRET', 'FIREBASE_PRIVATE_KEY'];
        if (sensitiveKeys.includes(key)) {
          config[key] = this.maskSensitiveValue(value);
        } else {
          config[key] = value;
        }
      } else {
        config[key] = null;
      }
    });

    return {
      configuration: config,
      timestamp: new Date().toISOString()
    };
  }

  @Get('env-files')
  @Roles(UserRole.SUPER_ADMIN)
  @ApiOperation({ summary: 'Get information about environment files (Super Admin only)' })
  @ApiResponse({ status: 200, description: 'Environment files status' })
  async getEnvironmentFiles() {
    const nodeEnv = this.configService.get('NODE_ENV', 'development');
    const cwd = process.cwd();
    
    const envFiles = [
      `.env.${nodeEnv}.local`,
      `.env.local`,
      `.env.${nodeEnv}`, 
      '.env'
    ];

    const fs = require('fs');
    const path = require('path');
    
    const fileStatus = envFiles.map(file => {
      const filePath = path.resolve(cwd, file);
      const exists = fs.existsSync(filePath);
      
      let info: any = {
        filename: file,
        absolutePath: filePath,
        exists
      };

      if (exists) {
        try {
          const stats = fs.statSync(filePath);
          info.size = stats.size;
          info.modified = stats.mtime;
          info.sizeKB = (stats.size / 1024).toFixed(2);
          
          // Count variables without exposing content
          const content = fs.readFileSync(filePath, 'utf-8');
          const lines = content.split('\n');
          const variableLines = lines.filter(line => 
            line.trim() && 
            !line.trim().startsWith('#') && 
            line.includes('=')
          );
          info.variableCount = variableLines.length;
        } catch (error) {
          info.error = error.message;
        }
      }

      return info;
    });

    return {
      workingDirectory: cwd,
      nodeEnv,
      files: fileStatus,
      timestamp: new Date().toISOString()
    };
  }

  private maskSensitiveValue(value: string): string {
    if (!value) return '<empty>';
    if (value.length <= 8) return '*'.repeat(value.length);
    
    return `${value.substring(0, 4)}${'*'.repeat(Math.min(value.length - 8, 20))}${value.substring(value.length - 4)}`;
  }
}