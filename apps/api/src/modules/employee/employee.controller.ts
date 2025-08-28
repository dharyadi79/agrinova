import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  Query,
  UseGuards,
  HttpStatus,
  ParseUUIDPipe,
  HttpCode,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiQuery,
  ApiParam,
} from '@nestjs/swagger';
import { EmployeeService } from './employee.service';
import { CreateEmployeeDto, UpdateEmployeeDto, EmployeeQueryDto } from './dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { GetUser } from '../auth/decorators/get-user.decorator';
import { User } from '@prisma/client';

@ApiTags('Employee Management')
@Controller('employees')
@UseGuards(JwtAuthGuard, RolesGuard)
@ApiBearerAuth()
export class EmployeeController {
  constructor(private readonly employeeService: EmployeeService) {}

  @Post()
  @Roles('company_admin', 'super_admin')
  @ApiOperation({
    summary: 'Create new employee',
    description: 'Create a new employee record in the system',
  })
  @ApiResponse({
    status: HttpStatus.CREATED,
    description: 'Employee created successfully',
    schema: {
      type: 'object',
      properties: {
        id: { type: 'string' },
        employeeId: { type: 'string' },
        fullName: { type: 'string' },
        position: { type: 'string' },
        department: { type: 'string' },
        phone: { type: 'string' },
        isActive: { type: 'boolean' },
        employeeType: { type: 'string' },
        createdAt: { type: 'string', format: 'date-time' },
      },
    },
  })
  @ApiResponse({
    status: HttpStatus.CONFLICT,
    description: 'Employee ID already exists',
  })
  async create(@Body() createEmployeeDto: CreateEmployeeDto, @GetUser() user: User) {
    return this.employeeService.create(user.companyId, createEmployeeDto);
  }

  @Get()
  @Roles('company_admin', 'manager', 'asisten', 'super_admin')
  @ApiOperation({
    summary: 'Get all employees',
    description: 'Retrieve paginated list of employees with filtering and search',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Employees retrieved successfully',
    schema: {
      type: 'object',
      properties: {
        data: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              id: { type: 'string' },
              employeeId: { type: 'string' },
              fullName: { type: 'string' },
              position: { type: 'string' },
              department: { type: 'string' },
              phone: { type: 'string' },
              isActive: { type: 'boolean' },
              employeeType: { type: 'string' },
            },
          },
        },
        pagination: {
          type: 'object',
          properties: {
            page: { type: 'number' },
            limit: { type: 'number' },
            total: { type: 'number' },
            totalPages: { type: 'number' },
          },
        },
      },
    },
  })
  async findAll(@Query() query: EmployeeQueryDto, @GetUser() user: User) {
    return this.employeeService.findAll(user.companyId, query);
  }

  @Get('statistics')
  @Roles('company_admin', 'manager', 'super_admin')
  @ApiOperation({
    summary: 'Get employee statistics',
    description: 'Get employee statistics and analytics',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Employee statistics retrieved successfully',
  })
  async getStatistics(@GetUser() user: User) {
    return this.employeeService.getEmployeeStatistics(user.companyId);
  }

  @Get(':id')
  @Roles('company_admin', 'manager', 'asisten', 'super_admin')
  @ApiOperation({
    summary: 'Get employee by ID',
    description: 'Retrieve a specific employee by their UUID',
  })
  @ApiParam({
    name: 'id',
    description: 'Employee UUID',
    type: 'string',
    format: 'uuid',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Employee retrieved successfully',
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Employee not found',
  })
  async findOne(@Param('id', ParseUUIDPipe) id: string, @GetUser() user: User) {
    return this.employeeService.findOne(user.companyId, id);
  }

  @Get('by-employee-id/:employeeId')
  @Roles('company_admin', 'manager', 'asisten', 'mandor', 'super_admin')
  @ApiOperation({
    summary: 'Get employee by employee ID',
    description: 'Retrieve a specific employee by their employee ID (e.g., EMP001)',
  })
  @ApiParam({
    name: 'employeeId',
    description: 'Employee ID (e.g., EMP001)',
    type: 'string',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Employee retrieved successfully',
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Employee not found',
  })
  async findByEmployeeId(@Param('employeeId') employeeId: string, @GetUser() user: User) {
    return this.employeeService.findByEmployeeId(user.companyId, employeeId);
  }

  @Patch(':id')
  @Roles('company_admin', 'super_admin')
  @ApiOperation({
    summary: 'Update employee',
    description: 'Update an existing employee record',
  })
  @ApiParam({
    name: 'id',
    description: 'Employee UUID',
    type: 'string',
    format: 'uuid',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Employee updated successfully',
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Employee not found',
  })
  @ApiResponse({
    status: HttpStatus.CONFLICT,
    description: 'Employee ID already exists',
  })
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() updateEmployeeDto: UpdateEmployeeDto,
    @GetUser() user: User,
  ) {
    return this.employeeService.update(user.companyId, id, updateEmployeeDto);
  }

  @Delete(':id')
  @Roles('company_admin', 'super_admin')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Delete employee',
    description: 'Delete an employee record (if not referenced in harvest records)',
  })
  @ApiParam({
    name: 'id',
    description: 'Employee UUID',
    type: 'string',
    format: 'uuid',
  })
  @ApiResponse({
    status: HttpStatus.NO_CONTENT,
    description: 'Employee deleted successfully',
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Employee not found',
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'Cannot delete employee because they are referenced in harvest records',
  })
  async remove(@Param('id', ParseUUIDPipe) id: string, @GetUser() user: User) {
    await this.employeeService.remove(user.companyId, id);
  }

  @Patch('bulk-update')
  @Roles('company_admin', 'super_admin')
  @ApiOperation({
    summary: 'Bulk update employees',
    description: 'Update multiple employees at once',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Bulk update completed successfully',
    schema: {
      type: 'object',
      properties: {
        updated: { type: 'number', description: 'Number of employees updated' },
      },
    },
  })
  async bulkUpdate(
    @Body() body: { ids: string[]; updates: Partial<UpdateEmployeeDto> },
    @GetUser() user: User,
  ) {
    return this.employeeService.bulkUpdate(user.companyId, body.ids, body.updates);
  }
}