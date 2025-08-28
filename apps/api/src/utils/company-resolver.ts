import { Injectable } from '@nestjs/common';
import { PrismaService } from '../infrastructure/database/prisma.service';

@Injectable()
export class CompanyResolver {
  constructor(private prisma: PrismaService) {}

  /**
   * Resolves company identifier (UUID or code) to UUID format
   * @param input - Company UUID or company code (e.g., "KSK", "MSL", "FSL")
   * @returns Promise<string> - Company UUID
   * @throws Error if company not found
   */
  async resolveCompanyId(input: string): Promise<string> {
    if (!input) {
      throw new Error('Company identifier is required');
    }

    // Validate UUID format (basic check)
    const isUUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(input);
    
    const company = await this.prisma.company.findFirst({
      where: {
        OR: [
          { id: input },     // UUID format
          { code: input.toUpperCase() }    // Code format (normalize to uppercase)
        ],
        isActive: true  // Only active companies
      },
      select: {
        id: true,
        code: true,
        name: true
      }
    });

    if (!company) {
      throw new Error(`Unknown company identifier: ${input}`);
    }

    return company.id;
  }

  /**
   * Resolves multiple company identifiers to UUIDs
   * @param inputs - Array of company UUIDs or codes
   * @returns Promise<string[]> - Array of company UUIDs
   */
  async resolveCompanyIds(inputs: string[]): Promise<string[]> {
    if (!inputs || inputs.length === 0) {
      return [];
    }

    const resolvedIds = await Promise.all(
      inputs.map(input => this.resolveCompanyId(input))
    );

    return resolvedIds;
  }

  /**
   * Gets company information by identifier
   * @param input - Company UUID or code
   * @returns Promise<CompanyInfo> - Company details
   */
  async getCompanyInfo(input: string): Promise<{
    id: string;
    code: string;
    name: string;
    description?: string;
    isActive: boolean;
  }> {
    const companyId = await this.resolveCompanyId(input);
    
    const company = await this.prisma.company.findUnique({
      where: { id: companyId },
      select: {
        id: true,
        code: true,
        name: true,
        description: true,
        isActive: true
      }
    });

    if (!company) {
      throw new Error(`Company not found: ${input}`);
    }

    return company;
  }

  /**
   * Validates if company exists and is active
   * @param input - Company UUID or code
   * @returns Promise<boolean> - True if company exists and is active
   */
  async isValidCompany(input: string): Promise<boolean> {
    try {
      await this.resolveCompanyId(input);
      return true;
    } catch (error) {
      return false;
    }
  }

  /**
   * Gets all active companies for reference
   * @returns Promise<CompanyReference[]> - List of all active companies
   */
  async getAllActiveCompanies(): Promise<Array<{
    id: string;
    code: string;
    name: string;
  }>> {
    const companies = await this.prisma.company.findMany({
      where: { isActive: true },
      select: {
        id: true,
        code: true,
        name: true
      },
      orderBy: { code: 'asc' }
    });

    return companies;
  }
}