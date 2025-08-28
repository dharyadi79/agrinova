export interface GateCheck {
  id: string;
  satpamId: string;
  nomorPolisi: string;
  supirNama: string;
  blokAsal?: string;
  estateAsal?: string;
  waktuMasuk: string;
  waktuKeluar?: string;
  estimasiMuatan?: number;
  nomorDo?: string;
  status: 'MASUK' | 'KELUAR';
  createdAt: string;
  updatedAt: string;
  synced: boolean;
  syncPending: boolean;
}

export interface CreateGateCheckRequest {
  nomorPolisi: string;
  supirNama: string;
  blokAsal?: string;
  estateAsal?: string;
  estimasiMuatan?: number;
  nomorDo?: string;
  status: 'MASUK' | 'KELUAR';
}

export interface UpdateGateCheckRequest {
  id: string;
  waktuKeluar?: string;
  estimasiMuatan?: number;
  nomorDo?: string;
  status?: 'MASUK' | 'KELUAR';
}

export const GateCheckStatus = {
  MASUK: 'MASUK',
  KELUAR: 'KELUAR'
} as const;