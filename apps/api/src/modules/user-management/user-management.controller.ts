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
  HttpStatus,
  Logger,
  BadRequestException,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags, ApiOperation, ApiResponse, ApiQuery } from '@nestjs/swagger';
import { UserManagementService } from './user-management.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { GetUser } from '../auth/decorators/get-user.decorator';
import { UserRole } from '../../types/user-roles.enum';
import { CreateUserDto, UpdateUserDto, UserQueryDto, BulkUserActionDto } from './dto';

@ApiTags('User Management')
@Controller('users')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
export class UserManagementController {
  private readonly logger = new Logger(UserManagementController.name);

  constructor(private readonly userManagementService: UserManagementService) {}

  @Get()
  @ApiOperation({ summary: 'Get users with filtering and pagination' })
  @ApiResponse({ status: 200, description: 'Users retrieved successfully' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiQuery({ name: 'search', required: false, type: String })
  @ApiQuery({ name: 'role', required: false, enum: UserRole })
  @ApiQuery({ name: 'estate', required: false, type: String })
  @ApiQuery({ name: 'division', required: false, type: String })
  @ApiQuery({ name: 'status', required: false, type: String })
  @ApiQuery({ name: 'assignmentType', required: false, type: String })
  @Roles(
    UserRole.SUPER_ADMIN,
    UserRole.AREA_MANAGER,
    UserRole.COMPANY_ADMIN,
    UserRole.MANAGER
  )
  async getUsers(@Query() query: UserQueryDto, @GetUser() currentUser: any) {
    return this.userManagementService.getUsers(currentUser, query);
  }

  @Get('statistics')
  @ApiOperation({ summary: 'Get user statistics' })
  @ApiResponse({ status: 200, description: 'User statistics retrieved successfully' })
  @Roles(
    UserRole.SUPER_ADMIN,
    UserRole.AREA_MANAGER,
    UserRole.COMPANY_ADMIN,
    UserRole.MANAGER
  )
  async getUserStatistics(@GetUser() currentUser: any) {
    return this.userManagementService.getUserStatistics(currentUser);
  }

  @Get('manageable-roles')
  @ApiOperation({ summary: 'Get roles that current user can manage' })
  @ApiResponse({ status: 200, description: 'Manageable roles retrieved successfully' })
  @Roles(
    UserRole.SUPER_ADMIN,
    UserRole.AREA_MANAGER,
    UserRole.COMPANY_ADMIN,
    UserRole.MANAGER
  )
  async getManageableRoles(@GetUser() currentUser: any) {
    return this.userManagementService.getManageableRoles(currentUser);
  }

  @Get('accessible-companies')
  @ApiOperation({ summary: 'Get companies accessible by current user' })
  @ApiResponse({ status: 200, description: 'Accessible companies retrieved successfully' })
  @Roles(
    UserRole.SUPER_ADMIN,
    UserRole.AREA_MANAGER,
    UserRole.COMPANY_ADMIN
  )
  async getAccessibleCompanies(@GetUser() currentUser: any) {
    return this.userManagementService.getAccessibleCompanies(currentUser);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get user by ID' })
  @ApiResponse({ status: 200, description: 'User retrieved successfully' })
  @Roles(
    UserRole.SUPER_ADMIN,
    UserRole.AREA_MANAGER,
    UserRole.COMPANY_ADMIN,
    UserRole.MANAGER
  )
  async getUser(@Param('id', ParseUUIDPipe) id: string, @GetUser() currentUser: any) {
    return this.userManagementService.getUser(currentUser, id);
  }

  @Post()
  @ApiOperation({ summary: 'Create new user' })
  @ApiResponse({ status: 201, description: 'User created successfully' })
  @Roles(
    UserRole.SUPER_ADMIN,
    UserRole.AREA_MANAGER,
    UserRole.COMPANY_ADMIN,
    UserRole.MANAGER
  )
  async createUser(@Body() createUserDto: CreateUserDto, @GetUser() currentUser: any) {
    return this.userManagementService.createUser(currentUser, createUserDto);
  }

  @Put(':id')
  @ApiOperation({ summary: 'Update user' })
  @ApiResponse({ status: 200, description: 'User updated successfully' })
  @Roles(
    UserRole.SUPER_ADMIN,
    UserRole.AREA_MANAGER,
    UserRole.COMPANY_ADMIN,
    UserRole.MANAGER
  )
  async updateUser(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() updateUserDto: UpdateUserDto,
    @GetUser() currentUser: any
  ) {
    return this.userManagementService.updateUser(currentUser, id, updateUserDto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete user' })
  @ApiResponse({ status: 200, description: 'User deleted successfully' })
  @Roles(
    UserRole.SUPER_ADMIN,
    UserRole.AREA_MANAGER,
    UserRole.COMPANY_ADMIN,
    UserRole.MANAGER
  )
  async deleteUser(@Param('id', ParseUUIDPipe) id: string, @GetUser() currentUser: any) {
    return this.userManagementService.deleteUser(currentUser, id);
  }

  @Post('bulk-action')
  @ApiOperation({ summary: 'Perform bulk action on users' })
  @ApiResponse({ status: 200, description: 'Bulk action completed successfully' })
  @Roles(
    UserRole.SUPER_ADMIN,
    UserRole.AREA_MANAGER,
    UserRole.COMPANY_ADMIN,
    UserRole.MANAGER
  )
  async bulkAction(@Body() bulkActionDto: BulkUserActionDto, @GetUser() currentUser: any) {
    return this.userManagementService.bulkAction(currentUser, bulkActionDto);
  }

  @Get('companies/:companyId/estates')
  @ApiOperation({ summary: 'Get estates for a company' })
  @ApiResponse({ status: 200, description: 'Estates retrieved successfully' })
  @Roles(
    UserRole.SUPER_ADMIN,
    UserRole.AREA_MANAGER,
    UserRole.COMPANY_ADMIN,
    UserRole.MANAGER
  )
  async getCompanyEstates(
    @Param('companyId', ParseUUIDPipe) companyId: string,
    @GetUser() currentUser: any
  ) {
    return this.userManagementService.getCompanyEstates(currentUser, companyId);
  }

  @Get('estates/:estateId/divisions')
  @ApiOperation({ summary: 'Get divisions for an estate' })
  @ApiResponse({ status: 200, description: 'Divisions retrieved successfully' })
  @Roles(
    UserRole.SUPER_ADMIN,
    UserRole.AREA_MANAGER,
    UserRole.COMPANY_ADMIN,
    UserRole.MANAGER
  )
  async getEstateDivisions(
    @Param('estateId', ParseUUIDPipe) estateId: string,
    @GetUser() currentUser: any
  ) {
    return this.userManagementService.getEstateDivisions(currentUser, estateId);
  }

}