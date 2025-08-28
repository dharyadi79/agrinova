import { IsString, IsNumber, IsOptional, IsPositive, MinLength, MaxLength, IsEnum, IsDateString } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class TransactionDto {
  @ApiProperty({
    description: 'Company identifier (UUID or company code like KSK, MSL, FSL)',
    example: 'MSL',
    minLength: 3,
    maxLength: 50
  })
  @IsString()
  @MinLength(3)
  @MaxLength(50)
  company_id: string;

  @ApiProperty({
    description: 'Unique transaction number',
    example: 'TRX20250827001',
    minLength: 5,
    maxLength: 50
  })
  @IsString()
  @MinLength(5)
  @MaxLength(50)
  transaction_no: string;

  @ApiProperty({
    description: 'Transaction amount',
    example: 15000000,
    minimum: 0
  })
  @IsNumber()
  @IsPositive()
  amount: number;

  @ApiProperty({
    description: 'Currency code',
    example: 'IDR',
    enum: ['IDR', 'USD', 'EUR', 'SGD', 'MYR']
  })
  @IsString()
  @IsEnum(['IDR', 'USD', 'EUR', 'SGD', 'MYR'])
  currency: string;

  @ApiProperty({
    description: 'Transaction description',
    example: 'Pembayaran panen',
    maxLength: 500
  })
  @IsString()
  @MaxLength(500)
  description: string;

  @ApiProperty({
    description: 'Transaction type',
    example: 'PAYMENT',
    enum: ['PAYMENT', 'INVOICE', 'REFUND', 'ADJUSTMENT', 'TRANSFER']
  })
  @IsString()
  @IsEnum(['PAYMENT', 'INVOICE', 'REFUND', 'ADJUSTMENT', 'TRANSFER'])
  transaction_type: string;

  @ApiProperty({
    description: 'Payment method (optional)',
    example: 'BANK_TRANSFER',
    required: false,
    enum: ['BANK_TRANSFER', 'CASH', 'CHEQUE', 'CREDIT_CARD', 'DIGITAL_WALLET']
  })
  @IsOptional()
  @IsString()
  @IsEnum(['BANK_TRANSFER', 'CASH', 'CHEQUE', 'CREDIT_CARD', 'DIGITAL_WALLET'])
  payment_method?: string;

  @ApiProperty({
    description: 'Reference number (optional)',
    example: 'REF-2025-001',
    required: false,
    maxLength: 50
  })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  reference_no?: string;

  @ApiProperty({
    description: 'Beneficiary name (optional)',
    example: 'PT Agrinova Plantation',
    required: false,
    maxLength: 100
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  beneficiary_name?: string;

  @ApiProperty({
    description: 'Bank account number (optional)',
    example: '1234567890',
    required: false,
    maxLength: 30
  })
  @IsOptional()
  @IsString()
  @MaxLength(30)
  bank_account?: string;

  @ApiProperty({
    description: 'Bank name (optional)',
    example: 'Bank Mandiri',
    required: false,
    maxLength: 100
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  bank_name?: string;

  @ApiProperty({
    description: 'Transaction date (optional, defaults to current date)',
    example: '2025-08-27T10:30:00Z',
    required: false,
    format: 'date-time'
  })
  @IsOptional()
  @IsDateString()
  transaction_date?: string;

  @ApiProperty({
    description: 'Additional notes (optional)',
    example: 'Monthly harvest payment for Estate A',
    required: false,
    maxLength: 1000
  })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  notes?: string;

  @ApiProperty({
    description: 'Tax amount (optional)',
    example: 1500000,
    required: false,
    minimum: 0
  })
  @IsOptional()
  @IsNumber()
  tax_amount?: number;

  @ApiProperty({
    description: 'Service fee (optional)',
    example: 50000,
    required: false,
    minimum: 0
  })
  @IsOptional()
  @IsNumber()
  service_fee?: number;

  @ApiProperty({
    description: 'Net amount after taxes and fees (optional)',
    example: 13450000,
    required: false,
    minimum: 0
  })
  @IsOptional()
  @IsNumber()
  net_amount?: number;
}