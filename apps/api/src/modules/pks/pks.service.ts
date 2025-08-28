import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../infrastructure/database/prisma.service';

interface TimbangData {
  company_id: string;
  truck_no: string;
  weight: number;
  driver_name?: string;
  batch_no?: string;
  notes?: string;
}

interface GradingData {
  company_id: string;
  batch_no: string;
  grade: string;
  netto: number;
  moisture_content?: number;
  oil_content?: number;
  ffa_content?: number;
  dirt_content?: number;
  inspector_name?: string;
  quality_notes?: string;
}

@Injectable()
export class PksService {
  constructor(private prisma: PrismaService) {}

  async recordTimbang(data: TimbangData) {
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

    // Create weighing record using Prisma model
    const timbangRecord = await this.prisma.pksTimbanganLog.create({
      data: {
        companyId: data.company_id,
        truckNo: data.truck_no,
        weight: data.weight,
        driverName: data.driver_name || null,
        batchNo: data.batch_no || null,
        notes: data.notes || null
      },
      select: {
        id: true,
        companyId: true,
        truckNo: true,
        weight: true,
        driverName: true,
        batchNo: true,
        notes: true,
        recordedAt: true
      }
    });

    return {
      id: timbangRecord.id,
      company_id: timbangRecord.companyId,
      truck_no: timbangRecord.truckNo,
      weight: timbangRecord.weight,
      driver_name: timbangRecord.driverName,
      batch_no: timbangRecord.batchNo,
      notes: timbangRecord.notes,
      recorded_at: timbangRecord.recordedAt
    };
  }

  async recordGrading(data: GradingData) {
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

    // Create grading record using Prisma model
    const gradingRecord = await this.prisma.pksGradingLog.create({
      data: {
        companyId: data.company_id,
        batchNo: data.batch_no,
        grade: data.grade,
        netto: data.netto,
        moistureContent: data.moisture_content || null,
        oilContent: data.oil_content || null,
        ffaContent: data.ffa_content || null,
        dirtContent: data.dirt_content || null,
        inspectorName: data.inspector_name || null,
        qualityNotes: data.quality_notes || null
      },
      select: {
        id: true,
        companyId: true,
        batchNo: true,
        grade: true,
        netto: true,
        moistureContent: true,
        oilContent: true,
        ffaContent: true,
        dirtContent: true,
        inspectorName: true,
        qualityNotes: true,
        recordedAt: true
      }
    });

    return {
      id: gradingRecord.id,
      company_id: gradingRecord.companyId,
      batch_no: gradingRecord.batchNo,
      grade: gradingRecord.grade,
      netto: gradingRecord.netto,
      moisture_content: gradingRecord.moistureContent,
      oil_content: gradingRecord.oilContent,
      ffa_content: gradingRecord.ffaContent,
      dirt_content: gradingRecord.dirtContent,
      inspector_name: gradingRecord.inspectorName,
      quality_notes: gradingRecord.qualityNotes,
      recorded_at: gradingRecord.recordedAt
    };
  }

  async getTimbangHistory(companyId: string, limit: number = 100) {
    const records = await this.prisma.pksTimbanganLog.findMany({
      where: { companyId },
      orderBy: { recordedAt: 'desc' },
      take: limit,
      select: {
        id: true,
        companyId: true,
        truckNo: true,
        weight: true,
        driverName: true,
        batchNo: true,
        notes: true,
        recordedAt: true
      }
    });

    return records.map(record => ({
      id: record.id,
      company_id: record.companyId,
      truck_no: record.truckNo,
      weight: record.weight,
      driver_name: record.driverName,
      batch_no: record.batchNo,
      notes: record.notes,
      recorded_at: record.recordedAt
    }));
  }

  async getGradingHistory(companyId: string, limit: number = 100) {
    const records = await this.prisma.pksGradingLog.findMany({
      where: { companyId },
      orderBy: { recordedAt: 'desc' },
      take: limit,
      select: {
        id: true,
        companyId: true,
        batchNo: true,
        grade: true,
        netto: true,
        moistureContent: true,
        oilContent: true,
        ffaContent: true,
        dirtContent: true,
        inspectorName: true,
        qualityNotes: true,
        recordedAt: true
      }
    });

    return records.map(record => ({
      id: record.id,
      company_id: record.companyId,
      batch_no: record.batchNo,
      grade: record.grade,
      netto: record.netto,
      moisture_content: record.moistureContent,
      oil_content: record.oilContent,
      ffa_content: record.ffaContent,
      dirt_content: record.dirtContent,
      inspector_name: record.inspectorName,
      quality_notes: record.qualityNotes,
      recorded_at: record.recordedAt
    }));
  }

  async getCompanyStats(companyId: string) {
    const timbangStats = await this.prisma.$queryRaw`
      SELECT 
        COUNT(*) as total_records,
        AVG(weight) as average_weight,
        SUM(weight) as total_weight,
        MIN(recorded_at) as first_record,
        MAX(recorded_at) as latest_record
      FROM pks_timbang_logs
      WHERE company_id = ${companyId}
        AND recorded_at >= CURRENT_DATE - INTERVAL '30 days'
    `;

    const gradingStats = await this.prisma.$queryRaw`
      SELECT 
        COUNT(*) as total_records,
        AVG(netto) as average_netto,
        SUM(netto) as total_netto,
        COUNT(CASE WHEN grade = 'A' THEN 1 END) as grade_a_count,
        COUNT(CASE WHEN grade = 'B' THEN 1 END) as grade_b_count,
        COUNT(CASE WHEN grade = 'C' THEN 1 END) as grade_c_count,
        COUNT(CASE WHEN grade = 'D' THEN 1 END) as grade_d_count
      FROM pks_grading_logs
      WHERE company_id = ${companyId}
        AND recorded_at >= CURRENT_DATE - INTERVAL '30 days'
    `;

    return {
      timbang: Array.isArray(timbangStats) ? timbangStats[0] : timbangStats,
      grading: Array.isArray(gradingStats) ? gradingStats[0] : gradingStats
    };
  }
}