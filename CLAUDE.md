# CLAUDE.md

# 📌 Project: Agrinova

Sistem digital panen & gate check kebun sawit dengan dukungan **offline-first untuk mobile**.  
Agrinova terdiri dari aplikasi mobile (React Native), API server (NestJS), Web Dashboard (Next.js), dan integrasi timbangan PKS.

> **🎉 Phase 2 Complete**: Enhanced Mobile Security Architecture dengan React Native Keychain, offline tokens, biometric authentication, dan device binding telah berhasil diimplementasikan!

---

## 🏗️ Arsitektur & Mode Operasi

### 📱 Mobile Apps - Offline-First
Semua aplikasi mobile menggunakan arsitektur **offline-first** dengan SQLite local storage:
- Mandor, Asisten, Satpam dapat bekerja **sepenuhnya offline**
- Data disimpan lokal dan disinkronisasi otomatis saat online
- Tetap produktif meski di area dengan koneksi internet terbatas

### 💻 Web Dashboard - Online-Only + Secure Authentication
Web dashboard memerlukan **koneksi internet aktif**:
- Realtime updates menggunakan WebSocket
- **Secure Token Storage**: Memory + sessionStorage (production) / localStorage (development)
- **Auto-refresh tokens**: Proactive refresh sebelum expiry (15 menit → refresh di 13 menit)
- **Environment-based security**: Production mode menggunakan secure storage
- Optimized untuk monitoring dan reporting dari kantor/area dengan koneksi stabil

---

## 🔧 Komponen Sistem

- **Mobile Apps (React Native, Offline-First + SQLite)**

  - Mandor, Asisten, Satpam input & approval data.
  - Data tersimpan lokal, sync otomatis ke server saat online.

- **API Server (NestJS + Redis + WebSocket)**

  - REST API, Auth, Workflow, Gate Check.
  - Redis untuk Pub/Sub notif realtime.
  - PostgreSQL sebagai database utama.

- **Web Dashboard (Next.js + Secure Auth)**

  - Monitoring, Approval Workflow, Gate Log, Reporting.
  - Auto refresh realtime (Redis + WebSocket).
  - **Secure Authentication System**: Memory + sessionStorage token storage.
  - **Auto-refresh pattern**: Tokens di-refresh otomatis sebelum expire.
  - **Environment-based security**: Production/Development mode.
  - **Online-only**: Memerlukan koneksi internet untuk semua fitur.

- **Integrasi Timbangan PKS**
  - Update hasil timbang final.
  - Perhitungan BJR otomatis.

---

## 👥 Role & Hak Akses (Agrinova)

### Mandor (Mobile Offline)

- Input panen (blok, karyawan, TBS).
- Upload → status **PENDING**.
- Terima notif hasil approval.

### Asisten (Mobile + Web)

- Menerima notif realtime.
- Approve/Reject data panen.
- **Mobile**: Bisa bekerja offline → sync online.
- **Web**: Online-only, realtime approval workflow.
- **Multi-Assignment**: Dapat ditugaskan ke **multiple divisi** dalam estate.

### Manager (Mobile + Web)

- Monitoring data **APPROVED**.
- **Mobile**: Offline-capable monitoring dan reporting.
- **Web**: Online dashboard dengan realtime analytics.
- **Multi-Assignment**: Dapat ditugaskan ke **multiple estate** dalam perusahaan.
- **Reporting Line**: Bertanggung jawab langsung kepada Area Manager yang ditugaskan.

### Area Manager (Mobile + Web)

- Monitoring lintas unit.
- **Mobile**: Offline monitoring dengan sync berkala.
- **Web**: Online dashboard multi-company dengan realtime updates.
- **Multi-Company Assignment**: Dapat ditugaskan ke **multiple company** (hanya oleh Super Admin).
- **Direct Reports**: Menerima laporan langsung dari Manager di estate yang dikelola.
- **Cross-Company Oversight**: Monitoring dan koordinasi lintas perusahaan.

### Satpam (Mobile + Web)

- Catat **truck masuk/keluar** di gate kebun.
- **Mobile**: Full offline support → sync otomatis saat online.
- **Web**: Online-only gate monitoring dan reporting.
- Data dicatat: Nomor Polisi, Supir, Blok/Estate, Waktu Masuk/Keluar, Estimasi Muatan, Nomor DO.
- Validasi server: jika tidak sesuai data approved → notif ke Asisten/Manager.

---

## 📱 Fitur Mobile Agrinova (React Native, Offline-First)

- **Mandor:** input panen → sync otomatis.
- **Asisten:** approval offline/online.
- **Satpam:**
  - Form Gate Check offline.
  - Scan QR Code Truck/DO.
  - Sync otomatis ke server.
- **Manager & Area Manager:** monitoring data approved.

🔔 **Notif Realtime (Firebase + WebSocket):**

- Mandor → Asisten (pending approval).
- Asisten → Mandor (approve/reject).
- Satpam → Asisten/Manager (gate check).

---

## 💻 Fitur Web Dashboard Agrinova (Next.js, Online-Only + Optimized Routing)

- Multi Company / Estate / Divisi / Block Management.
- **User Management**: Multi-assignment support (Manager → multiple estates, Asisten → multiple divisi).
- Approval Workflow (Asisten) - realtime dengan WebSocket.
- Gate Check Log dan monitoring realtime.
- Realtime Auto Refresh (Redis + WebSocket).
- Reporting: Panen, Approval, Gate, Integrasi PKS.
- **Secure Authentication**: Persistence tanpa localStorage vulnerability.
- **Direct Role-Based Routing**: Optimized navigation langsung ke dashboard role-specific.
- **Catatan**: Semua fitur web memerlukan koneksi internet aktif.

---

## ⚡ Realtime System (Redis Pub/Sub + WebSocket)

**Channel MOBILE_NOTIF:**

- Mandor → Asisten (pending).
- Asisten → Mandor (approve/reject).
- Satpam → Asisten/Manager (gate check).
- Manager → Area Manager (laporan estate).

**Channel WEB_DASHBOARD:**

- Refresh otomatis saat ada upload, approval, atau gate check baru.

---

## 🔄 Flow Data Panen & Gate Check

1. Mandor input panen (**mobile offline**) → sync server (status **PENDING**).
2. Asisten approve/reject:
   - **Mobile**: offline/online dengan SQLite sync.
   - **Web**: online-only realtime approval.
   - Reject → notif ke Mandor.
   - Approve → masuk laporan resmi.
3. Satpam catat truck:
   - **Mobile**: offline → simpan SQLite → sync otomatis.
   - **Web**: online-only monitoring.
   - Tidak sesuai → notif ke Asisten/Manager.
4. Manager monitoring data approved + gate check:
   - **Mobile**: offline monitoring dengan sync berkala.
   - **Web**: realtime dashboard.
   - Laporan ke Area Manager melalui notifikasi realtime.
5. Area Manager monitoring lintas estate/perusahaan:
   - **Mobile**: offline dengan sync data penting.
   - **Web**: realtime cross-company dashboard.
   - Menerima laporan dari Manager.
6. Integrasi PKS → update hasil timbang final.

---

## 📂 Struktur Folder (struktur gabungan DDD + layered Agrinova)

├── apps/
│ ├── mobile # React Native (offline-first + SQLite)
│ ├── api # NestJS (Redis + Prisma + PostgreSQL)
│ └── web # Next.js (Dashboard, online-only)
│
├── domains/ # Business Domain (DDD)
│ ├── panen/ # Input & approval panen
│ │ ├── entities # Model: Panen, Blok, Karyawan, TBS
│ │ ├── usecases # Logika bisnis panen
│ │ └── repositories # Akses DB / Sync offline
│ ├── gatecheck/ # Truck masuk/keluar
│ │ ├── entities
│ │ ├── usecases
│ │ └── repositories
│ ├── approval/ # Workflow approval Asisten → Mandor
│ ├── reporting/ # Laporan Panen, Gate, Integrasi PKS
│ └── auth/ # Role & akses (Mandor, Asisten, Satpam, Manager)
│
├── core/ # Layer shared untuk semua domain
│ ├── services # Sync engine, notif, integrasi PKS
│ ├── utils # Helper, formatter, validator
│ └── dto # Data Transfer Object (API ↔ Mobile ↔ Web)
│
├── infra/ # Infrastruktur
│ ├── prisma # Schema & migration PostgreSQL
│ └── firebase # Config push notif (Mandor, Asisten, Satpam)
│
├── packages/ # Reusable komponen
│ ├── ui # Komponen UI (shadcn/ui + tailwind)
│ └── shared # Konstanta global, error handling
│
└── CLAUDE.md # Instruksi Claude Code

---

## 🔐 Security & Authentication (Web Dashboard)

### Secure Token Storage System
- **Production Mode**: Memory + sessionStorage (cleared on tab close)
- **Development Mode**: localStorage (untuk convenience)
- **Auto-migration**: Dari localStorage lama ke secure storage
- **Base64 Encoding**: Obfuscation untuk sessionStorage

### Environment-Based Security Strategy
```bash
# Production (recommended)
NEXT_PUBLIC_USE_SECURE_STORAGE=true
NEXT_PUBLIC_TOKEN_EXPIRY_MINUTES=15
NEXT_PUBLIC_REFRESH_BEFORE_EXPIRY_MINUTES=2

# Development (convenience)  
NEXT_PUBLIC_USE_SECURE_STORAGE=false
```

### Auto-Refresh Token Pattern
- **Short-lived tokens**: 15 menit expiry
- **Proactive refresh**: Auto-refresh di menit ke-13
- **Background monitoring**: Check setiap menit
- **Seamless UX**: Refresh tanpa interrupt user
- **Auto-logout**: Ketika refresh gagal

### Security Benefits
- **🛡️ XSS Protection**: Tokens tidak di localStorage
- **⏰ Limited exposure**: Token expire cepat
- **🔄 Transparent refresh**: User tidak aware
- **📱 Session cleanup**: Clear pada tab close
- **🔧 Dev-friendly**: localStorage untuk development

### Token Storage Architecture
```typescript
// Secure Storage (Production)
Memory Storage (Primary) → sessionStorage (Backup) → Clear on tab close

// Development Storage  
localStorage → Persistent until manual clear

// Migration Path
localStorage (old) → Secure Storage (new) → Cleanup old
```

---

## 🎯 Multi-Assignment System (Enhanced)

### Manager Multi-Estate Assignment
- **Kemampuan**: Manager dapat ditugaskan ke multiple estate dalam satu perusahaan.
- **UI Component**: Multi-select dengan badge display dan search functionality.
- **Validation**: Minimal 1 estate harus dipilih.
- **Display**: Menampilkan semua estate yang ditugaskan sebagai badges.

### Asisten Multi-Division Assignment
- **Kemampuan**: Asisten dapat ditugaskan ke multiple divisi lintas estate.
- **UI Component**: Multi-select dengan loading divisi dari estate yang dipilih.
- **Smart Loading**: Divisi dimuat berdasarkan estate yang dikelola Manager.
- **Validation**: Minimal 1 divisi harus dipilih.
- **Display**: Menampilkan semua divisi yang ditugaskan dengan indicator "(Multi)".

### Area Manager Multi-Company Assignment
- **Kemampuan**: Area Manager dapat ditugaskan ke multiple company (hanya oleh Super Admin).
- **UI Component**: Multi-select dengan badge display untuk company assignment.
- **Validation**: Minimal 1 company harus dipilih.
- **Display**: Menampilkan semua company yang ditugaskan dengan indicator "(Multi-Company)".
- **Reporting Line**: Menerima laporan langsung dari Manager di estate yang dikelola.

### Hierarchical Reporting Structure
- **Manager → Area Manager**: Manager bertanggung jawab langsung kepada Area Manager.
- **Cross-Estate Oversight**: Area Manager mengelola Manager lintas estate dalam company yang ditugaskan.
- **Multi-Company Coordination**: Area Manager dapat mengoordinasikan operasi lintas company.
- **Realtime Reporting**: Manager mengirim laporan estate ke Area Manager melalui notifikasi realtime.

### Technical Implementation
- **User Interface**: Extended dengan `assignedEstates[]`, `assignedDivisions[]`, dan `assignedCompanies[]`.
- **Form Components**: Multi-select component dengan search, badges, dan clear functionality.
- **Reporting Relationships**: Database schema mendukung Manager-to-Area Manager reporting line.
- **Backward Compatibility**: Single-assignment roles (Mandor, Satpam) tetap menggunakan single-select.
- **Enhanced Search**: Filter user berdasarkan multi-assignment fields dan reporting relationships.

---

## 🚀 Optimized Dashboard Routing System

### Direct Role-Based Navigation
Sistem routing yang telah dioptimalkan untuk performa maksimal:
- **Eliminasi Double Redirect**: User langsung diarahkan ke dashboard role-specific
- **Zero Performance Overhead**: Tidak ada intermediate page yang memperlambat
- **Better User Experience**: Single loading state, navigation yang lebih cepat

### Routing Architecture
```typescript
// Login Flow (Optimized)
Login Success → PermissionManager.getRoleBasedRedirectPath(user) → Direct Dashboard

// Role-Specific Paths
super_admin     → /dashboard/super-admin
company_admin   → /dashboard/company-admin  
area_manager    → /dashboard/area-manager
manager         → /dashboard/manager
asisten         → /dashboard/asisten
mandor          → /dashboard/mandor
satpam          → /dashboard/satpam
```

### Backward Compatibility
- **Middleware Protection**: `/dashboard` redirects otomatis ke dashboard role-specific
- **Cookie-Based Detection**: Role detection dari session cookies
- **Secure Fallbacks**: Redirect ke login jika session tidak valid
- **Zero Breaking Changes**: Link lama tetap berfungsi

### Performance Benefits
| **Metric** | **Before** | **After** | **Improvement** |
|------------|------------|-----------|-----------------|
| Navigation Steps | Login → /dashboard → /dashboard/role | Login → /dashboard/role | **50% fewer redirects** |
| Loading States | Double loading screen | Single loading screen | **Better UX** |
| Bundle Impact | Extra route component | Direct routing | **Smaller bundle** |
| SEO Score | Non-indexable /dashboard | Role-specific URLs | **SEO optimized** |

---

## 📱 Mobile Security Architecture (Phase 2 Complete)

### Enhanced Mobile Authentication System
Agrinova mobile apps now feature **enterprise-grade security** dengan offline-first capabilities:

#### 🔐 Core Security Features
- **React Native Keychain Integration**: Hardware-backed secure storage untuk tokens
- **Device Fingerprinting**: Unique device identification dengan multi-factor binding
- **Offline Token Validation**: Full offline authentication dengan 30-day validity
- **Biometric Authentication**: Fingerprint, Face ID, dan voice recognition support
- **Device Trust Management**: Reduced security friction untuk trusted devices
- **Security Event Logging**: Comprehensive audit trails untuk compliance

#### 🛡️ Security Layers
```typescript
// Multi-Layer Mobile Security
Layer 1: Device Fingerprinting → Unique device identification
Layer 2: Hardware Keychain → Secure token storage
Layer 3: Biometric Lock → Access control
Layer 4: Token Validation → Online/offline verification
Layer 5: Device Binding → Anti-hijacking protection
Layer 6: Event Logging → Security monitoring
```

#### 📡 Mobile API Endpoints
```bash
# Authentication Endpoints
POST /api/v1/auth/mobile/login              # Login with device binding
POST /api/v1/auth/mobile/refresh            # Token refresh with validation
POST /api/v1/auth/mobile/offline/validate   # Offline token verification

# Device Management Endpoints  
POST /api/v1/auth/mobile/device/register    # Register new device
DELETE /api/v1/auth/mobile/device/:id/revoke # Revoke device access
PATCH /api/v1/auth/mobile/device/:id/trust   # Trust device
```

#### 🔄 Mobile Authentication Flow
```mermaid
sequenceDiagram
    participant M as Mobile App
    participant K as React Native Keychain
    participant A as API Server
    participant D as Database
    
    M->>M: Generate Device Fingerprint
    M->>A: Login Request + Device Info
    A->>D: Validate User & Register Device
    A->>A: Generate Offline Token (30d)
    A->>M: Return Access + Refresh + Offline Tokens
    M->>K: Store Tokens (Hardware Security)
    
    Note over M,K: Offline Operation
    M->>K: Retrieve Offline Token
    M->>M: Validate Token Locally
    M->>M: Continue Operation
```

#### 📊 Security Benefits
| **Feature** | **Before** | **After (Phase 2)** | **Security Level** |
|-------------|------------|---------------------|--------------------|
| Token Storage | AsyncStorage | Hardware Keychain | **Enterprise** |
| Offline Support | Limited | 30-day validity | **High** |
| Device Binding | None | Multi-factor | **Very High** |
| Biometric Lock | Basic | Hardware-backed | **Maximum** |
| Audit Trail | Minimal | Comprehensive | **Compliance-ready** |

#### 🚀 Implementation Status
- ✅ **Mobile Auth Service**: Complete dengan device management
- ✅ **React Native Integration**: Keychain + biometric support  
- ✅ **API Endpoints**: 6 secure mobile endpoints
- ✅ **Database Integration**: Seamless dengan existing schema
- ✅ **Security Logging**: Comprehensive event tracking
- ✅ **Offline Validation**: 30-day offline token system
- ✅ **Device Trust System**: Reduced friction untuk trusted devices

#### 📱 Mobile Development Commands
```bash
# Mobile API Testing
curl -X POST http://localhost:3001/api/v1/auth/mobile/login \
  -H "Content-Type: application/json" \
  -H "x-platform: android" \
  -d '{
    "username": "mandor1",
    "password": "password123",
    "deviceId": "device-123",
    "deviceFingerprint": "fp-hash-456"
  }'

# Device Registration
curl -X POST http://localhost:3001/api/v1/auth/mobile/device/register \
  -H "Authorization: Bearer <access-token>" \
  -H "Content-Type: application/json" \
  -d '{
    "deviceId": "device-123",
    "fingerprint": "fp-hash-456",
    "platform": "android",
    "osVersion": "13",
    "appVersion": "1.0.0"
  }'

# Offline Token Validation
curl -X POST http://localhost:3001/api/v1/auth/mobile/offline/validate \
  -H "Content-Type: application/json" \
  -d '{
    "offlineToken": "<offline-jwt-token>",
    "deviceId": "device-123",
    "fingerprint": "fp-hash-456"
  }'
```

---

## 🔧 Development Commands

### Web Dashboard
```bash
# Start development server
cd apps/web && npm run dev

# Build for production  
cd apps/web && npm run build

# Environment variables
cp apps/web/.env.example apps/web/.env.local
```

### Security Configuration & Debugging
```bash
# Check storage migration status (browser console)
StorageMigration.getMigrationStatus()

# Force clean all storage (debugging)
StorageMigration.cleanAllStorage()

# Check token refresh status
tokenRefreshManager.getTimeUntilExpiry()

# Force refresh token
tokenRefreshManager.forceRefresh()
```

### Authentication Troubleshooting
1. **Login berhasil tapi redirect ke login**: Check console logs untuk auth state
2. **Token tidak persist**: Verify environment variables dan secure storage mode
3. **Auto-refresh tidak bekerja**: Check API online status dan token expiration
4. **Storage migration issues**: Run `StorageMigration.getMigrationStatus()` untuk debug

### Dashboard Routing Debugging
```bash
# Check middleware redirects (browser console)
console.log('Middleware redirect from /dashboard to:', window.location.pathname);

# Verify role-based paths
PermissionManager.getRoleBasedRedirectPath(user);

# Test backward compatibility
# Navigate to /dashboard - should redirect to role-specific dashboard
```

### Performance Monitoring
- **Navigation Timing**: Monitor redirect performance dengan browser dev tools
- **Bundle Analysis**: Check route-specific bundle sizes
- **User Experience**: Single loading state mengurangi bounce rate
- **SEO Impact**: Role-specific URLs meningkatkan search indexing
