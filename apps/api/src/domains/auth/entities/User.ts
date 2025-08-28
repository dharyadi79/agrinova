export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  companyId?: string;
  estateId?: string;
  divisiId?: string;
  blokId?: string;
  createdAt: string;
  updatedAt: string;
  synced: boolean;
}

export type UserRole = 'mandor' | 'asisten' | 'satpam' | 'manager' | 'area_manager';

export interface LoginRequest {
  email: string;
  password: string;
}

export interface LoginResponse {
  user: User;
  token: string;
  refreshToken: string;
}

export interface Company {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
  synced: boolean;
}

export interface Estate {
  id: string;
  companyId: string;
  name: string;
  createdAt: string;
  updatedAt: string;
  synced: boolean;
}

export interface Divisi {
  id: string;
  estateId: string;
  name: string;
  createdAt: string;
  updatedAt: string;
  synced: boolean;
}

export interface Blok {
  id: string;
  divisiId: string;
  name: string;
  luasHektar?: number;
  createdAt: string;
  updatedAt: string;
  synced: boolean;
}

export interface Karyawan {
  id: string;
  name: string;
  nik?: string;
  divisiId?: string;
  jabatan?: string;
  createdAt: string;
  updatedAt: string;
  synced: boolean;
}

export const UserRoles = {
  MANDOR: 'mandor',
  ASISTEN: 'asisten',
  SATPAM: 'satpam',
  MANAGER: 'manager',
  AREA_MANAGER: 'area_manager'
} as const;