import {
  Injectable,
  BadRequestException,
  Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcrypt';
// import * as zxcvbn from 'zxcvbn'; // Temporarily disabled

export interface PasswordStrengthResult {
  score: number; // 0-4 (4 being strongest)
  feedback: string[];
  isStrong: boolean;
  estimatedCrackTime: string;
}

export interface PasswordValidationOptions {
  requireUppercase?: boolean;
  requireLowercase?: boolean;
  requireNumbers?: boolean;
  requireSpecialChars?: boolean;
  minLength?: number;
  maxLength?: number;
  checkStrength?: boolean;
  minStrengthScore?: number;
  allowCommonPasswords?: boolean;
}

@Injectable()
export class PasswordService {
  private readonly logger = new Logger(PasswordService.name);
  private readonly saltRounds: number;
  private readonly defaultValidationOptions: PasswordValidationOptions;

  constructor(private configService: ConfigService) {
    this.saltRounds = this.configService.get<number>('auth.password.saltRounds', 12);
    
    this.defaultValidationOptions = {
      requireUppercase: this.configService.get<boolean>('auth.password.requireUppercase', true),
      requireLowercase: this.configService.get<boolean>('auth.password.requireLowercase', true),
      requireNumbers: this.configService.get<boolean>('auth.password.requireNumbers', true),
      requireSpecialChars: this.configService.get<boolean>('auth.password.requireSpecialChars', true),
      minLength: this.configService.get<number>('auth.password.minLength', 8),
      maxLength: this.configService.get<number>('auth.password.maxLength', 128),
      checkStrength: this.configService.get<boolean>('auth.password.checkStrength', true),
      minStrengthScore: this.configService.get<number>('auth.password.minStrengthScore', 2),
      allowCommonPasswords: this.configService.get<boolean>('auth.password.allowCommonPasswords', false),
    };
  }

  async hashPassword(password: string): Promise<string> {
    try {
      const salt = await bcrypt.genSalt(this.saltRounds);
      const hash = await bcrypt.hash(password, salt);
      return hash;
    } catch (error) {
      this.logger.error(`Password hashing failed: ${error.message}`, error.stack);
      throw new BadRequestException('Password hashing failed');
    }
  }

  async validatePassword(plainPassword: string, hashedPassword: string): Promise<boolean> {
    try {
      return await bcrypt.compare(plainPassword, hashedPassword);
    } catch (error) {
      this.logger.error(`Password validation failed: ${error.message}`, error.stack);
      return false;
    }
  }

  validatePasswordRequirements(
    password: string,
    options: Partial<PasswordValidationOptions> = {},
  ): { isValid: boolean; errors: string[] } {
    const opts = { ...this.defaultValidationOptions, ...options };
    const errors: string[] = [];

    // Length validation
    if (password.length < opts.minLength) {
      errors.push(`Password must be at least ${opts.minLength} characters long`);
    }

    if (password.length > opts.maxLength) {
      errors.push(`Password must be no more than ${opts.maxLength} characters long`);
    }

    // Character requirements
    if (opts.requireUppercase && !/[A-Z]/.test(password)) {
      errors.push('Password must contain at least one uppercase letter');
    }

    if (opts.requireLowercase && !/[a-z]/.test(password)) {
      errors.push('Password must contain at least one lowercase letter');
    }

    if (opts.requireNumbers && !/\d/.test(password)) {
      errors.push('Password must contain at least one number');
    }

    if (opts.requireSpecialChars && !/[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(password)) {
      errors.push('Password must contain at least one special character');
    }

    // Strength validation using zxcvbn
    if (opts.checkStrength) {
      const strengthResult = this.checkPasswordStrength(password);
      if (strengthResult.score < opts.minStrengthScore) {
        errors.push(`Password is too weak (score: ${strengthResult.score}/4). ${strengthResult.feedback.join('. ')}`);
      }
    }

    // Common password check
    if (!opts.allowCommonPasswords) {
      const commonPasswords = this.getCommonPasswords();
      if (commonPasswords.includes(password.toLowerCase())) {
        errors.push('Password is too common. Please choose a more unique password');
      }
    }

    return {
      isValid: errors.length === 0,
      errors,
    };
  }

  checkPasswordStrength(password: string): PasswordStrengthResult {
    try {
      // Temporarily simplified without zxcvbn dependency
      const score = this.calculateSimpleStrength(password);

      return {
        score,
        feedback: this.getSimpleFeedback(password),
        isStrong: score >= 3,
        estimatedCrackTime: 'Not available',
      };
    } catch (error) {
      this.logger.error(`Password strength check failed: ${error.message}`, error.stack);
      
      // Fallback simple strength check
      let score = 0;
      if (password.length >= 8) score++;
      if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score++;
      if (/\d/.test(password)) score++;
      if (/[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(password)) score++;

      return {
        score: Math.min(score, 4),
        feedback: ['Unable to perform detailed analysis'],
        isStrong: score >= 3,
        estimatedCrackTime: 'unknown',
      };
    }
  }

  private calculateSimpleStrength(password: string): number {
    let score = 0;
    if (password.length >= 8) score++;
    if (/[a-z]/.test(password)) score++;
    if (/[A-Z]/.test(password)) score++;
    if (/\d/.test(password)) score++;
    if (/[^a-zA-Z\d]/.test(password)) score++;
    return Math.min(score - 1, 4); // 0-4 scale
  }

  private getSimpleFeedback(password: string): string[] {
    const feedback: string[] = [];
    if (password.length < 8) feedback.push('Use at least 8 characters');
    if (!/[a-z]/.test(password)) feedback.push('Add lowercase letters');
    if (!/[A-Z]/.test(password)) feedback.push('Add uppercase letters');
    if (!/\d/.test(password)) feedback.push('Add numbers');
    if (!/[^a-zA-Z\d]/.test(password)) feedback.push('Add special characters');
    return feedback;
  }

  async comparePasswords(password1: string, password2: string): Promise<boolean> {
    return password1 === password2;
  }

  generateSecurePassword(length: number = 16): string {
    const uppercase = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    const lowercase = 'abcdefghijklmnopqrstuvwxyz';
    const numbers = '0123456789';
    const specials = '!@#$%^&*()_+-=[]{}|;:,.<>?';
    
    const allChars = uppercase + lowercase + numbers + specials;
    let password = '';

    // Ensure at least one character from each category
    password += uppercase[Math.floor(Math.random() * uppercase.length)];
    password += lowercase[Math.floor(Math.random() * lowercase.length)];
    password += numbers[Math.floor(Math.random() * numbers.length)];
    password += specials[Math.floor(Math.random() * specials.length)];

    // Fill the rest randomly
    for (let i = password.length; i < length; i++) {
      password += allChars[Math.floor(Math.random() * allChars.length)];
    }

    // Shuffle the password to avoid predictable patterns
    return password
      .split('')
      .sort(() => Math.random() - 0.5)
      .join('');
  }

  async generateHashedPassword(length: number = 16): Promise<{ password: string; hash: string }> {
    const password = this.generateSecurePassword(length);
    const hash = await this.hashPassword(password);
    
    return { password, hash };
  }

  isPasswordExpired(passwordChangedAt: Date, maxAgeInDays: number = 90): boolean {
    if (!passwordChangedAt) {
      return true; // Force password change if never changed
    }

    const now = new Date();
    const expirationDate = new Date(passwordChangedAt);
    expirationDate.setDate(expirationDate.getDate() + maxAgeInDays);

    return now > expirationDate;
  }

  getPasswordExpirationDate(passwordChangedAt: Date, maxAgeInDays: number = 90): Date {
    const expirationDate = new Date(passwordChangedAt);
    expirationDate.setDate(expirationDate.getDate() + maxAgeInDays);
    return expirationDate;
  }

  getDaysUntilPasswordExpires(passwordChangedAt: Date, maxAgeInDays: number = 90): number {
    const now = new Date();
    const expirationDate = this.getPasswordExpirationDate(passwordChangedAt, maxAgeInDays);
    const timeDiff = expirationDate.getTime() - now.getTime();
    const daysDiff = Math.ceil(timeDiff / (1000 * 3600 * 24));
    
    return Math.max(0, daysDiff);
  }

  private getCommonPasswords(): string[] {
    // In a real application, you might load this from a file or database
    return [
      'password',
      '123456',
      '123456789',
      '12345678',
      '12345',
      '1234567',
      '1234567890',
      'qwerty',
      'abc123',
      'password123',
      'admin',
      'letmein',
      'welcome',
      'monkey',
      'dragon',
      'master',
      'hello',
      'freedom',
      'whatever',
      'qazwsx',
      'trustno1',
      'jordan',
      'harley',
      'robert',
      'matthew',
      'daniel',
      'andrew',
      'joshua',
      'hunter',
      'thomas',
      'charlie',
      'oliver',
      'john123',
      'shadow',
      'azerty',
      '000000',
      '111111',
      '222222',
      '555555',
      '666666',
      '777777',
      '888888',
      '999999',
      'starwars',
      'klaster',
      'qwertyuiop',
      'asdfghjkl',
      'zxcvbnm',
    ];
  }
}