import { IsString, IsBoolean, IsNumber, IsOptional, IsDateString } from 'class-validator';
import { Transform } from 'class-transformer';

export class CreateGateCheckEntryDto {
  @IsString()
  posNumber: string;

  @IsString()
  driverName: string;

  @IsString()
  vehiclePlate: string;

  @IsString()
  vehicleType: string;

  @IsOptional()
  @IsString()
  vehicleCharacteristics?: string;

  @IsString()
  destinationLocation: string;

  @IsString()
  loadType: string;

  @IsNumber()
  loadVolume: number;

  @IsString()
  loadOwner: string;

  @IsOptional()
  @IsString()
  notes?: string;

  @IsDateString()
  entryTime: Date;

  @IsOptional()
  @IsDateString()
  exitTime?: Date;

  @IsString()
  status: string;
}

export class UpdateGateCheckEntryDto {
  @IsOptional()
  @IsNumber()
  actualLoad?: number;

  @IsOptional()
  @IsString()
  status?: string;

  @IsOptional()
  @IsDateString()
  exitTime?: Date;
}

export class GateCheckQueryDto {
  @IsOptional()
  @IsNumber()
  @Transform(({ value }) => parseInt(value))
  limit?: number;

  @IsOptional()
  @IsString()
  q?: string;
}