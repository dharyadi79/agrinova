import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../infrastructure/database/prisma.service';

interface TransactionData {
  company_id: string;
  transaction_no: string;
  amount: number;
  currency: string;
  description: string;
  transaction_type: string;
  payment_method?: string;
  reference_no?: string;
  beneficiary_name?: string;
  bank_account?: string;
  bank_name?: string;
  transaction_date?: string;
  notes?: string;
  tax_amount?: number;
  service_fee?: number;
  net_amount?: number;
}

@Injectable()
export class FinanceService {
  constructor(private prisma: PrismaService) {}

  async createTransaction(data: TransactionData) {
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

    // Parse transaction date or use current time
    const transactionDate = data.transaction_date ? new Date(data.transaction_date) : new Date();

    // Create transaction record using Prisma model
    const transaction = await this.prisma.financeTransaction.create({
      data: {
        companyId: data.company_id,
        transactionNo: data.transaction_no,
        amount: data.amount,
        currency: data.currency,
        description: data.description,
        transactionType: data.transaction_type,
        paymentMethod: data.payment_method || null,
        referenceNo: data.reference_no || null,
        beneficiaryName: data.beneficiary_name || null,
        bankAccount: data.bank_account || null,
        bankName: data.bank_name || null,
        transactionDate: transactionDate,
        notes: data.notes || null,
        taxAmount: data.tax_amount || null,
        serviceFee: data.service_fee || null,
        netAmount: data.net_amount || null
      },
      select: {
        id: true,
        companyId: true,
        transactionNo: true,
        amount: true,
        currency: true,
        description: true,
        transactionType: true,
        paymentMethod: true,
        referenceNo: true,
        beneficiaryName: true,
        bankAccount: true,
        bankName: true,
        transactionDate: true,
        notes: true,
        taxAmount: true,
        serviceFee: true,
        netAmount: true,
        recordedAt: true
      }
    });

    return {
      id: transaction.id,
      company_id: transaction.companyId,
      transaction_no: transaction.transactionNo,
      amount: transaction.amount,
      currency: transaction.currency,
      description: transaction.description,
      transaction_type: transaction.transactionType,
      payment_method: transaction.paymentMethod,
      reference_no: transaction.referenceNo,
      beneficiary_name: transaction.beneficiaryName,
      bank_account: transaction.bankAccount,
      bank_name: transaction.bankName,
      transaction_date: transaction.transactionDate,
      notes: transaction.notes,
      tax_amount: transaction.taxAmount,
      service_fee: transaction.serviceFee,
      net_amount: transaction.netAmount,
      recorded_at: transaction.recordedAt
    };
  }

  async getTransactionHistory(companyId: string, limit: number = 100) {
    const records = await this.prisma.financeTransaction.findMany({
      where: { companyId },
      orderBy: [{ transactionDate: 'desc' }, { recordedAt: 'desc' }],
      take: limit,
      select: {
        id: true,
        companyId: true,
        transactionNo: true,
        amount: true,
        currency: true,
        description: true,
        transactionType: true,
        paymentMethod: true,
        referenceNo: true,
        beneficiaryName: true,
        transactionDate: true,
        recordedAt: true
      }
    });

    return records.map(record => ({
      id: record.id,
      company_id: record.companyId,
      transaction_no: record.transactionNo,
      amount: record.amount,
      currency: record.currency,
      description: record.description,
      transaction_type: record.transactionType,
      payment_method: record.paymentMethod,
      reference_no: record.referenceNo,
      beneficiary_name: record.beneficiaryName,
      transaction_date: record.transactionDate,
      recorded_at: record.recordedAt
    }));
  }

  async getFinanceStats(companyId: string) {
    return this.prisma.$queryRaw`
      SELECT 
        COUNT(*) as total_transactions,
        SUM(CASE WHEN transaction_type = 'PAYMENT' THEN amount ELSE 0 END) as total_payments,
        SUM(CASE WHEN transaction_type = 'INVOICE' THEN amount ELSE 0 END) as total_invoices,
        SUM(CASE WHEN transaction_type = 'REFUND' THEN amount ELSE 0 END) as total_refunds,
        AVG(amount) as average_amount,
        MIN(transaction_date) as earliest_transaction,
        MAX(transaction_date) as latest_transaction
      FROM finance_transactions
      WHERE company_id = ${companyId}
        AND transaction_date >= CURRENT_DATE - INTERVAL '30 days'
    `;
  }
}