import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import { SyncStatus, EmployeeType } from '@prisma/client';

interface EmployeeData {
  company_id: string;
  divisi_id?: string;
  employee_no: string;
  name: string;
  position: string;
  email?: string;
  phone?: string;
  employee_type: string;
  department?: string;
  work_location?: string;
  hire_date?: string;
  status: string;
  supervisor_no?: string;
  basic_salary?: number;
  id_card_no?: string;
  address?: string;
  date_of_birth?: string;
  gender?: string;
  emergency_contact_name?: string;
  emergency_contact_phone?: string;
  notes?: string;
}

@Injectable()
export class HrisService {
  constructor(private prisma: PrismaService) {}

  // Mapping function from HRIS to internal Employee
  private mapHrisToEmployee(hrisEmployee: any) {
    // Map employee type from string to enum
    const getEmployeeType = (type: string): EmployeeType => {
      const typeMap: Record<string, EmployeeType> = {
        'BULANAN': EmployeeType.BULANAN,
        'KHT': EmployeeType.KHT,
        'BORONGAN': EmployeeType.BORONGAN,
        'KHL': EmployeeType.KHL
      };
      return typeMap[type.toUpperCase()] || EmployeeType.BULANAN;
    };

    return {
      companyId: hrisEmployee.companyId,
      employeeId: hrisEmployee.employeeNo, // Map employeeNo to employeeId
      fullName: hrisEmployee.name,
      position: hrisEmployee.position,
      department: hrisEmployee.department,
      phone: hrisEmployee.phone,
      address: hrisEmployee.address,
      birthDate: hrisEmployee.dateOfBirth,
      hireDate: hrisEmployee.hireDate,
      isActive: hrisEmployee.status.toLowerCase() === 'active',
      employeeType: getEmployeeType(hrisEmployee.employeeType),
      syncStatus: SyncStatus.SYNCED,
      syncedAt: new Date()
    };
  }

  async processEmployee(data: EmployeeData) {
    // Validate company exists and is active
    const company = await this.prisma.company.findFirst({
      where: { 
        id: data.company_id,
        isActive: true 
      }
    });

    if (!company) {
      throw new Error(`Company not found or inactive: ${data.company_id}`);
    }

    // Validate divisi if provided
    if (data.divisi_id) {
      const divisi = await this.prisma.divisi.findFirst({
        where: {
          id: data.divisi_id,
          isActive: true,
          estate: {
            companyId: data.company_id
          }
        }
      });

      if (!divisi) {
        throw new Error(`Divisi not found or inactive: ${data.divisi_id} in company ${data.company_id}`);
      }
    }

    // Parse dates
    const hireDate = data.hire_date ? new Date(data.hire_date) : null;
    const dateOfBirth = data.date_of_birth ? new Date(data.date_of_birth) : null;

    // Use upsert to create or update employee
    const employee = await this.prisma.hrisEmployee.upsert({
      where: {
        companyId_employeeNo: {
          companyId: data.company_id,
          employeeNo: data.employee_no
        }
      },
      update: {
        divisiId: data.divisi_id || null,
        name: data.name,
        position: data.position,
        email: data.email || null,
        phone: data.phone || null,
        employeeType: data.employee_type,
        department: data.department || null,
        workLocation: data.work_location || null,
        hireDate: hireDate,
        status: data.status,
        supervisorNo: data.supervisor_no || null,
        basicSalary: data.basic_salary || null,
        idCardNo: data.id_card_no || null,
        address: data.address || null,
        dateOfBirth: dateOfBirth,
        gender: data.gender || null,
        emergencyContactName: data.emergency_contact_name || null,
        emergencyContactPhone: data.emergency_contact_phone || null,
        notes: data.notes || null
      },
      create: {
        companyId: data.company_id,
        divisiId: data.divisi_id || null,
        employeeNo: data.employee_no,
        name: data.name,
        position: data.position,
        email: data.email || null,
        phone: data.phone || null,
        employeeType: data.employee_type,
        department: data.department || null,
        workLocation: data.work_location || null,
        hireDate: hireDate,
        status: data.status,
        supervisorNo: data.supervisor_no || null,
        basicSalary: data.basic_salary || null,
        idCardNo: data.id_card_no || null,
        address: data.address || null,
        dateOfBirth: dateOfBirth,
        gender: data.gender || null,
        emergencyContactName: data.emergency_contact_name || null,
        emergencyContactPhone: data.emergency_contact_phone || null,
        notes: data.notes || null
      },
      select: {
        id: true,
        companyId: true,
        divisiId: true,
        employeeNo: true,
        name: true,
        position: true,
        email: true,
        phone: true,
        employeeType: true,
        department: true,
        workLocation: true,
        hireDate: true,
        status: true,
        supervisorNo: true,
        basicSalary: true,
        recordedAt: true
      }
    });

    return {
      id: employee.id,
      company_id: employee.companyId,
      divisi_id: employee.divisiId,
      employee_no: employee.employeeNo,
      name: employee.name,
      position: employee.position,
      email: employee.email,
      phone: employee.phone,
      employee_type: employee.employeeType,
      department: employee.department,
      work_location: employee.workLocation,
      hire_date: employee.hireDate,
      status: employee.status,
      supervisor_no: employee.supervisorNo,
      basic_salary: employee.basicSalary,
      recorded_at: employee.recordedAt
    };
  }

  async getEmployeeHistory(companyId: string, limit: number = 100) {
    const records = await this.prisma.hrisEmployee.findMany({
      where: { companyId },
      orderBy: { recordedAt: 'desc' },
      take: limit,
      select: {
        id: true,
        companyId: true,
        employeeNo: true,
        name: true,
        position: true,
        employeeType: true,
        department: true,
        workLocation: true,
        status: true,
        hireDate: true,
        recordedAt: true
      }
    });

    return records.map(record => ({
      id: record.id,
      company_id: record.companyId,
      employee_no: record.employeeNo,
      name: record.name,
      position: record.position,
      employee_type: record.employeeType,
      department: record.department,
      work_location: record.workLocation,
      status: record.status,
      hire_date: record.hireDate,
      recorded_at: record.recordedAt
    }));
  }

  async getEmployeeById(companyId: string, employeeNo: string) {
    const employee = await this.prisma.$queryRaw`
      SELECT * FROM hris_employees
      WHERE company_id = ${companyId} AND employee_no = ${employeeNo}
    `;

    return Array.isArray(employee) ? employee[0] : employee;
  }

  async getHrisStats(companyId: string) {
    return this.prisma.$queryRaw`
      SELECT 
        COUNT(*) as total_employees,
        COUNT(CASE WHEN status = 'ACTIVE' THEN 1 END) as active_employees,
        COUNT(CASE WHEN status = 'INACTIVE' THEN 1 END) as inactive_employees,
        COUNT(CASE WHEN employee_type = 'PERMANENT' THEN 1 END) as permanent_employees,
        COUNT(CASE WHEN employee_type = 'CONTRACT' THEN 1 END) as contract_employees,
        COUNT(CASE WHEN employee_type = 'DAILY' THEN 1 END) as daily_employees,
        COUNT(CASE WHEN employee_type = 'SEASONAL' THEN 1 END) as seasonal_employees,
        AVG(basic_salary) as average_salary,
        MIN(hire_date) as earliest_hire_date,
        MAX(hire_date) as latest_hire_date
      FROM hris_employees
      WHERE company_id = ${companyId}
    `;
  }

  // Sync HRIS Employee to internal Employee table
  async syncToEmployee(companyId: string, employeeNo: string) {
    // Get HRIS employee data
    const hrisEmployee = await this.prisma.hrisEmployee.findFirst({
      where: {
        companyId,
        employeeNo
      }
    });

    if (!hrisEmployee) {
      throw new Error(`HRIS Employee not found: ${employeeNo} in company ${companyId}`);
    }

    // Map HRIS data to Employee format
    const employeeData = this.mapHrisToEmployee(hrisEmployee);

    // Upsert to Employee table
    const syncedEmployee = await this.prisma.employee.upsert({
      where: {
        employeeId: employeeData.employeeId
      },
      update: {
        ...employeeData,
        updatedAt: new Date(),
        updatedBy: 'hris-sync'
      },
      create: {
        ...employeeData,
        createdBy: 'hris-sync',
        updatedBy: 'hris-sync'
      }
    });

    return {
      success: true,
      hris_employee_id: hrisEmployee.id,
      employee_id: syncedEmployee.id,
      employee_no: employeeNo,
      sync_status: 'SYNCED',
      synced_at: new Date()
    };
  }

  // Batch sync all employees from HRIS to Employee table
  async syncAllEmployees(companyId: string) {
    const hrisEmployees = await this.prisma.hrisEmployee.findMany({
      where: { companyId },
      orderBy: { employeeNo: 'asc' }
    });

    const results = [];
    let successCount = 0;
    let errorCount = 0;

    for (const hrisEmployee of hrisEmployees) {
      try {
        const result = await this.syncToEmployee(companyId, hrisEmployee.employeeNo);
        results.push(result);
        successCount++;
      } catch (error) {
        results.push({
          success: false,
          employee_no: hrisEmployee.employeeNo,
          error: error.message,
          sync_status: 'FAILED'
        });
        errorCount++;
      }
    }

    return {
      total_processed: hrisEmployees.length,
      success_count: successCount,
      error_count: errorCount,
      results
    };
  }

  // Get sync status comparison between HRIS and Employee tables
  async getSyncStatus(companyId: string) {
    const [hrisCount, employeeCount, syncStats] = await Promise.all([
      this.prisma.hrisEmployee.count({ where: { companyId } }),
      this.prisma.employee.count({ where: { companyId } }),
      this.prisma.$queryRaw`
        SELECT 
          h.employee_no,
          h.name as hris_name,
          h.status as hris_status,
          h.updated_at as hris_updated,
          e.full_name as employee_name,
          e.is_active as employee_active,
          e.synced_at as last_synced,
          CASE 
            WHEN e.employee_id IS NULL THEN 'NOT_SYNCED'
            WHEN h.updated_at > COALESCE(e.synced_at, e.updated_at) THEN 'OUTDATED'
            ELSE 'SYNCED'
          END as sync_status
        FROM hris_employees h
        LEFT JOIN employees e ON h.employee_no = e.employee_id
        WHERE h.company_id = ${companyId}
        ORDER BY h.employee_no
      `
    ]);

    return {
      hris_employee_count: hrisCount,
      internal_employee_count: employeeCount,
      sync_details: syncStats
    };
  }

  async getEmployeesByDepartment(companyId: string, department?: string) {
    if (department) {
      return this.prisma.$queryRaw`
        SELECT employee_no, name, position, status, hire_date
        FROM hris_employees
        WHERE company_id = ${companyId} AND department = ${department}
        ORDER BY name
      `;
    } else {
      return this.prisma.$queryRaw`
        SELECT department, COUNT(*) as employee_count
        FROM hris_employees
        WHERE company_id = ${companyId}
        GROUP BY department
        ORDER BY employee_count DESC
      `;
    }
  }
}