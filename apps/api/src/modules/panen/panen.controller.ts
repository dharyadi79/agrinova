import {
  Controller,
  Post,
  Get,
  Patch,
  Param,
  Body,
  Query,
  UseGuards,
  Request,
  HttpStatus,
  HttpCode,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiBody,
  ApiParam,
  ApiQuery,
} from '@nestjs/swagger';
import { PanenService } from '../../domains/panen/usecases/panen.service';
import { PanenUploadDto, PanenResponseDto } from '../../dto/panen.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';

@ApiTags('Panen')
@Controller('panen')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class PanenController {
  constructor(private readonly panenService: PanenService) {}

  @Post('upload')
  @HttpCode(HttpStatus.CREATED)
  @UseGuards(RolesGuard)
  @Roles('mandor')
  @ApiOperation({
    summary: 'Upload panen data from mobile app',
    description: 'Allows Mandor to upload harvest data from mobile app (offline-first)',
  })
  @ApiBody({
    type: PanenUploadDto,
    description: 'Panen upload data including employees and harvest details',
  })
  @ApiResponse({
    status: 201,
    description: 'Panen data uploaded successfully',
    type: PanenResponseDto,
  })
  @ApiResponse({
    status: 400,
    description: 'Bad request - validation failed',
    schema: {
      example: {
        statusCode: 400,
        message: 'Validation failed',
        error: 'Bad Request',
        details: ['weight must be positive', 'harvestDate cannot be in the future'],
      },
    },
  })
  @ApiResponse({
    status: 401,
    description: 'Unauthorized - invalid or missing JWT token',
  })
  @ApiResponse({
    status: 403,
    description: 'Forbidden - user is not a MANDOR',
  })
  @ApiResponse({
    status: 409,
    description: 'Conflict - panen already exists for this block and date',
  })
  async uploadPanen(
    @Body() panenUploadDto: PanenUploadDto,
    @Request() req: any,
  ): Promise<PanenResponseDto> {
    const userId = req.user.sub; // From JWT payload
    return this.panenService.uploadPanen(panenUploadDto, userId);
  }

  @Get(':id')
  @ApiOperation({
    summary: 'Get panen by ID',
    description: 'Retrieve detailed panen information by ID',
  })
  @ApiParam({
    name: 'id',
    description: 'Panen UUID',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  @ApiResponse({
    status: 200,
    description: 'Panen found',
    type: PanenResponseDto,
  })
  @ApiResponse({
    status: 404,
    description: 'Panen not found',
  })
  async getPanenById(@Param('id') id: string): Promise<PanenResponseDto> {
    return this.panenService.getPanenById(id);
  }

  @Get('mandor/:mandorId')
  @ApiOperation({
    summary: 'Get panen by Mandor',
    description: 'Retrieve panen list for specific Mandor with pagination',
  })
  @ApiParam({
    name: 'mandorId',
    description: 'Mandor user UUID',
  })
  @ApiQuery({
    name: 'page',
    required: false,
    description: 'Page number (default: 1)',
    example: 1,
  })
  @ApiQuery({
    name: 'limit',
    required: false,
    description: 'Items per page (default: 20)',
    example: 20,
  })
  @ApiResponse({
    status: 200,
    description: 'Panen list retrieved',
    type: [PanenResponseDto],
  })
  async getPanenByMandor(
    @Param('mandorId') mandorId: string,
    @Query('page') page = 1,
    @Query('limit') limit = 20,
  ): Promise<PanenResponseDto[]> {
    return this.panenService.getPanenByMandor(mandorId, Number(page), Number(limit));
  }

  @Get('approvals/pending')
  @UseGuards(RolesGuard)
  @Roles('asisten', 'manager', 'area_manager')
  @ApiOperation({
    summary: 'Get pending approvals',
    description: 'Retrieve panen list waiting for approval (ASISTEN only)',
  })
  @ApiQuery({
    name: 'page',
    required: false,
    description: 'Page number (default: 1)',
    example: 1,
  })
  @ApiQuery({
    name: 'limit',
    required: false,
    description: 'Items per page (default: 20)',
    example: 20,
  })
  @ApiResponse({
    status: 200,
    description: 'Pending approvals retrieved',
    type: [PanenResponseDto],
  })
  async getPendingApprovals(
    @Query('page') page = 1,
    @Query('limit') limit = 20,
  ): Promise<PanenResponseDto[]> {
    return this.panenService.getPendingApprovals(Number(page), Number(limit));
  }

  @Patch(':id/approve')
  @UseGuards(RolesGuard)
  @Roles('asisten')
  @ApiOperation({
    summary: 'Approve panen',
    description: 'Approve panen data (ASISTEN only)',
  })
  @ApiParam({
    name: 'id',
    description: 'Panen UUID to approve',
  })
  @ApiResponse({
    status: 200,
    description: 'Panen approved successfully',
    type: PanenResponseDto,
  })
  @ApiResponse({
    status: 400,
    description: 'Bad request - cannot approve this panen',
  })
  @ApiResponse({
    status: 403,
    description: 'Forbidden - user is not an ASISTEN',
  })
  @ApiResponse({
    status: 404,
    description: 'Panen not found',
  })
  async approvePanen(
    @Param('id') id: string,
    @Request() req: any,
  ): Promise<PanenResponseDto> {
    const userId = req.user.sub;
    return this.panenService.approvePanen(id, userId);
  }

  @Patch(':id/reject')
  @UseGuards(RolesGuard)
  @Roles('asisten')
  @ApiOperation({
    summary: 'Reject panen',
    description: 'Reject panen data with reason (ASISTEN only)',
  })
  @ApiParam({
    name: 'id',
    description: 'Panen UUID to reject',
  })
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        rejectionReason: {
          type: 'string',
          description: 'Reason for rejection',
          example: 'Data tidak sesuai dengan kondisi lapangan',
        },
      },
      required: ['rejectionReason'],
    },
  })
  @ApiResponse({
    status: 200,
    description: 'Panen rejected successfully',
    type: PanenResponseDto,
  })
  @ApiResponse({
    status: 400,
    description: 'Bad request - cannot reject this panen or missing rejection reason',
  })
  @ApiResponse({
    status: 403,
    description: 'Forbidden - user is not an ASISTEN',
  })
  @ApiResponse({
    status: 404,
    description: 'Panen not found',
  })
  async rejectPanen(
    @Param('id') id: string,
    @Body('rejectionReason') rejectionReason: string,
    @Request() req: any,
  ): Promise<PanenResponseDto> {
    const userId = req.user.sub;
    return this.panenService.rejectPanen(id, userId, rejectionReason);
  }
}