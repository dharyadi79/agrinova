import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  Request,
  ParseUUIDPipe,
  Logger,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { EstateService } from './estate.service';
import { CreateEstateDto } from './dto/create-estate.dto';
import { UpdateEstateDto } from './dto/update-estate.dto';
import { EstateQueryDto } from './dto/estate-query.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { UserRole } from '../../types/user-roles.enum';

@ApiTags('Estates')
@Controller('estates')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
export class EstateController {
  private readonly logger = new Logger(EstateController.name);

  constructor(private readonly estateService: EstateService) {}

  @Get()
  @ApiOperation({ summary: 'Get all estates' })
  @ApiResponse({ status: 200, description: 'Estates retrieved successfully' })
  @Roles(UserRole.SUPER_ADMIN, UserRole.AREA_MANAGER, UserRole.COMPANY_ADMIN, UserRole.MANAGER)
  async findAll(@Query() query: EstateQueryDto) {
    try {
      const result = await this.estateService.findAll(query);
      return {
        success: true,
        data: result.data,
        meta: result.pagination,
        message: 'Estates retrieved successfully',
      };
    } catch (error) {
      this.logger.error(`Failed to retrieve estates: ${error.message}`);
      throw error;
    }
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get estate by ID' })
  @ApiResponse({ status: 200, description: 'Estate retrieved successfully' })
  @Roles(UserRole.SUPER_ADMIN, UserRole.AREA_MANAGER, UserRole.COMPANY_ADMIN, UserRole.MANAGER)
  async findOne(@Param('id', ParseUUIDPipe) id: string, @Request() req: any) {
    try {
      const hasAccess = await this.estateService.validateEstateAccess(
        req.user.id,
        id,
        req.user.role,
      );

      if (!hasAccess) {
        throw new Error('You do not have access to this estate');
      }

      const estate = await this.estateService.findOne(id, true);
      return {
        success: true,
        data: estate,
        message: 'Estate retrieved successfully',
      };
    } catch (error) {
      this.logger.error(`Failed to retrieve estate ${id}: ${error.message}`);
      throw error;
    }
  }

  @Get(':id/stats')
  @ApiOperation({ summary: 'Get estate statistics' })
  @ApiResponse({ status: 200, description: 'Estate statistics retrieved successfully' })
  @Roles(UserRole.SUPER_ADMIN, UserRole.AREA_MANAGER, UserRole.COMPANY_ADMIN, UserRole.MANAGER)
  async getStats(@Param('id', ParseUUIDPipe) id: string, @Request() req: any) {
    try {
      const hasAccess = await this.estateService.validateEstateAccess(
        req.user.id,
        id,
        req.user.role,
      );

      if (!hasAccess) {
        throw new Error('You do not have access to this estate');
      }

      const stats = await this.estateService.getEstateStats(id);
      return {
        success: true,
        data: stats,
        message: 'Estate statistics retrieved successfully',
      };
    } catch (error) {
      this.logger.error(`Failed to retrieve estate stats for ${id}: ${error.message}`);
      throw error;
    }
  }

  @Post()
  @ApiOperation({ summary: 'Create new estate' })
  @ApiResponse({ status: 201, description: 'Estate created successfully' })
  @Roles(UserRole.SUPER_ADMIN, UserRole.COMPANY_ADMIN)
  async create(@Body() createEstateDto: CreateEstateDto, @Request() req: any) {
    try {
      // For company admin, ensure they can only create estates in their company
      if (req.user.role === UserRole.COMPANY_ADMIN && req.user.companyId !== createEstateDto.companyId) {
        throw new Error('You can only create estates in your own company');
      }

      const estate = await this.estateService.create(createEstateDto, req.user.id);
      return {
        success: true,
        data: estate,
        message: 'Estate created successfully',
      };
    } catch (error) {
      this.logger.error(`Failed to create estate: ${error.message}`);
      throw error;
    }
  }

  @Put(':id')
  @ApiOperation({ summary: 'Update estate' })
  @ApiResponse({ status: 200, description: 'Estate updated successfully' })
  @Roles(UserRole.SUPER_ADMIN, UserRole.COMPANY_ADMIN)
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() updateEstateDto: UpdateEstateDto,
    @Request() req: any,
  ) {
    try {
      const hasAccess = await this.estateService.validateEstateAccess(
        req.user.id,
        id,
        req.user.role,
      );

      if (!hasAccess) {
        throw new Error('You do not have access to this estate');
      }

      const estate = await this.estateService.update(id, updateEstateDto, req.user.id);
      return {
        success: true,
        data: estate,
        message: 'Estate updated successfully',
      };
    } catch (error) {
      this.logger.error(`Failed to update estate ${id}: ${error.message}`);
      throw error;
    }
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete estate' })
  @ApiResponse({ status: 200, description: 'Estate deleted successfully' })
  @Roles(UserRole.SUPER_ADMIN, UserRole.COMPANY_ADMIN)
  async remove(@Param('id', ParseUUIDPipe) id: string, @Request() req: any) {
    try {
      const hasAccess = await this.estateService.validateEstateAccess(
        req.user.id,
        id,
        req.user.role,
      );

      if (!hasAccess) {
        throw new Error('You do not have access to this estate');
      }

      const result = await this.estateService.remove(id, req.user.id);
      return {
        success: true,
        data: result,
        message: result.message,
      };
    } catch (error) {
      this.logger.error(`Failed to delete estate ${id}: ${error.message}`);
      throw error;
    }
  }
}