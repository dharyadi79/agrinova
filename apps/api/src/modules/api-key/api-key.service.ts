import { Injectable, BadRequestException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import { CompanyResolver } from '../../utils/company-resolver';
import * as crypto from 'crypto';
import * as bcrypt from 'bcryptjs';

export interface CreateApiKeyDto {
  name: string;
  application: 'TIMBANGAN' | 'GRADING' | 'FINANCE' | 'HRIS';
  description?: string;
  expiresAt?: Date;
  createdBy: string;
}

export interface ApiKeyResponse {
  id: string;
  name: string;
  application: string;
  key?: string;
  keyPrefix: string;
  isActive: boolean;
  lastUsedAt?: Date;
  expiresAt?: Date;
  createdAt: Date;
  description?: string;
}

@Injectable()
export class ApiKeyService {
  constructor(
    private prisma: PrismaService,
    private companyResolver: CompanyResolver,
  ) {}

  async createApiKey(data: CreateApiKeyDto): Promise<ApiKeyResponse> {
    // Generate secure API key
    const timestamp = Date.now();
    const randomBytes = crypto.randomBytes(32).toString('hex');
    const keyData = `agrinova_${data.application.toLowerCase()}_${timestamp}_${randomBytes}`;
    
    // Create hash for storage
    const keyHash = await bcrypt.hash(keyData, 12);
    
    // Create prefix for identification
    const keyPrefix = keyData.substring(0, 12);

    // Create API key using raw SQL
    await this.prisma.$executeRaw`
      INSERT INTO api_keys (
        id, name, application, key_hash, key_prefix, description, expires_at, 
        created_by, is_active, created_at, updated_at
      ) VALUES (
        gen_random_uuid(), ${data.name}, ${data.application}::api_key_application, 
        ${keyHash}, ${keyPrefix}, ${data.description || null}, ${data.expiresAt || null},
        ${data.createdBy}::uuid, true, NOW(), NOW()
      )
    `;
    
    // Get the created API key
    const apiKeys = await this.prisma.$queryRaw`
      SELECT ak.*, u.full_name, u.username
      FROM api_keys ak
      LEFT JOIN users u ON ak.created_by = u.id
      WHERE ak.key_prefix = ${keyPrefix}
      ORDER BY ak.created_at DESC
      LIMIT 1
    `;
    
    const apiKey = Array.isArray(apiKeys) ? apiKeys[0] : apiKeys;

    return {
      id: apiKey.id,
      name: apiKey.name,
      application: apiKey.application,
      key: keyData, // Only return full key on creation
      keyPrefix: apiKey.key_prefix,
      isActive: apiKey.is_active,
      lastUsedAt: apiKey.last_used_at,
      expiresAt: apiKey.expires_at,
      createdAt: apiKey.created_at,
      description: apiKey.description,
    };
  }

  async validateApiKey(key: string): Promise<{
    isValid: boolean;
    apiKey?: {
      id: string;
      name: string;
      application: string;
      userId: string;
    };
  }> {
    if (!key || !key.startsWith('agrinova_')) {
      return { isValid: false };
    }

    const keyPrefix = key.substring(0, 12);
    
    const apiKeys = await this.prisma.$queryRaw`
      SELECT ak.*, u.full_name, u.username, u.id as user_id
      FROM api_keys ak
      LEFT JOIN users u ON ak.created_by = u.id
      WHERE ak.key_prefix = ${keyPrefix}
        AND ak.is_active = true
        AND (ak.expires_at IS NULL OR ak.expires_at > NOW())
    `;

    const apiKeyArray = Array.isArray(apiKeys) ? apiKeys : [apiKeys];
    for (const apiKey of apiKeyArray) {
      const isValid = await bcrypt.compare(key, apiKey.key_hash);
      if (isValid) {
        // Update last used timestamp
        await this.prisma.$executeRaw`
          UPDATE api_keys 
          SET last_used_at = NOW()
          WHERE id = ${apiKey.id}::uuid
        `;

        return {
          isValid: true,
          apiKey: {
            id: apiKey.id,
            name: apiKey.name,
            application: apiKey.application,
            userId: apiKey.created_by || apiKey.user_id
          }
        };
      }
    }

    return { isValid: false };
  }

  async getAllApiKeys(): Promise<ApiKeyResponse[]> {
    const apiKeys = await this.prisma.$queryRaw`
      SELECT ak.*, u.full_name, u.username
      FROM api_keys ak
      LEFT JOIN users u ON ak.created_by = u.id
      ORDER BY ak.created_at DESC
    `;

    const results = Array.isArray(apiKeys) ? apiKeys : [apiKeys];
    return results.map((apiKey: any) => ({
      id: apiKey.id,
      name: apiKey.name,
      application: apiKey.application,
      keyPrefix: apiKey.key_prefix,
      isActive: apiKey.is_active,
      lastUsedAt: apiKey.last_used_at,
      expiresAt: apiKey.expires_at,
      createdAt: apiKey.created_at,
      description: apiKey.description,
    }));
  }

  async getApiKeyById(id: string): Promise<ApiKeyResponse> {
    const result = await this.prisma.$queryRaw`
      SELECT ak.*, u.full_name, u.username
      FROM api_keys ak
      LEFT JOIN users u ON ak.created_by = u.id
      WHERE ak.id = ${id}::uuid
    `;
    
    const apiKey = Array.isArray(result) ? result[0] : result;

    if (!apiKey) {
      throw new NotFoundException(`API key not found: ${id}`);
    }

    return {
      id: apiKey.id,
      name: apiKey.name,
      application: apiKey.application,
      keyPrefix: apiKey.key_prefix,
      isActive: apiKey.is_active,
      lastUsedAt: apiKey.last_used_at,
      expiresAt: apiKey.expires_at,
      createdAt: apiKey.created_at,
      description: apiKey.description,
    };
  }

  async toggleApiKeyStatus(id: string, userId: string): Promise<ApiKeyResponse> {
    const result = await this.prisma.$queryRaw`
      SELECT * FROM api_keys WHERE id = ${id}::uuid
    `;
    
    const apiKey = Array.isArray(result) ? result[0] : result;

    if (!apiKey) {
      throw new NotFoundException(`API key not found: ${id}`);
    }

    const newActiveStatus = !apiKey.is_active;
    await this.prisma.$executeRaw`
      UPDATE api_keys 
      SET is_active = ${newActiveStatus},
          revoked_at = ${newActiveStatus ? null : new Date()},
          revoked_by = ${newActiveStatus ? null : userId}::uuid,
          updated_at = NOW()
      WHERE id = ${id}::uuid
    `;
    
    // Get updated record
    const updatedResult = await this.prisma.$queryRaw`
      SELECT * FROM api_keys WHERE id = ${id}::uuid
    `;
    
    const updated = Array.isArray(updatedResult) ? updatedResult[0] : updatedResult;

    return {
      id: updated.id,
      name: updated.name,
      application: updated.application,
      keyPrefix: updated.key_prefix,
      isActive: updated.is_active,
      lastUsedAt: updated.last_used_at,
      expiresAt: updated.expires_at,
      createdAt: updated.created_at,
      description: updated.description,
    };
  }

  async regenerateApiKey(id: string, userId: string): Promise<ApiKeyResponse> {
    const result = await this.prisma.$queryRaw`
      SELECT * FROM api_keys WHERE id = ${id}::uuid
    `;
    
    const existingKey = Array.isArray(result) ? result[0] : result;

    if (!existingKey) {
      throw new NotFoundException(`API key not found: ${id}`);
    }

    // Generate new key
    const timestamp = Date.now();
    const randomBytes = crypto.randomBytes(32).toString('hex');
    const keyData = `agrinova_${existingKey.application.toLowerCase()}_${timestamp}_${randomBytes}`;
    
    const keyHash = await bcrypt.hash(keyData, 12);
    const keyPrefix = keyData.substring(0, 12);

    await this.prisma.$executeRaw`
      UPDATE api_keys 
      SET key_hash = ${keyHash},
          key_prefix = ${keyPrefix},
          created_at = NOW(),
          last_used_at = NULL,
          updated_at = NOW()
      WHERE id = ${id}::uuid
    `;
    
    // Get updated record
    const updatedResult = await this.prisma.$queryRaw`
      SELECT * FROM api_keys WHERE id = ${id}::uuid
    `;
    
    const updated = Array.isArray(updatedResult) ? updatedResult[0] : updatedResult;

    return {
      id: updated.id,
      name: updated.name,
      application: updated.application,
      key: keyData, // Return new key
      keyPrefix: updated.key_prefix,
      isActive: updated.is_active,
      lastUsedAt: updated.last_used_at,
      expiresAt: updated.expires_at,
      createdAt: updated.created_at,
      description: updated.description,
    };
  }

  async deleteApiKey(id: string): Promise<void> {
    const result = await this.prisma.$queryRaw`
      SELECT * FROM api_keys WHERE id = ${id}::uuid
    `;
    
    const apiKey = Array.isArray(result) ? result[0] : result;

    if (!apiKey) {
      throw new NotFoundException(`API key not found: ${id}`);
    }

    await this.prisma.$executeRaw`
      DELETE FROM api_keys WHERE id = ${id}::uuid
    `;
  }
}