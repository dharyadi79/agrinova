export interface Panen {
  id: string;
  mandorId: string;
  blokId: string;
  estateId: string;
  tanggal: string;
  shift: 'PAGI' | 'SIANG' | 'MALAM';
  totalTbs: number;
  totalTonase: number;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  createdAt: string;
  updatedAt: string;
  synced: boolean;
  syncPending: boolean;
}

export interface PanenDetail {
  id: string;
  panenId: string;
  karyawanId: string;
  karyawanNama: string;
  jenisTbs: 'MATANG' | 'LEWAT_MATANG' | 'MENTAH' | 'KOSONG';
  jumlahTbs: number;
  tonase: number;
  createdAt: string;
  updatedAt: string;
  synced: boolean;
}

export interface CreatePanenRequest {
  blokId: string;
  estateId: string;
  tanggal: string;
  shift: 'PAGI' | 'SIANG' | 'MALAM';
  details: CreatePanenDetailRequest[];
}

export interface CreatePanenDetailRequest {
  karyawanId: string;
  karyawanNama: string;
  jenisTbs: 'MATANG' | 'LEWAT_MATANG' | 'MENTAH' | 'KOSONG';
  jumlahTbs: number;
  tonase: number;
}

export const PanenStatus = {
  PENDING: 'PENDING',
  APPROVED: 'APPROVED',
  REJECTED: 'REJECTED'
} as const;

export const JenisTbs = {
  MATANG: 'MATANG',
  LEWAT_MATANG: 'LEWAT_MATANG',
  MENTAH: 'MENTAH',
  KOSONG: 'KOSONG'
} as const;

export const Shift = {
  PAGI: 'PAGI',
  SIANG: 'SIANG',
  MALAM: 'MALAM'
} as const;