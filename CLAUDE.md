# CLAUDE.md

# 📌 Agrinova - Sistem Digital Panen & Gate Check

Agrinova adalah sistem terintegrasi untuk manajemen perkebunan kelapa sawit dengan fokus **offline-first mobile** dan **real-time web dashboard**.

**Core Stack:**
- 📱 **Mobile**: Flutter + SQLite + JWT (offline-first)
- 🌐 **Web**: Next.js + WebSocket (online-only)
- ⚡ **API**: Go + GraphQL + GORM (main API server)
- 🗄️ **Database**: PostgreSQL with GORM (Go)
- 🔐 **Auth**: Pure GraphQL authentication (JWT + Cookie hybrid)

## 🏗️ System Architecture

### 📱 Mobile Applications (Flutter)
**Offline-First with JWT Authentication**

- Cross-platform Flutter framework (Android/iOS)
- SQLite local storage + secure token caching
- 30-day JWT validity untuk operasi offline penuh
- Auto-sync saat koneksi tersedia
- Hardware-backed secure storage

### 💻 Web Dashboard (Next.js)  
**Online-Only with Real-time Updates**

- WebSocket-based real-time updates
- Secure token storage (memory + sessionStorage)
- Role-based dashboard routing
- Environment-based security configuration

### 🔄 GraphQL API Server (Go)
**Main API Server with Pure GraphQL Interface**

- **Framework**: Gin HTTP + GraphQL with gqlgen/gqlparser
- **Authentication**: Pure GraphQL mutations/queries (no REST endpoints)
- **Real-time**: WebSocket support for GraphQL subscriptions and live updates
- **Database**: GORM auto-migrations + PostgreSQL integration
- **Mobile Sync**: Enhanced batch sync with conflict resolution
- **Endpoints**: GraphQL API (`:8080/graphql`), Playground (`:8080/playground`), Health Check (`:8080/health`)
- **Features**: QR token service, photo compression, device binding, pure GraphQL auth
- **Production Ready**: Hot reload, comprehensive logging, WebSocket scaling

## 👥 User Roles & Access Control

| Role | Mobile | Web | Key Functions |
|------|--------|-----|---------------|
| **Mandor** | ✅ Offline | ❌ | Input panen data → PENDING status |
| **Asisten** | ✅ Offline | ✅ Online | Approve/Reject panen data, multi-divisi assignment |
| **Manager** | ✅ Offline | ✅ Online | Monitoring APPROVED data, multi-estate assignment |
| **Area Manager** | ✅ Offline | ✅ Online | Cross-company monitoring, multi-company assignment |
| **Satpam** | ✅ Offline | ✅ Online | Gate check with Intent-Based QR System |
| **Company Admin** | ❌ | ✅ Online | Company-level management |
| **Super Admin** | ❌ | ✅ Online | System-wide administration |

---

## 🔐 Authentication & Security

### Pure GraphQL Authentication System
**GraphQL mutations untuk semua operasi authentication:**

```graphql
mutation login($input: LoginInput!) {
  login(input: $input) {
    accessToken
    refreshToken
    user { username role }
  }
}
```

**Platform Detection:**
- **Web**: Cookie + CSRF → Online dashboard
- **Mobile**: JWT + Device Binding → Offline-capable

**Security Features:**
- Multi-layer device fingerprinting
- Hardware-backed secure storage
- 30-day offline JWT validity
- Biometric authentication support
- Auto-refresh token pattern (15min → refresh @ 13min)

---

## 🚚 Intent-Based QR Gate System

**Core Concept:** Generate intent (ENTRY/EXIT) → Scan opposite direction (single-use)

**Intent Logic:**
| Generate | Allowed Scan | Use Case |
|----------|--------------|----------|
| ENTRY | EXIT only | New guest entering |
| EXIT | ENTRY only | Guest inside estate |

**Key Features:**
- Cross-device compatible (Device A → Device B)
- Single-use security with database tracking
- Full offline operation
- JWT-signed tokens prevent forgery

## 🔄 Data Flow & Business Process

### Harvest Data Flow
1. **Mandor** input panen (blok, karyawan, TBS) → **PENDING** status
2. **Asisten** receive notification → Approve/Reject
   - Reject → notify Mandor untuk koreksi
   - Approve → masuk laporan resmi
3. **Manager** monitoring APPROVED data
4. **Area Manager** cross-company oversight
5. **PKS Integration** → update hasil timbang final + BJR calculation

### Gate Check Flow (QR System)
1. **QR Generation**: Satpam pilih intent (ENTRY/EXIT) → Generate QR
2. **Cross-Device Scanning**: QR di-scan di device berbeda dengan validation
3. **Data Recording**: Nomor Polisi, Supir, Blok, Waktu, Muatan, DO
4. **Validation**: Server check vs approved data → notify if mismatch
5. **Real-time Updates**: WebSocket broadcast ke dashboard

---

## ⚡ Real-time Features

### WebSocket System
- **Production-Ready**: 2000+ concurrent connections
- **Role-Based Channels**: Optimized data delivery per user role
- **Smart Reconnection**: Exponential backoff + connection recovery
- **Event Broadcasting**: Real-time updates untuk harvest, gate check, system monitoring

### Notification System
- **Mobile**: JWT-based push notifications dengan device binding
- **Web**: WebSocket real-time updates
- **Offline Capable**: Cached locally → sync saat online

**Key Events:**
- Mandor → Asisten (pending approval)
- Asisten → Mandor (approve/reject)
- Satpam → Manager (gate check alerts)
- System → All Roles (health updates)

---

## 📂 Project Structure

```
apps/
├── mobile/          # Flutter (offline-first + SQLite + JWT)
├── golang/          # Go GraphQL API (Main API Server)
│   ├── cmd/         # Application entry points (server)
│   ├── internal/    # Core business logic
│   │   ├── graphql/     # GraphQL resolvers (auth, queries, mutations)
│   │   ├── services/    # Business services (JWT, sync, photo, device)
│   │   ├── models/      # Data models and GraphQL types
│   │   └── middleware/  # Auth, CORS, logging middleware
│   ├── pkg/         # Shared packages (database, config)
│   └── schema/      # GraphQL schema definitions
└── web/             # Next.js (Dashboard, online-only)

packages/
├── ui/              # Reusable UI components (shadcn/ui)
└── shared/          # Shared constants, utilities
```

---

## 🗄️ Database Architecture

### Go-Managed Database
- **Location**: `apps/golang/pkg/database/` (GORM-based management)
- **ORM**: GORM with PostgreSQL
- **Auto-Migration**: GORM auto-migrations with PostgreSQL integration
- **Dependencies**: Go GraphQL server (clean architecture)

### Multi-Assignment System
- **Manager**: Multiple estates per company
- **Asisten**: Multiple divisions across estates  
- **Area Manager**: Multiple companies (Super Admin assignment)
- **Hierarchical Reporting**: Manager → Area Manager relationship

---

## 🔧 Development Commands

### Database Commands
```bash
# Go GraphQL Server (GORM auto-migration)
cd apps/golang
make migrate        # Run GORM auto-migration
make seed          # Seed test data
make db-reset      # Reset database + seed
```

### Build Commands
```bash
# Web Dashboard
cd apps/web && npm run build

# GraphQL Server (Go)
cd apps/golang && make build

# Note: Dev servers already running in separate terminals
```

### GraphQL Development Commands
```bash
# GraphQL Server (Go) - Development
cd apps/golang

# Install dependencies
make deps
# or: go mod tidy

# Development mode with hot reload
make dev
# or: air (if air is installed)

# Build and run
make run
# or: go run cmd/server/main.go

# Production build
make build          # Build production binary

# Code quality
make fmt            # Format code
make vet            # Vet code
make test           # Run tests

# GraphQL endpoints
# GraphQL API: http://localhost:8080/graphql
# Playground:  http://localhost:8080/playground
# WebSocket:   ws://localhost:8080/ws
# Health:      http://localhost:8080/health
```

### Authentication Testing
```bash
# Test GraphQL authentication (Go)
cd apps/golang && make test-auth

# GraphQL login testing
fetch('http://localhost:8080/graphql', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    query: 'mutation { login(input: { identifier: "mandor1", password: "password123", platform: WEB }) { accessToken user { username role } } }'
  })
}).then(r => r.json()).then(console.log)

# GraphQL query testing
fetch('http://localhost:8080/graphql', {
  method: 'POST',
  headers: { 
    'Content-Type': 'application/json',
    'Authorization': 'Bearer YOUR_JWT_TOKEN'
  },
  body: JSON.stringify({
    query: '{ me { id username nama role } }'
  })
}).then(r => r.json()).then(console.log)

# WebSocket connection testing (GraphQL subscriptions)
const ws = new WebSocket('ws://localhost:8080/ws')
ws.onopen = () => console.log('GraphQL WebSocket connected')
ws.onmessage = (event) => console.log('GraphQL message:', event.data)
ws.send(JSON.stringify({
  type: 'start',
  payload: { query: 'subscription { harvestUpdates { id status } }' }
}))
```

---

## 📋 Implementation Status & Recent Updates

### ✅ Completed Features

**Pure WebSocket Real-time System**
- Enhanced WebSocket provider with smart reconnection
- Role-based channels (WEB_DASHBOARD, SATPAM, GATE_CHECK, etc.)
- 2000+ concurrent connections support
- Eliminated Smart Polling system

**Pure GraphQL Authentication System**  
- GraphQL mutations for all authentication operations
- Smart platform detection (Web vs Mobile)
- Platform-specific security (Cookies vs JWT)
- No REST endpoints - pure GraphQL implementation

**Intent-Based QR Gate System**
- Cross-device QR generation and scanning
- Single-use security with database tracking  
- JWT-signed tokens with offline capability
- Intent validation (ENTRY/EXIT logic)

**Pure GraphQL API Server (Go)**
- Production-ready GraphQL server with Gin + GORM
- WebSocket support for GraphQL subscriptions and real-time updates
- Pure GraphQL authentication system (JWT + Cookie hybrid)
- Enhanced mobile sync with batch processing and conflict resolution
- QR token service for gate check operations
- Photo compression and management service
- Device binding and trust level management
- Auto-migration database schema synchronization
- Hot reload development and comprehensive logging

**Multi-Assignment System**
- Manager → Multiple estates per company
- Asisten → Multiple divisions across estates
- Area Manager → Multiple companies (Super Admin only)
- Hierarchical reporting relationships

**Optimized Dashboard Routing**
- Direct role-based navigation (eliminates double redirects)
- 50% fewer navigation steps  
- Single loading state for better UX
- SEO-optimized role-specific URLs

---

## 🔗 System Architecture

### Single API Approach
Agrinova uses a **pure GraphQL API architecture** optimized for all use cases:

**Go GraphQL API (Main API Server)**
- **Port**: `:8080` 
- **Focus**: Pure GraphQL interface for all operations (authentication, data fetching, real-time updates)
- **Usage**: Mobile app data sync, web dashboard, complex reporting, real-time GraphQL subscriptions, analytics
- **Database**: GORM with PostgreSQL
- **Strengths**: High performance, efficient queries, type-safe GraphQL, WebSocket subscriptions, pure GraphQL auth

### Database Architecture
**Single PostgreSQL database managed by Go/GORM**:
- **Schema Management**: GORM auto-migrations
- **Data Consistency**: Single source of truth
- **Performance**: Optimized for GraphQL access patterns

### Authentication Architecture
**Pure GraphQL Authentication System**:
- **Platform Detection**: Smart detection based on GraphQL mutation input
- **Token Format**: JWT tokens for mobile, cookies for web
- **Session Management**: GraphQL-based user sessions and device binding
- **Security**: GraphQL-native RBAC and permission validation

### Usage Scenarios
- **Mobile Development**: Use GraphQL mutations/queries for all operations including auth
- **Real-time Data**: Use GraphQL WebSocket subscriptions for live harvest/gate check updates
- **Web Dashboard**: Use GraphQL queries for all dashboard data and authentication
- **Analytics/Reporting**: Use GraphQL for complex, efficient queries with subscription updates
- **Development**: Use GraphQL playground for rapid prototyping and testing
- **Authentication**: Use GraphQL mutations for login, logout, device binding, etc.

---

## 🔍 Troubleshooting

### Authentication Issues
1. **Login successful but redirects to login**: Check console logs for auth state
2. **Token persistence issues**: Verify environment variables and secure storage mode
3. **Auto-refresh not working**: Check API status and token expiration  
4. **401 Authorization missing**: Ensure cookie client extracts JWT from session cookies

### WebSocket Issues  
- **Connection failures**: Check `ws://localhost:8080/ws` WebSocket endpoint
- **Missing real-time updates**: Verify GraphQL subscription authentication
- **Reconnection problems**: Monitor WebSocket connection recovery

### Mobile Development
- **Offline sync issues**: Check SQLite sync mechanism and JWT offline validation
- **QR generation failures**: Verify intent selection and device fingerprinting
- **Device binding problems**: Check Flutter Secure Storage implementation

### GraphQL API (Go) Issues
- **Connection failures**: Check `http://localhost:8080/health` endpoint status
- **WebSocket connection issues**: Verify `ws://localhost:8080/ws` endpoint accessibility
- **Subscription failures**: Check GraphQL subscription syntax and authentication
- **Schema loading errors**: Verify `schema/schema.graphql` file exists and is valid
- **Database connection issues**: Confirm PostgreSQL is running and GORM can connect
- **CORS errors**: Check `CORS_ALLOWED_ORIGINS` configuration in environment
- **Authentication failures**: Verify JWT token format and device binding setup
- **Performance issues**: Monitor GORM query logs and WebSocket connection pool

---

## 📚 Additional Resources

### Important Notes
- **⚠️ Server Status**: GraphQL Server (Go) dan Web Dashboard (Next.js) sudah running di terminal terpisah
- **🚫 Don't Run**: `make run` - servers already running
- **🔧 Environment**: Copy `.env.example` files untuk local development  
- **🔌 Port Usage**: Go GraphQL (`:8080`), Next.js Web (`:3000`)
- **🗄️ Database**: PostgreSQL database managed by Go (GORM)

### Security Configuration
```bash
# Browser console debugging
StorageMigration.getMigrationStatus()      # Check migration status
StorageMigration.cleanAllStorage()         # Force clean all storage
tokenRefreshManager.getTimeUntilExpiry()   # Check token expiry
```

### Performance Monitoring
- Navigation timing via browser dev tools
- Bundle analysis untuk route-specific sizes
- Connection health monitoring via WebSocket status
- Role-based URL optimization untuk SEO

---


## 📋 Recent Updates & Implementation Status

### ✅ Pure WebSocket Real-time System Complete (Latest)

> **🎉 MAJOR UPDATE**: Pure WebSocket implementation telah berhasil menggantikan Smart Polling system!

#### 🚀 What's New:
- **✅ Enhanced WebSocket Provider**: Smart reconnection, data consistency management, role-based channels
- **✅ Production-Ready Backend**: WebSocket configuration service, enhanced NotificationGateway, 2000+ concurrent connections
- **✅ Channel Alignment**: Frontend/Backend channel naming synchronized (WEB_DASHBOARD, SATPAM, GATE_CHECK, etc.)
- **✅ Real-time Event System**: Role-specific broadcasting untuk gate check, harvest approval, system updates
- **✅ Performance Optimization**: Eliminated continuous polling, instant real-time updates
- **✅ Connection Recovery**: Exponential backoff reconnection dengan connection health monitoring

#### 🔄 Architecture Change:
- **Old**: Smart Polling dengan continuous API requests → **❌ Eliminated**
- **New**: Pure WebSocket event-driven updates → **✅ Implemented**

#### 🎯 Key Benefits:
1. **Eliminated Smart Polling** - No more continuous API requests
2. **Real-time Performance** - Instant updates via WebSocket events
3. **Role-Optimized Channels** - Efficient data delivery per user role
4. **Production-Ready** - Comprehensive monitoring, error handling, connection recovery
5. **Enhanced User Experience** - Live connection status, seamless reconnection

#### 📡 **Technical Implementation:**
```javascript
// GraphQL WebSocket Endpoints
✅ ws://localhost:8080/ws - GraphQL WebSocket subscriptions
✅ JWT Authentication - Secure WebSocket connections
✅ GraphQL Subscriptions - Real-time data via GraphQL subscriptions
✅ Event Broadcasting - Real-time updates untuk semua business events
✅ Connection Recovery - Smart reconnection dengan exponential backoff
```

---

# 📝 Important Instructions

**Do what has been asked; nothing more, nothing less.**

- NEVER create files unless absolutely necessary for achieving your goal
- ALWAYS prefer editing an existing file to creating a new one  
- NEVER proactively create documentation files (*.md) or README files
- Only create documentation files if explicitly requested by the User
