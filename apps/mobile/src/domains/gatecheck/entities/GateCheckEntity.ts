/**
 * Domain Entity: GateCheck
 * Represents truck entry/exit records at plantation gates
 */

export interface GateCheckEntity {
  id: string;
  
  // Truck Information
  nomorPolisi: string; // License plate number
  supirNama: string; // Driver name
  supirPhone?: string; // Driver phone number
  
  // Location Information
  companyId: string;
  estateId: string;
  divisiId: string;
  blokId: string;
  
  // Gate Information
  gateId: string; // Gate location identifier
  gateName: string;
  
  // Entry/Exit Information
  jenisAktivitas: 'MASUK' | 'KELUAR'; // Entry or Exit
  waktuMasuk: string; // ISO datetime string
  waktuKeluar: string | null; // ISO datetime string
  
  // Delivery Order Information
  nomorDO: string; // Delivery Order number
  qrCodeDO?: string; // QR code data for DO
  
  // Load Information
  estimasiMuatan: number; // Estimated load in tons
  muatanAktual?: number; // Actual load in tons (filled at PKS)
  jenisMuatan: 'TBS' | 'CPO' | 'KERNEL' | 'LAINNYA'; // Type of cargo
  
  // Validation and Status
  status: 'PENDING' | 'VALIDATED' | 'INVALID' | 'COMPLETED';
  validatedBy: string | null; // User ID who validated
  validatedAt: string | null; // ISO datetime string
  invalidReason?: string; // Reason if marked as invalid
  
  // Photo Documentation
  fotoTruk?: string; // Base64 or file path
  fotoMuatan?: string; // Base64 or file path
  fotoSupir?: string; // Base64 or file path
  
  // Cross-reference with Panen data
  relatedPanenIds: string[]; // Associated harvest records
  isDataMatch: boolean; // Whether gate data matches approved panen data
  matchingDiscrepancies: string[]; // List of discrepancies found
  
  // Sync Information
  isOnline: boolean;
  syncedAt: string | null; // ISO datetime string
  conflictResolved: boolean;
  
  // Metadata
  createdAt: string; // ISO datetime string
  updatedAt: string; // ISO datetime string
  createdBy: string; // User ID (Satpam)
  deviceId: string; // Device identifier for offline tracking
  version: number; // For conflict resolution
}

export interface GateCheckCreateRequest {
  nomorPolisi: string;
  supirNama: string;
  supirPhone?: string;
  companyId: string;
  estateId: string;
  divisiId: string;
  blokId: string;
  gateId: string;
  gateName: string;
  jenisAktivitas: 'MASUK' | 'KELUAR';
  waktuMasuk: string;
  waktuKeluar?: string;
  nomorDO: string;
  qrCodeDO?: string;
  estimasiMuatan: number;
  jenisMuatan: 'TBS' | 'CPO' | 'KERNEL' | 'LAINNYA';
  fotoTruk?: string;
  fotoMuatan?: string;
  fotoSupir?: string;
}

export interface GateCheckUpdateRequest extends Partial<GateCheckCreateRequest> {
  id: string;
  version: number; // Required for optimistic locking
  waktuKeluar?: string; // For updating exit time
  muatanAktual?: number; // For updating actual load
}

export interface GateCheckValidationRequest {
  id: string;
  action: 'VALIDATE' | 'INVALIDATE';
  invalidReason?: string;
  validatedBy: string;
  relatedPanenIds?: string[];
}

// Value Objects for GateCheck domain
export interface TruckInfo {
  nomorPolisi: string;
  supirNama: string;
  supirPhone?: string;
  kapasitasAngkut: number; // Truck capacity in tons
  jenisKendaraan: 'TRUK_KECIL' | 'TRUK_SEDANG' | 'TRUK_BESAR' | 'TRAILER';
}

export interface GateInfo {
  gateId: string;
  gateName: string;
  gateType: 'MASUK' | 'KELUAR' | 'MASUK_KELUAR';
  isActive: boolean;
  coordinates?: {
    latitude: number;
    longitude: number;
  };
}

export interface DeliveryOrder {
  nomorDO: string;
  qrCodeData?: string;
  tanggalDO: string;
  destinasiPKS: string;
  estimasiMuatan: number;
  jenisBarang: 'TBS' | 'CPO' | 'KERNEL' | 'LAINNYA';
  status: 'ACTIVE' | 'COMPLETED' | 'CANCELLED';
}

export interface GateCheckSummary {
  totalTruckMasuk: number;
  totalTruckKeluar: number;
  totalMuatan: number;
  averageMuatan: number;
  validatedEntries: number;
  pendingValidation: number;
  invalidEntries: number;
  discrepancyCount: number;
}

// Domain Events
export interface GateCheckDomainEvent {
  type: 'GATE_CHECK_CREATED' | 'GATE_CHECK_UPDATED' | 'GATE_CHECK_VALIDATED' | 'GATE_CHECK_INVALIDATED' | 'GATE_CHECK_SYNCED' | 'TRUCK_ENTERED' | 'TRUCK_EXITED';
  payload: GateCheckEntity;
  timestamp: string;
  userId: string;
  deviceId: string;
  gateId: string;
}

export class GateCheckEntityValidator {
  static validate(gateCheck: GateCheckCreateRequest): string[] {
    const errors: string[] = [];

    if (!gateCheck.nomorPolisi?.trim()) {
      errors.push('Nomor polisi is required');
    }

    if (!gateCheck.supirNama?.trim()) {
      errors.push('Nama supir is required');
    }

    if (!gateCheck.companyId || !gateCheck.estateId || !gateCheck.divisiId || !gateCheck.blokId) {
      errors.push('Complete location information is required');
    }

    if (!gateCheck.gateId || !gateCheck.gateName) {
      errors.push('Gate information is required');
    }

    if (!['MASUK', 'KELUAR'].includes(gateCheck.jenisAktivitas)) {
      errors.push('Jenis aktivitas must be MASUK or KELUAR');
    }

    if (!gateCheck.waktuMasuk) {
      errors.push('Waktu masuk is required');
    }

    if (!gateCheck.nomorDO?.trim()) {
      errors.push('Nomor DO is required');
    }

    if (!gateCheck.estimasiMuatan || gateCheck.estimasiMuatan <= 0) {
      errors.push('Estimasi muatan must be greater than 0');
    }

    if (!['TBS', 'CPO', 'KERNEL', 'LAINNYA'].includes(gateCheck.jenisMuatan)) {
      errors.push('Jenis muatan must be TBS, CPO, KERNEL, or LAINNYA');
    }

    // Validate phone number format if provided
    if (gateCheck.supirPhone && !this.isValidPhoneNumber(gateCheck.supirPhone)) {
      errors.push('Invalid phone number format');
    }

    // Validate license plate format
    if (gateCheck.nomorPolisi && !this.isValidLicensePlate(gateCheck.nomorPolisi)) {
      errors.push('Invalid license plate format');
    }

    return errors;
  }

  static validateUpdate(gateCheck: GateCheckUpdateRequest): string[] {
    const errors: string[] = [];

    if (!gateCheck.id) {
      errors.push('ID is required for update');
    }

    if (typeof gateCheck.version !== 'number') {
      errors.push('Version is required for update');
    }

    // Validate only provided fields
    if (gateCheck.estimasiMuatan !== undefined && gateCheck.estimasiMuatan <= 0) {
      errors.push('Estimasi muatan must be greater than 0');
    }

    if (gateCheck.muatanAktual !== undefined && gateCheck.muatanAktual <= 0) {
      errors.push('Muatan aktual must be greater than 0');
    }

    if (gateCheck.jenisMuatan && !['TBS', 'CPO', 'KERNEL', 'LAINNYA'].includes(gateCheck.jenisMuatan)) {
      errors.push('Jenis muatan must be TBS, CPO, KERNEL, or LAINNYA');
    }

    if (gateCheck.supirPhone && !this.isValidPhoneNumber(gateCheck.supirPhone)) {
      errors.push('Invalid phone number format');
    }

    return errors;
  }

  static validateExit(gateCheck: GateCheckEntity): string[] {
    const errors: string[] = [];

    if (gateCheck.jenisAktivitas !== 'MASUK') {
      errors.push('Only trucks that entered can exit');
    }

    if (gateCheck.waktuKeluar) {
      errors.push('Truck already has exit time recorded');
    }

    if (gateCheck.status === 'COMPLETED') {
      errors.push('Gate check already completed');
    }

    return errors;
  }

  private static isValidPhoneNumber(phone: string): boolean {
    // Simple phone number validation for Indonesian numbers
    const phoneRegex = /^(\+62|62|0)[0-9]{8,13}$/;
    return phoneRegex.test(phone.replace(/\s|-/g, ''));
  }

  private static isValidLicensePlate(plate: string): boolean {
    // Indonesian license plate format: B 1234 ABC
    const plateRegex = /^[A-Z]{1,2}\s?\d{1,4}\s?[A-Z]{1,3}$/;
    return plateRegex.test(plate.toUpperCase());
  }
}