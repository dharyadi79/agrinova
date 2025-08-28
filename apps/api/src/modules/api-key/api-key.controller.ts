import { Controller, Get, Post, Put, Delete, Body, Param, HttpStatus, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { ApiKeyService, CreateApiKeyDto, ApiKeyResponse } from './api-key.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { GetUser } from '../auth/decorators/get-user.decorator';

interface CreateApiKeyRequestDto {
  name: string;
  application: 'TIMBANGAN' | 'GRADING' | 'FINANCE' | 'HRIS';
  description?: string;
  expiresAt?: string;
}

@ApiTags('API Key Management')
@Controller('api-keys')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('super_admin')
@ApiBearerAuth()
export class ApiKeyController {
  constructor(private readonly apiKeyService: ApiKeyService) {}

  @Get()
  @ApiOperation({
    summary: 'Get all API keys',
    description: 'Retrieve all API keys for super admin management'
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'List of API keys retrieved successfully',
    schema: {
      type: 'object',
      properties: {
        success: { type: 'boolean', example: true },
        data: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              id: { type: 'string', example: 'uuid' },
              name: { type: 'string', example: 'PKS Timbangan System' },
              application: { type: 'string', example: 'TIMBANGAN' },
              keyPrefix: { type: 'string', example: 'agri****' },
              isActive: { type: 'boolean', example: true },
              lastUsedAt: { type: 'string', format: 'date-time', nullable: true },
              expiresAt: { type: 'string', format: 'date-time', nullable: true },
              createdAt: { type: 'string', format: 'date-time' },
              description: { type: 'string', nullable: true }
            }
          }
        }
      }
    }
  })
  async getAllApiKeys() {
    const apiKeys = await this.apiKeyService.getAllApiKeys();
    return {
      success: true,
      data: apiKeys
    };
  }

  @Get(':id')
  @ApiOperation({
    summary: 'Get API key by ID',
    description: 'Retrieve a specific API key by its ID'
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'API key retrieved successfully'
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'API key not found'
  })
  async getApiKeyById(@Param('id') id: string) {
    const apiKey = await this.apiKeyService.getApiKeyById(id);
    return {
      success: true,
      data: apiKey
    };
  }

  @Post()
  @ApiOperation({
    summary: 'Create new API key',
    description: 'Create a new API key for external system integration'
  })
  @ApiResponse({
    status: HttpStatus.CREATED,
    description: 'API key created successfully',
    schema: {
      type: 'object',
      properties: {
        success: { type: 'boolean', example: true },
        data: {
          type: 'object',
          properties: {
            id: { type: 'string', example: 'uuid' },
            name: { type: 'string', example: 'PKS Timbangan System' },
            application: { type: 'string', example: 'TIMBANGAN' },
            key: { type: 'string', example: 'agrinova_timbangan_1234567890_abcdef...' },
            keyPrefix: { type: 'string', example: 'agri****' },
            isActive: { type: 'boolean', example: true },
            createdAt: { type: 'string', format: 'date-time' }
          }
        },
        message: { type: 'string', example: 'API key created successfully' }
      }
    }
  })
  async createApiKey(
    @Body() createApiKeyDto: CreateApiKeyRequestDto,
    @GetUser() user: { id: string }
  ) {
    const expiresAt = createApiKeyDto.expiresAt 
      ? new Date(createApiKeyDto.expiresAt) 
      : undefined;

    const apiKeyData: CreateApiKeyDto = {
      ...createApiKeyDto,
      expiresAt,
      createdBy: user.id
    };

    const apiKey = await this.apiKeyService.createApiKey(apiKeyData);
    
    return {
      success: true,
      data: apiKey,
      message: 'API key created successfully'
    };
  }

  @Put(':id/toggle')
  @ApiOperation({
    summary: 'Toggle API key status',
    description: 'Activate or deactivate an API key'
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'API key status toggled successfully'
  })
  async toggleApiKeyStatus(
    @Param('id') id: string,
    @GetUser() user: { id: string }
  ) {
    const apiKey = await this.apiKeyService.toggleApiKeyStatus(id, user.id);
    return {
      success: true,
      data: apiKey,
      message: `API key ${apiKey.isActive ? 'activated' : 'deactivated'} successfully`
    };
  }

  @Put(':id/regenerate')
  @ApiOperation({
    summary: 'Regenerate API key',
    description: 'Generate a new key for an existing API key entry'
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'API key regenerated successfully'
  })
  async regenerateApiKey(
    @Param('id') id: string,
    @GetUser() user: { id: string }
  ) {
    const apiKey = await this.apiKeyService.regenerateApiKey(id, user.id);
    return {
      success: true,
      data: apiKey,
      message: 'API key regenerated successfully'
    };
  }

  @Delete(':id')
  @ApiOperation({
    summary: 'Delete API key',
    description: 'Permanently delete an API key'
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'API key deleted successfully'
  })
  async deleteApiKey(@Param('id') id: string) {
    await this.apiKeyService.deleteApiKey(id);
    return {
      success: true,
      message: 'API key deleted successfully'
    };
  }

  @Get('stats/overview')
  @ApiOperation({
    summary: 'Get API key statistics',
    description: 'Get overview statistics for API key usage'
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'API key statistics retrieved successfully'
  })
  async getApiKeyStats() {
    const allKeys = await this.apiKeyService.getAllApiKeys();
    
    const stats = {
      total: allKeys.length,
      active: allKeys.filter(key => key.isActive).length,
      inactive: allKeys.filter(key => !key.isActive).length,
      byApplication: {
        TIMBANGAN: allKeys.filter(key => key.application === 'TIMBANGAN').length,
        GRADING: allKeys.filter(key => key.application === 'GRADING').length,
        FINANCE: allKeys.filter(key => key.application === 'FINANCE').length,
        HRIS: allKeys.filter(key => key.application === 'HRIS').length,
      },
      recentlyUsed: allKeys.filter(key => 
        key.lastUsedAt && 
        new Date(key.lastUsedAt) > new Date(Date.now() - 7 * 24 * 60 * 60 * 1000)
      ).length,
      expiringSoon: allKeys.filter(key => 
        key.expiresAt && 
        new Date(key.expiresAt) < new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
      ).length
    };

    return {
      success: true,
      data: stats
    };
  }
}