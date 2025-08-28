import { Controller, Post, Body, HttpStatus, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { FinanceService } from './finance.service';
import { ApiKeyAuthGuard } from '../auth/guards/api-key-auth.guard';
import { TransactionDto } from './dto/finance.dto';
import { CompanyResolver } from '../../utils/company-resolver';

@ApiTags('Finance Integration')
@Controller('finance')
@UseGuards(ApiKeyAuthGuard)
@ApiBearerAuth()
export class FinanceController {
  constructor(
    private readonly financeService: FinanceService,
    private readonly companyResolver: CompanyResolver,
  ) {}

  @Post('transactions')
  @ApiOperation({
    summary: 'Create financial transactions',
    description: 'Records financial transactions from external finance systems. Company ID can be UUID or company code (KSK, MSL, FSL).'
  })
  @ApiResponse({
    status: HttpStatus.CREATED,
    description: 'Transaction recorded successfully',
    schema: {
      type: 'object',
      properties: {
        success: { type: 'boolean', example: true },
        data: {
          type: 'object',
          properties: {
            id: { type: 'string', example: 'uuid' },
            company_id: { type: 'string', example: 'MSL' },
            transaction_no: { type: 'string', example: 'TRX20250827001' },
            amount: { type: 'number', example: 15000000 },
            currency: { type: 'string', example: 'IDR' },
            description: { type: 'string', example: 'Pembayaran panen' },
            recorded_at: { type: 'string', format: 'date-time' }
          }
        },
        message: { type: 'string', example: 'Transaction recorded successfully' }
      }
    }
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'Invalid input data',
    schema: {
      type: 'object',
      properties: {
        success: { type: 'boolean', example: false },
        error: { type: 'string', example: 'Invalid company_id' },
        message: { type: 'string', example: 'Unknown company identifier: INVALID' },
        code: { type: 'string', example: 'COMPANY_NOT_FOUND' }
      }
    }
  })
  @ApiResponse({
    status: HttpStatus.UNAUTHORIZED,
    description: 'Invalid or missing API key',
    schema: {
      type: 'object',
      properties: {
        success: { type: 'boolean', example: false },
        error: { type: 'string', example: 'Unauthorized' },
        message: { type: 'string', example: 'Invalid API key' },
        code: { type: 'string', example: 'INVALID_API_KEY' }
      }
    }
  })
  async createTransaction(@Body() data: TransactionDto) {
    try {
      // Resolve company_id to UUID format
      const resolvedCompanyId = await this.companyResolver.resolveCompanyId(data.company_id);
      
      const result = await this.financeService.createTransaction({
        ...data,
        company_id: resolvedCompanyId
      });

      return {
        success: true,
        data: result,
        message: 'Transaction recorded successfully'
      };
    } catch (error) {
      if (error.message.includes('Unknown company identifier')) {
        return {
          success: false,
          error: 'Invalid company_id',
          message: error.message,
          code: 'COMPANY_NOT_FOUND'
        };
      }
      throw error;
    }
  }
}