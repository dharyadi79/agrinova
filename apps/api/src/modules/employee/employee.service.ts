import { Injectable, NotFoundException, ConflictException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import { CreateEmployeeDto, UpdateEmployeeDto, EmployeeQueryDto } from './dto';
import { Employee, Prisma, EmployeeType } from '@prisma/client';

@Injectable()
export class EmployeeService {
  constructor(private readonly prisma: PrismaService) {}

  async create(companyId: string, createEmployeeDto: CreateEmployeeDto): Promise<Employee> {
    // Check if employee ID already exists in the company
    const existingEmployee = await this.prisma.employee.findFirst({
      where: {
        companyId,
        employeeId: createEmployeeDto.employeeId,
      },
    });

    if (existingEmployee) {
      throw new ConflictException(`Employee with ID ${createEmployeeDto.employeeId} already exists`);
    }

    try {
      const employee = await this.prisma.employee.create({
        data: {
          companyId,
          employeeId: createEmployeeDto.employeeId,
          fullName: createEmployeeDto.fullName,
          position: createEmployeeDto.position,
          department: createEmployeeDto.department,
          phone: createEmployeeDto.phone,
          address: createEmployeeDto.address,
          birthDate: createEmployeeDto.birthDate ? new Date(createEmployeeDto.birthDate) : null,
          hireDate: createEmployeeDto.hireDate ? new Date(createEmployeeDto.hireDate) : null,
          isActive: createEmployeeDto.isActive ?? true,
          employeeType: createEmployeeDto.employeeType ?? EmployeeType.BULANAN,
        },
      });

      return employee;
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError) {
        if (error.code === 'P2002') {
          throw new ConflictException('Employee ID must be unique');
        }
      }
      throw error;
    }
  }

  async findAll(companyId: string, query: EmployeeQueryDto) {
    const { page = 1, limit = 20, search, employeeType, department, position, isActive, sortBy = 'fullName', sortOrder = 'asc' } = query;
    
    const skip = (page - 1) * limit;

    // Build where clause
    const where: Prisma.EmployeeWhereInput = {
      companyId,
      ...(search && {
        OR: [
          { fullName: { contains: search, mode: 'insensitive' } },
          { employeeId: { contains: search, mode: 'insensitive' } },
          { position: { contains: search, mode: 'insensitive' } },
          { department: { contains: search, mode: 'insensitive' } },
        ],
      }),
      ...(employeeType && { employeeType }),
      ...(department && { department: { contains: department, mode: 'insensitive' } }),
      ...(position && { position: { contains: position, mode: 'insensitive' } }),
      ...(isActive !== undefined && { isActive }),
    };

    // Build order by clause
    const orderBy: Prisma.EmployeeOrderByWithRelationInput = {
      [sortBy]: sortOrder,
    };

    try {
      const [employees, total] = await Promise.all([
        this.prisma.employee.findMany({
          where,
          skip,
          take: limit,
          orderBy,
        }),
        this.prisma.employee.count({ where }),
      ]);

      return {
        data: employees,
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit),
        },
      };
    } catch (error) {
      throw new BadRequestException('Failed to fetch employees');
    }
  }

  async findOne(companyId: string, id: string): Promise<Employee> {
    const employee = await this.prisma.employee.findFirst({
      where: {
        id,
        companyId,
      },
    });

    if (!employee) {
      throw new NotFoundException(`Employee with ID ${id} not found`);
    }

    return employee;
  }

  async findByEmployeeId(companyId: string, employeeId: string): Promise<Employee> {
    const employee = await this.prisma.employee.findFirst({
      where: {
        employeeId,
        companyId,
      },
    });

    if (!employee) {
      throw new NotFoundException(`Employee with employee ID ${employeeId} not found`);
    }

    return employee;
  }

  async update(companyId: string, id: string, updateEmployeeDto: UpdateEmployeeDto): Promise<Employee> {
    // Check if employee exists
    const existingEmployee = await this.findOne(companyId, id);

    // Check if trying to update to an employeeId that already exists (if employeeId is being changed)
    if (updateEmployeeDto.employeeId && updateEmployeeDto.employeeId !== existingEmployee.employeeId) {
      const duplicateEmployee = await this.prisma.employee.findFirst({
        where: {
          companyId,
          employeeId: updateEmployeeDto.employeeId,
          NOT: { id },
        },
      });

      if (duplicateEmployee) {
        throw new ConflictException(`Employee with ID ${updateEmployeeDto.employeeId} already exists`);
      }
    }

    try {
      const employee = await this.prisma.employee.update({
        where: {
          id,
          companyId,
        },
        data: {
          ...(updateEmployeeDto.employeeId && { employeeId: updateEmployeeDto.employeeId }),
          ...(updateEmployeeDto.fullName && { fullName: updateEmployeeDto.fullName }),
          ...(updateEmployeeDto.position !== undefined && { position: updateEmployeeDto.position }),
          ...(updateEmployeeDto.department !== undefined && { department: updateEmployeeDto.department }),
          ...(updateEmployeeDto.phone !== undefined && { phone: updateEmployeeDto.phone }),
          ...(updateEmployeeDto.address !== undefined && { address: updateEmployeeDto.address }),
          ...(updateEmployeeDto.birthDate !== undefined && { 
            birthDate: updateEmployeeDto.birthDate ? new Date(updateEmployeeDto.birthDate) : null 
          }),
          ...(updateEmployeeDto.hireDate !== undefined && { 
            hireDate: updateEmployeeDto.hireDate ? new Date(updateEmployeeDto.hireDate) : null 
          }),
          ...(updateEmployeeDto.isActive !== undefined && { isActive: updateEmployeeDto.isActive }),
          ...(updateEmployeeDto.employeeType && { employeeType: updateEmployeeDto.employeeType }),
        },
      });

      return employee;
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError) {
        if (error.code === 'P2002') {
          throw new ConflictException('Employee ID must be unique');
        }
        if (error.code === 'P2025') {
          throw new NotFoundException(`Employee with ID ${id} not found`);
        }
      }
      throw error;
    }
  }

  async remove(companyId: string, id: string): Promise<void> {
    // Check if employee exists
    await this.findOne(companyId, id);

    // Check if employee is referenced in panen records
    const panenReferences = await this.prisma.panenEmployee.count({
      where: {
        employeeId: id,
      },
    });

    if (panenReferences > 0) {
      throw new BadRequestException('Cannot delete employee because they are referenced in harvest records');
    }

    try {
      await this.prisma.employee.delete({
        where: {
          id,
          companyId,
        },
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError) {
        if (error.code === 'P2025') {
          throw new NotFoundException(`Employee with ID ${id} not found`);
        }
      }
      throw error;
    }
  }

  async getEmployeeStatistics(companyId: string) {
    try {
      const [
        totalEmployees,
        activeEmployees,
        inactiveEmployees,
        employeesByType,
        employeesByDepartment,
        recentHires
      ] = await Promise.all([
        this.prisma.employee.count({
          where: { companyId }
        }),
        this.prisma.employee.count({
          where: { companyId, isActive: true }
        }),
        this.prisma.employee.count({
          where: { companyId, isActive: false }
        }),
        this.prisma.employee.groupBy({
          by: ['employeeType'],
          where: { companyId },
          _count: true,
        }),
        this.prisma.employee.groupBy({
          by: ['department'],
          where: { companyId, department: { not: null } },
          _count: true,
        }),
        this.prisma.employee.count({
          where: {
            companyId,
            hireDate: {
              gte: new Date(new Date().setDate(new Date().getDate() - 30)), // Last 30 days
            },
          },
        }),
      ]);

      return {
        total: totalEmployees,
        active: activeEmployees,
        inactive: inactiveEmployees,
        recentHires,
        byType: employeesByType.reduce((acc, item) => {
          acc[item.employeeType] = item._count;
          return acc;
        }, {} as Record<string, number>),
        byDepartment: employeesByDepartment.reduce((acc, item) => {
          if (item.department) {
            acc[item.department] = item._count;
          }
          return acc;
        }, {} as Record<string, number>),
      };
    } catch (error) {
      throw new BadRequestException('Failed to fetch employee statistics');
    }
  }

  async bulkUpdate(companyId: string, ids: string[], updates: Partial<UpdateEmployeeDto>): Promise<{ updated: number }> {
    try {
      const result = await this.prisma.employee.updateMany({
        where: {
          id: { in: ids },
          companyId,
        },
        data: {
          ...(updates.isActive !== undefined && { isActive: updates.isActive }),
          ...(updates.employeeType && { employeeType: updates.employeeType }),
          ...(updates.department !== undefined && { department: updates.department }),
          ...(updates.position !== undefined && { position: updates.position }),
        },
      });

      return { updated: result.count };
    } catch (error) {
      throw new BadRequestException('Failed to bulk update employees');
    }
  }
}