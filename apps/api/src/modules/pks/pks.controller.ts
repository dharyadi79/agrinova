import { Controller, Post, Body, HttpStatus, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { PksService } from './pks.service';
import { ApiKeyAuthGuard } from '../auth/guards/api-key-auth.guard';
import { TimbangDto, GradingDto } from './dto/pks.dto';
import { CompanyResolver } from '../../utils/company-resolver';

@ApiTags('PKS Integration')
@Controller('pks')
@UseGuards(ApiKeyAuthGuard)
@ApiBearerAuth()
export class PksController {
  constructor(
    private readonly pksService: PksService,
    private readonly companyResolver: CompanyResolver,
  ) {}

  @Post('timbang')
  @ApiOperation({
    summary: 'Record truck weighing data',
    description: 'Records weighing data from PKS (Pabrik Kelapa Sawit) timbangan system. Company ID can be UUID or company code (KSK, MSL, FSL).'
  })
  @ApiResponse({
    status: HttpStatus.CREATED,
    description: 'Weighing data recorded successfully',
    schema: {
      type: 'object',
      properties: {
        success: { type: 'boolean', example: true },
        data: {
          type: 'object',
          properties: {
            id: { type: 'string', example: 'uuid' },
            company_id: { type: 'string', example: 'KSK' },
            truck_no: { type: 'string', example: 'KH1234AB' },
            weight: { type: 'number', example: 12500 },
            recorded_at: { type: 'string', format: 'date-time' }
          }
        },
        message: { type: 'string', example: 'Weighing data recorded successfully' }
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
  async recordTimbang(@Body() data: TimbangDto) {
    try {
      // Resolve company_id to UUID format
      const resolvedCompanyId = await this.companyResolver.resolveCompanyId(data.company_id);
      
      const result = await this.pksService.recordTimbang({
        ...data,
        company_id: resolvedCompanyId
      });

      return {
        success: true,
        data: result,
        message: 'Weighing data recorded successfully'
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

  @Post('grading')
  @ApiOperation({
    summary: 'Submit quality grading results',
    description: 'Records quality grading results from PKS quality control system. Company ID can be UUID or company code (KSK, MSL, FSL).'
  })
  @ApiResponse({
    status: HttpStatus.CREATED,
    description: 'Grading data recorded successfully',
    schema: {
      type: 'object',
      properties: {
        success: { type: 'boolean', example: true },
        data: {
          type: 'object',
          properties: {
            id: { type: 'string', example: 'uuid' },
            company_id: { type: 'string', example: 'KSK' },
            batch_no: { type: 'string', example: 'BATCH001' },
            grade: { type: 'string', example: 'A' },
            netto: { type: 'number', example: 3200 },
            recorded_at: { type: 'string', format: 'date-time' }
          }
        },
        message: { type: 'string', example: 'Grading data recorded successfully' }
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
  async recordGrading(@Body() data: GradingDto) {
    try {
      // Resolve company_id to UUID format
      const resolvedCompanyId = await this.companyResolver.resolveCompanyId(data.company_id);
      
      const result = await this.pksService.recordGrading({
        ...data,
        company_id: resolvedCompanyId
      });

      return {
        success: true,
        data: result,
        message: 'Grading data recorded successfully'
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