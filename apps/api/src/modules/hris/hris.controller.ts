import { Controller, Post, Body, HttpStatus, UseGuards, Get, Param } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { HrisService } from './hris.service';
import { ApiKeyAuthGuard } from '../auth/guards/api-key-auth.guard';
import { EmployeeDto } from './dto/hris.dto';
import { CompanyResolver } from '../../utils/company-resolver';

@ApiTags('HRIS Integration')
@Controller('hris')
@UseGuards(ApiKeyAuthGuard)
@ApiBearerAuth()
export class HrisController {
  constructor(
    private readonly hrisService: HrisService,
    private readonly companyResolver: CompanyResolver,
  ) {}

  @Post('employees')
  @ApiOperation({
    summary: 'Manage employee data',
    description: 'Create or update employee data from external HRIS systems. Company ID can be UUID or company code (KSK, MSL, FSL).'
  })
  @ApiResponse({
    status: HttpStatus.CREATED,
    description: 'Employee data processed successfully',
    schema: {
      type: 'object',
      properties: {
        success: { type: 'boolean', example: true },
        data: {
          type: 'object',
          properties: {
            id: { type: 'string', example: 'uuid' },
            company_id: { type: 'string', example: 'FSL' },
            employee_no: { type: 'string', example: 'EMP12345' },
            name: { type: 'string', example: 'Budi Santoso' },
            position: { type: 'string', example: 'Mandor Panen' },
            recorded_at: { type: 'string', format: 'date-time' }
          }
        },
        message: { type: 'string', example: 'Employee data processed successfully' }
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
  async processEmployee(@Body() data: EmployeeDto) {
    try {
      // Resolve company_id to UUID format
      const resolvedCompanyId = await this.companyResolver.resolveCompanyId(data.company_id);
      
      const result = await this.hrisService.processEmployee({
        ...data,
        company_id: resolvedCompanyId
      });

      return {
        success: true,
        data: result,
        message: 'Employee data processed successfully'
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

  @Post('sync/:companyId/:employeeNo')
  @ApiOperation({
    summary: 'Sync single employee to internal table',
    description: 'Synchronize specific HRIS employee data to internal Employee table'
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Employee synced successfully',
    schema: {
      type: 'object',
      properties: {
        success: { type: 'boolean', example: true },
        data: {
          type: 'object',
          properties: {
            hris_employee_id: { type: 'string' },
            employee_id: { type: 'string' },
            employee_no: { type: 'string' },
            sync_status: { type: 'string', example: 'SYNCED' },
            synced_at: { type: 'string', format: 'date-time' }
          }
        }
      }
    }
  })
  async syncEmployee(
    @Param('companyId') companyId: string,
    @Param('employeeNo') employeeNo: string
  ) {
    try {
      const resolvedCompanyId = await this.companyResolver.resolveCompanyId(companyId);
      const result = await this.hrisService.syncToEmployee(resolvedCompanyId, employeeNo);
      
      return {
        success: true,
        data: result,
        message: 'Employee synced successfully'
      };
    } catch (error) {
      return {
        success: false,
        error: error.message,
        code: 'SYNC_FAILED'
      };
    }
  }

  @Post('sync/all/:companyId')
  @ApiOperation({
    summary: 'Bulk sync all employees to internal table',
    description: 'Synchronize all HRIS employees in a company to internal Employee table'
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Bulk sync completed',
    schema: {
      type: 'object',
      properties: {
        success: { type: 'boolean', example: true },
        data: {
          type: 'object',
          properties: {
            total_processed: { type: 'number', example: 150 },
            success_count: { type: 'number', example: 145 },
            error_count: { type: 'number', example: 5 },
            results: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  success: { type: 'boolean' },
                  employee_no: { type: 'string' },
                  sync_status: { type: 'string' }
                }
              }
            }
          }
        }
      }
    }
  })
  async syncAllEmployees(@Param('companyId') companyId: string) {
    try {
      const resolvedCompanyId = await this.companyResolver.resolveCompanyId(companyId);
      const result = await this.hrisService.syncAllEmployees(resolvedCompanyId);
      
      return {
        success: true,
        data: result,
        message: `Bulk sync completed: ${result.success_count} success, ${result.error_count} errors`
      };
    } catch (error) {
      return {
        success: false,
        error: error.message,
        code: 'BULK_SYNC_FAILED'
      };
    }
  }

  @Get('sync/status/:companyId')
  @ApiOperation({
    summary: 'Get sync status overview',
    description: 'Get synchronization status between HRIS and internal Employee tables'
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Sync status retrieved successfully',
    schema: {
      type: 'object',
      properties: {
        success: { type: 'boolean', example: true },
        data: {
          type: 'object',
          properties: {
            hris_employee_count: { type: 'number', example: 150 },
            internal_employee_count: { type: 'number', example: 145 },
            sync_details: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  employee_no: { type: 'string' },
                  hris_name: { type: 'string' },
                  sync_status: { type: 'string', enum: ['SYNCED', 'OUTDATED', 'NOT_SYNCED'] }
                }
              }
            }
          }
        }
      }
    }
  })
  async getSyncStatus(@Param('companyId') companyId: string) {
    try {
      const resolvedCompanyId = await this.companyResolver.resolveCompanyId(companyId);
      const result = await this.hrisService.getSyncStatus(resolvedCompanyId);
      
      return {
        success: true,
        data: result,
        message: 'Sync status retrieved successfully'
      };
    } catch (error) {
      return {
        success: false,
        error: error.message,
        code: 'SYNC_STATUS_FAILED'
      };
    }
  }
}