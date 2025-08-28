import {
  Injectable,
  BadRequestException,
  UnauthorizedException,
  Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../../infrastructure/database/prisma.service';
import { SecurityEventService } from './security-event.service';
import {
  TwoFactorAuth,
  SecurityEventType,
  SecuritySeverity,
} from '@prisma/client';
import * as speakeasy from 'speakeasy';
import * as QRCode from 'qrcode';
import * as crypto from 'crypto';

export interface TwoFactorSetupDto {
  method: 'totp' | 'sms' | 'email';
  phoneNumber?: string;
  email?: string;
}

export interface VerifyTwoFactorDto {
  code: string;
  method?: 'totp' | 'sms' | 'email' | 'backup';
}

export interface TwoFactorSetupResult {
  secret?: string;
  qrCode?: string;
  backupCodes: string[];
  setupToken: string;
}

@Injectable()
export class TwoFactorService {
  private readonly logger = new Logger(TwoFactorService.name);

  constructor(
    private prisma: PrismaService,
    private configService: ConfigService,
    private securityEventService: SecurityEventService,
  ) {}

  async setupTwoFactor(
    userId: string,
    setupDto: TwoFactorSetupDto,
  ): Promise<TwoFactorSetupResult> {
    try {
      const user = await this.prisma.user.findUnique({
        where: { id: userId },
        select: { username: true, email: true, fullName: true },
      });

      if (!user) {
        throw new BadRequestException('User not found');
      }

      // Check if 2FA is already enabled
      const existing2FA = await this.prisma.twoFactorAuth.findUnique({
        where: { userId },
      });

      if (existing2FA?.isActive) {
        throw new BadRequestException('Two-factor authentication is already enabled');
      }

      let secret: string | undefined;
      let qrCode: string | undefined;
      const backupCodes = this.generateBackupCodes();
      const setupToken = crypto.randomBytes(32).toString('hex');

      if (setupDto.method === 'totp') {
        // Generate TOTP secret
        const totpSecret = speakeasy.generateSecret({
          name: `Agrinova (${user.username})`,
          issuer: 'Agrinova',
          length: 32,
        });

        secret = totpSecret.base32;

        // Generate QR code
        qrCode = await QRCode.toDataURL(totpSecret.otpauth_url || '');
      }

      // Create or update 2FA record (inactive until verified)
      await this.prisma.twoFactorAuth.upsert({
        where: { userId },
        create: {
          userId,
          totpEnabled: setupDto.method === 'totp',
          totpSecret: secret,
          smsEnabled: setupDto.method === 'sms',
          emailEnabled: setupDto.method === 'email',
          backupCodes: backupCodes.map(code => this.hashBackupCode(code)),
          isActive: false, // Will be activated after verification
        },
        update: {
          totpEnabled: setupDto.method === 'totp',
          totpSecret: secret,
          smsEnabled: setupDto.method === 'sms',
          emailEnabled: setupDto.method === 'email',
          backupCodes: backupCodes.map(code => this.hashBackupCode(code)),
          isActive: false,
        },
      });

      // Update user phone/email if provided
      const updateData: any = {};
      if (setupDto.phoneNumber) {
        updateData.phone = setupDto.phoneNumber;
      }
      if (setupDto.email) {
        updateData.email = setupDto.email;
      }

      if (Object.keys(updateData).length > 0) {
        await this.prisma.user.update({
          where: { id: userId },
          data: updateData,
        });
      }

      // Store setup token temporarily (for verification)
      await this.prisma.$executeRaw`
        INSERT INTO user_sessions (user_id, session_token, platform, expires_at, created_at)
        VALUES (${userId}, ${setupToken}, 'API', ${new Date(Date.now() + 15 * 60 * 1000)}, ${new Date()})
        ON CONFLICT (session_token) DO NOTHING
      `;

      // Log security event
      await this.securityEventService.logEvent({
        userId,
        eventType: SecurityEventType.TWO_FACTOR_ENABLED,
        severity: SecuritySeverity.MEDIUM,
        description: `Two-factor authentication setup initiated (${setupDto.method})`,
        metadata: {
          method: setupDto.method,
          setupStage: 'initiated',
        },
      });

      return {
        secret,
        qrCode,
        backupCodes,
        setupToken,
      };
    } catch (error) {
      this.logger.error(`2FA setup failed for user ${userId}: ${error.message}`, error.stack);
      throw error;
    }
  }

  async verifyAndEnable(
    userId: string,
    verifyDto: VerifyTwoFactorDto,
  ): Promise<{ success: boolean; backupCodes?: string[] }> {
    try {
      const twoFactorAuth = await this.prisma.twoFactorAuth.findUnique({
        where: { userId },
      });

      if (!twoFactorAuth) {
        throw new BadRequestException('Two-factor authentication not set up');
      }

      if (twoFactorAuth.isActive) {
        throw new BadRequestException('Two-factor authentication is already enabled');
      }

      // Verify the code
      const isValid = await this.verifyCode(twoFactorAuth, verifyDto.code, verifyDto.method);

      if (!isValid) {
        await this.securityEventService.logEvent({
          userId,
          eventType: SecurityEventType.TWO_FACTOR_USED,
          severity: SecuritySeverity.MEDIUM,
          description: 'Invalid 2FA verification code during setup',
          metadata: {
            method: verifyDto.method,
            stage: 'setup_verification',
            success: false,
          },
        });

        throw new UnauthorizedException('Invalid verification code');
      }

      // Enable 2FA
      const updated2FA = await this.prisma.twoFactorAuth.update({
        where: { userId },
        data: {
          isActive: true,
          enabledAt: new Date(),
          lastUsedAt: new Date(),
        },
      });

      // Enable 2FA for the user
      await this.prisma.user.update({
        where: { id: userId },
        data: { twoFactorEnabled: true },
      });

      // Log security event
      await this.securityEventService.logEvent({
        userId,
        eventType: SecurityEventType.TWO_FACTOR_ENABLED,
        severity: SecuritySeverity.MEDIUM,
        description: 'Two-factor authentication enabled successfully',
        metadata: {
          method: verifyDto.method,
          stage: 'completed',
        },
      });

      // Return backup codes (unhashed for display)
      const backupCodes = this.generateBackupCodes();
      
      return {
        success: true,
        backupCodes,
      };
    } catch (error) {
      this.logger.error(`2FA verification failed for user ${userId}: ${error.message}`, error.stack);
      throw error;
    }
  }

  async verify(
    userId: string,
    verifyDto: VerifyTwoFactorDto,
  ): Promise<{ success: boolean }> {
    try {
      const twoFactorAuth = await this.prisma.twoFactorAuth.findUnique({
        where: { userId },
      });

      if (!twoFactorAuth || !twoFactorAuth.isActive) {
        throw new BadRequestException('Two-factor authentication not enabled');
      }

      const isValid = await this.verifyCode(twoFactorAuth, verifyDto.code, verifyDto.method);

      if (!isValid) {
        await this.securityEventService.logEvent({
          userId,
          eventType: SecurityEventType.TWO_FACTOR_USED,
          severity: SecuritySeverity.HIGH,
          description: 'Invalid 2FA verification code',
          metadata: {
            method: verifyDto.method,
            success: false,
          },
        });

        throw new UnauthorizedException('Invalid verification code');
      }

      // Update last used timestamp
      await this.prisma.twoFactorAuth.update({
        where: { userId },
        data: { lastUsedAt: new Date() },
      });

      // Log successful verification
      await this.securityEventService.logEvent({
        userId,
        eventType: SecurityEventType.TWO_FACTOR_USED,
        severity: SecuritySeverity.LOW,
        description: '2FA verification successful',
        metadata: {
          method: verifyDto.method,
          success: true,
        },
      });

      return { success: true };
    } catch (error) {
      this.logger.error(`2FA verification failed for user ${userId}: ${error.message}`, error.stack);
      throw error;
    }
  }

  async disable(
    userId: string,
    verifyDto: VerifyTwoFactorDto,
  ): Promise<{ success: boolean }> {
    try {
      const twoFactorAuth = await this.prisma.twoFactorAuth.findUnique({
        where: { userId },
      });

      if (!twoFactorAuth || !twoFactorAuth.isActive) {
        throw new BadRequestException('Two-factor authentication not enabled');
      }

      // Verify current 2FA code before disabling
      const isValid = await this.verifyCode(twoFactorAuth, verifyDto.code, verifyDto.method);

      if (!isValid) {
        await this.securityEventService.logEvent({
          userId,
          eventType: SecurityEventType.TWO_FACTOR_DISABLED,
          severity: SecuritySeverity.HIGH,
          description: 'Failed attempt to disable 2FA - invalid code',
          metadata: {
            method: verifyDto.method,
            success: false,
          },
        });

        throw new UnauthorizedException('Invalid verification code');
      }

      // Disable 2FA
      await this.prisma.twoFactorAuth.update({
        where: { userId },
        data: {
          isActive: false,
          totpEnabled: false,
          smsEnabled: false,
          emailEnabled: false,
          totpSecret: null,
          backupCodes: [],
          backupCodesUsed: 0,
        },
      });

      // Update user record
      await this.prisma.user.update({
        where: { id: userId },
        data: { twoFactorEnabled: false },
      });

      // Log security event
      await this.securityEventService.logEvent({
        userId,
        eventType: SecurityEventType.TWO_FACTOR_DISABLED,
        severity: SecuritySeverity.HIGH,
        description: 'Two-factor authentication disabled',
        metadata: {
          method: verifyDto.method,
          success: true,
        },
      });

      return { success: true };
    } catch (error) {
      this.logger.error(`2FA disable failed for user ${userId}: ${error.message}`, error.stack);
      throw error;
    }
  }

  async regenerateBackupCodes(userId: string): Promise<{ backupCodes: string[] }> {
    try {
      const twoFactorAuth = await this.prisma.twoFactorAuth.findUnique({
        where: { userId },
      });

      if (!twoFactorAuth || !twoFactorAuth.isActive) {
        throw new BadRequestException('Two-factor authentication not enabled');
      }

      const newBackupCodes = this.generateBackupCodes();

      await this.prisma.twoFactorAuth.update({
        where: { userId },
        data: {
          backupCodes: newBackupCodes.map(code => this.hashBackupCode(code)),
          backupCodesUsed: 0,
        },
      });

      // Log security event
      await this.securityEventService.logEvent({
        userId,
        eventType: SecurityEventType.TWO_FACTOR_ENABLED,
        severity: SecuritySeverity.MEDIUM,
        description: '2FA backup codes regenerated',
        metadata: {
          action: 'backup_codes_regenerated',
        },
      });

      return { backupCodes: newBackupCodes };
    } catch (error) {
      this.logger.error(`Backup codes regeneration failed for user ${userId}: ${error.message}`, error.stack);
      throw error;
    }
  }

  async getStatus(userId: string): Promise<{
    isEnabled: boolean;
    methods: {
      totp: boolean;
      sms: boolean;
      email: boolean;
    };
    backupCodesRemaining: number;
    lastUsed?: Date;
  }> {
    try {
      const twoFactorAuth = await this.prisma.twoFactorAuth.findUnique({
        where: { userId },
      });

      if (!twoFactorAuth) {
        return {
          isEnabled: false,
          methods: {
            totp: false,
            sms: false,
            email: false,
          },
          backupCodesRemaining: 0,
        };
      }

      return {
        isEnabled: twoFactorAuth.isActive,
        methods: {
          totp: twoFactorAuth.totpEnabled,
          sms: twoFactorAuth.smsEnabled,
          email: twoFactorAuth.emailEnabled,
        },
        backupCodesRemaining: Math.max(0, twoFactorAuth.backupCodes.length - twoFactorAuth.backupCodesUsed),
        lastUsed: twoFactorAuth.lastUsedAt || undefined,
      };
    } catch (error) {
      this.logger.error(`Get 2FA status failed for user ${userId}: ${error.message}`, error.stack);
      throw error;
    }
  }

  private async verifyCode(
    twoFactorAuth: TwoFactorAuth,
    code: string,
    method?: string,
  ): Promise<boolean> {
    try {
      // TOTP verification
      if ((method === 'totp' || !method) && twoFactorAuth.totpEnabled && twoFactorAuth.totpSecret) {
        const verified = speakeasy.totp.verify({
          secret: twoFactorAuth.totpSecret,
          encoding: 'base32',
          token: code,
          window: 2, // Allow 2 time steps (1 minute) of drift
        });

        if (verified) {
          return true;
        }
      }

      // Backup code verification
      if (method === 'backup' || !method) {
        for (let i = 0; i < twoFactorAuth.backupCodes.length; i++) {
          const hashedBackupCode = twoFactorAuth.backupCodes[i];
          const isMatch = await this.verifyBackupCode(code, hashedBackupCode);

          if (isMatch) {
            // Mark backup code as used
            await this.prisma.twoFactorAuth.update({
              where: { userId: twoFactorAuth.userId },
              data: {
                backupCodesUsed: twoFactorAuth.backupCodesUsed + 1,
              },
            });

            return true;
          }
        }
      }

      // SMS/Email verification would be implemented here
      // For now, we'll simulate it
      if ((method === 'sms' && twoFactorAuth.smsEnabled) || 
          (method === 'email' && twoFactorAuth.emailEnabled)) {
        // In a real implementation, you would verify against a stored code
        // sent via SMS or email
        return code === '123456'; // Placeholder
      }

      return false;
    } catch (error) {
      this.logger.error(`Code verification failed: ${error.message}`, error.stack);
      return false;
    }
  }

  private generateBackupCodes(): string[] {
    const codes: string[] = [];
    for (let i = 0; i < 8; i++) {
      // Generate 8-character alphanumeric codes
      const code = crypto.randomBytes(4).toString('hex').toUpperCase();
      codes.push(code);
    }
    return codes;
  }

  private hashBackupCode(code: string): string {
    return crypto.createHash('sha256').update(code).digest('hex');
  }

  private async verifyBackupCode(plainCode: string, hashedCode: string): Promise<boolean> {
    const hash = crypto.createHash('sha256').update(plainCode).digest('hex');
    return hash === hashedCode;
  }
}