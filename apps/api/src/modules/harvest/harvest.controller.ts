import { 
  Controller, 
  Post, 
  Get, 
  Patch, 
  Param, 
  Body, 
  Query, 
  UseGuards,
  HttpCode,
  HttpStatus 
} from '@nestjs/common';
import { 
  ApiTags, 
  ApiOperation, 
  ApiResponse, 
  ApiBearerAuth, 
  ApiParam, 
  ApiQuery 
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { TenantAccess } from '../security/guards/tenant.guard';
import { RateLimit, CommonRateLimits } from '../security/guards/rate-limit.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { GetUser } from '../auth/decorators/get-user.decorator';
import { HarvestApplicationService } from './harvest-application.service';
import { CreateHarvestCommand } from './commands/create-harvest.command';
import { ApproveHarvestCommand, RejectHarvestCommand } from './commands/approve-harvest.command';
import { GetPendingApprovalsQuery } from './queries/get-pending-approvals.query';
import { GetHarvestDetailsQuery } from './queries/get-harvest-details.query';
import { UserRole } from '../../types/user-roles.enum';

// DTOs
export class CreateHarvestDto {
  blockId: string;
  harvestDate: Date;
  employees: Array<{
    employeeId: string;
    tbsCount: number;
    tbsWeight: number;
  }>;
  totalTBS: number;
  totalWeight: number;
  notes?: string;
  coordinates?: {
    latitude: number;
    longitude: number;
  };
  deviceId?: string;
  clientTimestamp?: Date;
}

export class ApproveHarvestDto {
  approvalNotes?: string;
  adjustments?: {
    tbsCount?: number;
    tbsWeight?: number;
    reason?: string;
  };
}

export class RejectHarvestDto {
  rejectionReason: string;
  requiredCorrections?: string[];
}

@ApiTags('Harvest Management')
@ApiBearerAuth()
@Controller('harvest')
@UseGuards(JwtAuthGuard, RolesGuard)
export class HarvestController {
  constructor(private readonly harvestService: HarvestApplicationService) {}

  @Post('upload')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ 
    summary: 'Create new harvest',
    description: 'Upload harvest data from mobile app (Mandor only)'
  })
  @ApiResponse({ status: 201, description: 'Harvest created successfully' })
  @ApiResponse({ status: 400, description: 'Invalid harvest data' })
  @ApiResponse({ status: 403, description: 'Insufficient permissions' })
  @Roles(UserRole.MANDOR)
  @TenantAccess({ blockId: 'blockId', allowSuperAdmin: false })
  @RateLimit(CommonRateLimits.API_GENERAL)
  async createHarvest(
    @Body() createHarvestDto: CreateHarvestDto,
    @GetUser() user: any
  ) {
    const command = new CreateHarvestCommand(
      createHarvestDto.blockId,
      user.id,
      createHarvestDto.harvestDate,
      createHarvestDto.employees,
      createHarvestDto.totalTBS,
      createHarvestDto.totalWeight,
      createHarvestDto.notes,
      createHarvestDto.clientTimestamp,
      createHarvestDto.deviceId,
      createHarvestDto.coordinates
    );

    return this.harvestService.createHarvest(command);
  }

  @Get('approvals/pending')
  @ApiOperation({ 
    summary: 'Get pending harvest approvals',
    description: 'Get list of harvests pending approval (Asisten only)'
  })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiQuery({ name: 'companyId', required: false, type: String })
  @ApiQuery({ name: 'estateId', required: false, type: String })
  @ApiQuery({ name: 'divisiId', required: false, type: String })
  @ApiResponse({ status: 200, description: 'Pending approvals retrieved successfully' })
  @Roles(UserRole.ASISTEN, UserRole.MANAGER, UserRole.AREA_MANAGER, UserRole.COMPANY_ADMIN)
  @TenantAccess({ companyId: 'companyId', estateId: 'estateId', divisiId: 'divisiId' })
  @RateLimit(CommonRateLimits.API_GENERAL)
  async getPendingApprovals(
    @GetUser() user: any,
    @Query('page') page: number = 1,
    @Query('limit') limit: number = 20,
    @Query('companyId') companyId?: string,
    @Query('estateId') estateId?: string,
    @Query('divisiId') divisiId?: string
  ) {
    const query = new GetPendingApprovalsQuery(
      user.id,
      companyId,
      estateId,
      divisiId,
      { page: Number(page), limit: Number(limit) }
    );

    return this.harvestService.getPendingApprovals(query);
  }

  @Get(':id')
  @ApiOperation({ 
    summary: 'Get harvest details',
    description: 'Get detailed information about a specific harvest'
  })
  @ApiParam({ name: 'id', description: 'Harvest ID' })
  @ApiResponse({ status: 200, description: 'Harvest details retrieved successfully' })
  @ApiResponse({ status: 404, description: 'Harvest not found' })
  @TenantAccess({ allowSuperAdmin: true })
  @RateLimit(CommonRateLimits.API_GENERAL)
  async getHarvestDetails(
    @Param('id') harvestId: string,
    @GetUser() user: any
  ) {
    const query = new GetHarvestDetailsQuery(harvestId, user.id, true);
    return this.harvestService.getHarvestDetails(query);
  }

  @Patch(':id/approve')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ 
    summary: 'Approve harvest',
    description: 'Approve pending harvest (Asisten only)'
  })
  @ApiParam({ name: 'id', description: 'Harvest ID' })
  @ApiResponse({ status: 200, description: 'Harvest approved successfully' })
  @ApiResponse({ status: 400, description: 'Invalid approval data or harvest cannot be approved' })
  @ApiResponse({ status: 404, description: 'Harvest not found' })
  @Roles(UserRole.ASISTEN)
  @TenantAccess({ allowSuperAdmin: false })
  @RateLimit(CommonRateLimits.API_GENERAL)
  async approveHarvest(
    @Param('id') harvestId: string,
    @Body() approveHarvestDto: ApproveHarvestDto,
    @GetUser() user: any
  ) {
    const command = new ApproveHarvestCommand(
      harvestId,
      user.id,
      approveHarvestDto.approvalNotes,
      approveHarvestDto.adjustments
    );

    return this.harvestService.approveHarvest(command);
  }

  @Patch(':id/reject')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ 
    summary: 'Reject harvest',
    description: 'Reject pending harvest with reason (Asisten only)'
  })
  @ApiParam({ name: 'id', description: 'Harvest ID' })
  @ApiResponse({ status: 200, description: 'Harvest rejected successfully' })
  @ApiResponse({ status: 400, description: 'Invalid rejection data or harvest cannot be rejected' })
  @ApiResponse({ status: 404, description: 'Harvest not found' })
  @Roles(UserRole.ASISTEN)
  @TenantAccess({ allowSuperAdmin: false })
  @RateLimit(CommonRateLimits.API_GENERAL)
  async rejectHarvest(
    @Param('id') harvestId: string,
    @Body() rejectHarvestDto: RejectHarvestDto,
    @GetUser() user: any
  ) {
    const command = new RejectHarvestCommand(
      harvestId,
      user.id,
      rejectHarvestDto.rejectionReason,
      rejectHarvestDto.requiredCorrections
    );

    return this.harvestService.rejectHarvest(command);
  }
}