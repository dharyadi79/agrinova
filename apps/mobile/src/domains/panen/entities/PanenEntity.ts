/**
 * Domain Entity: Panen (Harvest)
 * Represents a palm oil harvest data entry
 */

export interface PanenEntity {
  id: string;
  // Basic Harvest Information
  tanggalPanen: string; // ISO date string
  waktuMulai: string; // ISO datetime string
  waktuSelesai: string | null; // ISO datetime string

  // Location Information
  companyId: string;
  estateId: string;
  divisiId: string;
  blokId: string;

  // Worker Information
  mandorId: string;
  karyawanIds: string[]; // Array of worker IDs

  // Harvest Data
  janjangPanen: number; // Number of palm fruit bunches
  tonasePanen: number; // Weight in tons
  kualitasGrade: 'A' | 'B' | 'C'; // Quality grade

  // Status and Approval
  status: 'DRAFT' | 'PENDING' | 'APPROVED' | 'REJECTED';
  approvedBy: string | null;
  approvedAt: string | null; // ISO datetime string
  rejectionReason: string | null;

  // Sync Information
  isOnline: boolean;
  syncedAt: string | null; // ISO datetime string
  conflictResolved: boolean;

  // Metadata
  createdAt: string; // ISO datetime string
  updatedAt: string; // ISO datetime string
  createdBy: string; // User ID who created this entry
  deviceId: string; // Device identifier for offline tracking
  version: number; // For conflict resolution
}

export interface PanenCreateRequest {
  tanggalPanen: string;
  waktuMulai: string;
  waktuSelesai?: string;
  companyId: string;
  estateId: string;
  divisiId: string;
  blokId: string;
  mandorId: string;
  karyawanIds: string[];
  janjangPanen: number;
  tonasePanen: number;
  kualitasGrade: 'A' | 'B' | 'C';
}

export interface PanenUpdateRequest extends Partial<PanenCreateRequest> {
  id: string;
  version: number; // Required for optimistic locking
}

export interface PanenApprovalRequest {
  id: string;
  action: 'APPROVE' | 'REJECT';
  rejectionReason?: string;
  approvedBy: string;
}

// Value Objects for Panen domain
export interface PanenLocation {
  companyId: string;
  companyName: string;
  estateId: string;
  estateName: string;
  divisiId: string;
  divisiName: string;
  blokId: string;
  blokName: string;
}

export interface PanenWorker {
  id: string;
  name: string;
  employeeNumber: string;
  role: 'MANDOR' | 'KARYAWAN';
}

export interface PanenSummary {
  totalJanjang: number;
  totalTonase: number;
  averageQuality: number;
  totalEntries: number;
  approvedEntries: number;
  pendingEntries: number;
  rejectedEntries: number;
}

// Domain Events
export interface PanenDomainEvent {
  type: 'PANEN_CREATED' | 'PANEN_UPDATED' | 'PANEN_APPROVED' | 'PANEN_REJECTED' | 'PANEN_SYNCED';
  payload: PanenEntity;
  timestamp: string;
  userId: string;
  deviceId: string;
}

export class PanenEntityValidator {
  static validate(panen: PanenCreateRequest): string[] {
    const errors: string[] = [];

    if (!panen.tanggalPanen) {
      errors.push('Tanggal panen is required');
    }

    if (!panen.waktuMulai) {
      errors.push('Waktu mulai is required');
    }

    if (!panen.companyId || !panen.estateId || !panen.divisiId || !panen.blokId) {
      errors.push('Complete location information is required');
    }

    if (!panen.mandorId) {
      errors.push('Mandor is required');
    }

    if (!panen.karyawanIds || panen.karyawanIds.length === 0) {
      errors.push('At least one karyawan is required');
    }

    if (!panen.janjangPanen || panen.janjangPanen <= 0) {
      errors.push('Janjang panen must be greater than 0');
    }

    if (!panen.tonasePanen || panen.tonasePanen <= 0) {
      errors.push('Tonase panen must be greater than 0');
    }

    if (!['A', 'B', 'C'].includes(panen.kualitasGrade)) {
      errors.push('Kualitas grade must be A, B, or C');
    }

    return errors;
  }

  static validateUpdate(panen: PanenUpdateRequest): string[] {
    const errors: string[] = [];

    if (!panen.id) {
      errors.push('ID is required for update');
    }

    if (typeof panen.version !== 'number') {
      errors.push('Version is required for update');
    }

    // Validate only provided fields
    if (panen.janjangPanen !== undefined && panen.janjangPanen <= 0) {
      errors.push('Janjang panen must be greater than 0');
    }

    if (panen.tonasePanen !== undefined && panen.tonasePanen <= 0) {
      errors.push('Tonase panen must be greater than 0');
    }

    if (panen.kualitasGrade && !['A', 'B', 'C'].includes(panen.kualitasGrade)) {
      errors.push('Kualitas grade must be A, B, or C');
    }

    return errors;
  }
}