# 📖 Agrinova API Documentation

## 🌴 Overview

Agrinova adalah sistem digital manajemen panen dan gate check kebun sawit dengan dukungan **offline-first**. API ini menggunakan NestJS dengan PostgreSQL dan Redis untuk mendukung aplikasi mobile React Native dan web dashboard Next.js.

## 🚀 Quick Start

### Prerequisites
- Node.js >= 18
- PostgreSQL database
- Redis server (optional, akan fallback ke offline mode)

### Running the Server
```bash
cd apps/api
npm run build
npm run start

# atau untuk development
npm run start:dev
```

**Server akan berjalan di:**
- 🌐 **Base URL**: `http://localhost:3001`
- 📚 **API Prefix**: `/api/v1` 
- 📖 **Documentation**: `http://localhost:3001/docs` (Swagger UI)

## 🔐 Authentication

### Overview
Sistem authentication menggunakan JWT tokens dengan refresh token untuk keamanan. Mendukung multiple devices, biometric auth, 2FA, dan offline authentication.

### Login Flow
1. **POST** `/api/v1/auth/login` dengan credentials
2. Receive access token & refresh token
3. Use access token dalam Authorization header: `Bearer <token>`
4. Refresh token when expired dengan **POST** `/api/v1/auth/refresh`

### Default Test Users
Setelah database seeding, gunakan user berikut dengan password `password123`:

| Email | Role | Description |
|-------|------|-------------|
| `super-admin@agrinova.com` | Super Admin | System administrator |
| `company-admin@agrinova.com` | Company Admin | PT Agrinova Sentosa admin |
| `area-manager@agrinova.com` | Area Manager | Multi-company oversight |
| `manager@agrinova.com` | Manager | Multi-estate management |
| `asisten@agrinova.com` | Asisten | Multi-division approval |
| `mandor@agrinova.com` | Mandor | Harvest input |
| `satpam@agrinova.com` | Satpam | Gate security |

## 📋 API Endpoints

### 🔐 Authentication Endpoints

#### Basic Authentication
- **POST** `/api/v1/auth/login` - User login
- **POST** `/api/v1/auth/register` - User registration
- **POST** `/api/v1/auth/logout` - User logout
- **POST** `/api/v1/auth/logout-all` - Logout from all devices
- **POST** `/api/v1/auth/refresh` - Refresh access token

#### Password Management
- **PATCH** `/api/v1/auth/change-password` - Change password
- **POST** `/api/v1/auth/forgot-password` - Request password reset
- **POST** `/api/v1/auth/reset-password` - Reset password with token

#### Profile Management
- **GET** `/api/v1/auth/me` - Get current user profile
- **GET** `/api/v1/auth/sessions` - Get user sessions
- **DELETE** `/api/v1/auth/sessions/:sessionId` - Delete specific session

#### Device Management
- **POST** `/api/v1/auth/devices/register` - Register new device
- **GET** `/api/v1/auth/devices` - Get user devices
- **PATCH** `/api/v1/auth/devices/:deviceId/authorize` - Authorize device
- **DELETE** `/api/v1/auth/devices/:deviceId` - Remove device

#### Two-Factor Authentication
- **POST** `/api/v1/auth/2fa/setup` - Setup 2FA
- **POST** `/api/v1/auth/2fa/verify` - Verify 2FA code
- **DELETE** `/api/v1/auth/2fa` - Disable 2FA

#### Biometric Authentication
- **POST** `/api/v1/auth/biometric/setup` - Setup biometric auth
- **DELETE** `/api/v1/auth/biometric/:deviceId` - Remove biometric auth

#### Offline Authentication
- **POST** `/api/v1/auth/offline/setup` - Setup offline auth
- **POST** `/api/v1/auth/offline/login` - Offline login
- **POST** `/api/v1/auth/offline/sync` - Sync offline data
- **DELETE** `/api/v1/auth/offline` - Disable offline auth

#### Security & Monitoring
- **GET** `/api/v1/auth/security/events` - Get security events
- **GET** `/api/v1/auth/security/login-attempts` - Get login attempts

### 🌾 Harvest Management (Panen)

- **POST** `/api/v1/panen/upload` - Upload harvest data
- **GET** `/api/v1/panen/:id` - Get harvest by ID
- **GET** `/api/v1/panen/mandor/:mandorId` - Get harvests by mandor
- **GET** `/api/v1/panen/approvals/pending` - Get pending approvals
- **PATCH** `/api/v1/panen/:id/approve` - Approve harvest
- **PATCH** `/api/v1/panen/:id/reject` - Reject harvest

### 🏢 Company Management

- **GET** `/api/v1/companies` - List companies
- **POST** `/api/v1/companies` - Create company
- **GET** `/api/v1/companies/:id` - Get company by ID
- **PUT** `/api/v1/companies/:id` - Update company
- **DELETE** `/api/v1/companies/:id` - Delete company

### 🔍 Health Check

- **GET** `/api/v1/health` - System health status

## 📊 Request/Response Examples

### Login Request
```bash
curl -X POST http://localhost:3001/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "username": "mandor@agrinova.com",
    "password": "password123"
  }'
```

### Login Response
```json
{
  "access_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "refresh_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "expires_in": 3600,
  "user": {
    "id": "uuid-here",
    "username": "mandor@agrinova.com",
    "email": "mandor@agrinova.com",
    "role": "MANDOR",
    "fullName": "Budi Setiawan",
    "isActive": true
  }
}
```

### Upload Panen Request
```bash
curl -X POST http://localhost:3001/api/v1/panen/upload \
  -H "Authorization: Bearer <your-token>" \
  -H "Content-Type: application/json" \
  -d '{
    "blockId": "block-uuid",
    "tanggalPanen": "2024-08-24",
    "employees": [
      {
        "employeeId": "emp-uuid",
        "tbsCount": 45,
        "tbsWeight": 1250.5
      }
    ],
    "totalTbs": 45,
    "totalWeight": 1250.5,
    "notes": "Panen normal, cuaca cerah"
  }'
```

### Health Check Response
```json
{
  "status": "ok",
  "timestamp": "2024-08-24T16:00:00.000Z",
  "database": {
    "status": "connected",
    "users": 5,
    "companies": 2,
    "estates": 2,
    "harvests": 10
  },
  "redis": {
    "status": "offline_mode",
    "message": "Running without Redis"
  }
}
```

## 👥 User Roles & Permissions

### Role Hierarchy
```
Super Admin
├── Company Admin (per company)
    ├── Area Manager (multi-company)
        ├── Manager (multi-estate)
            ├── Asisten (multi-division)
                ├── Mandor (single division)
                └── Satpam (single location)
```

### Permission Matrix

| Endpoint | Super Admin | Company Admin | Area Manager | Manager | Asisten | Mandor | Satpam |
|----------|-------------|---------------|--------------|---------|---------|--------|--------|
| User Management | ✅ | ✅ (company) | ❌ | ❌ | ❌ | ❌ | ❌ |
| Company CRUD | ✅ | ✅ (own) | ❌ | ❌ | ❌ | ❌ | ❌ |
| Harvest Upload | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ | ❌ |
| Harvest Approval | ❌ | ❌ | ❌ | ❌ | ✅ | ❌ | ❌ |
| Harvest Monitoring | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ (own) | ❌ |
| Gate Check | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ |

## 🛠️ Error Handling

### Standard Error Response
```json
{
  "statusCode": 400,
  "message": "Validation failed",
  "error": "Bad Request",
  "details": [
    "username should not be empty",
    "password must be longer than or equal to 8 characters"
  ],
  "timestamp": "2024-08-24T16:00:00.000Z",
  "path": "/api/v1/auth/login"
}
```

### Common HTTP Status Codes
- **200** - Success
- **201** - Created
- **400** - Bad Request (validation error)
- **401** - Unauthorized (invalid credentials)
- **403** - Forbidden (insufficient permissions)
- **404** - Not Found
- **409** - Conflict (duplicate data)
- **500** - Internal Server Error

## 🔒 Security Features

### JWT Token Structure
```json
{
  "sub": "user-uuid",
  "username": "mandor@agrinova.com", 
  "role": "MANDOR",
  "companyId": "company-uuid",
  "estates": ["estate1-uuid", "estate2-uuid"],
  "iat": 1692888000,
  "exp": 1692891600
}
```

### Security Headers
- **Authorization**: `Bearer <jwt-token>`
- **Content-Type**: `application/json`
- **User-Agent**: Required for device tracking

### Rate Limiting
- Login endpoints: 5 requests per 15 minutes per IP
- General endpoints: 100 requests per 15 minutes per user
- File upload: 10 requests per hour per user

## 📱 Mobile Integration

### Offline-First Architecture
1. **Sync Down**: Download latest data from server
2. **Work Offline**: Store data in SQLite 
3. **Sync Up**: Upload changes when connected
4. **Conflict Resolution**: Server-side merge strategy

### Mobile-Specific Endpoints
- `/auth/offline/*` - Offline authentication
- `/auth/biometric/*` - Biometric authentication  
- `/sync/*` - Data synchronization
- `/devices/*` - Device management

## 🔄 Data Synchronization

### Sync Strategy
- **Incremental Sync**: Only changed data since last sync
- **Conflict Resolution**: Last-write-wins with manual resolution
- **Offline Tracking**: All changes tracked with timestamps
- **Batch Upload**: Efficient bulk data transfer

### Sync Status Fields
All entities include:
```json
{
  "syncStatus": "SYNCED|PENDING|FAILED",
  "syncedAt": "2024-08-24T16:00:00.000Z",
  "version": 1
}
```

## 📈 Monitoring & Analytics

### Health Monitoring
- Database connection status
- Redis connection status  
- Active user sessions
- System resource usage
- Error rates and response times

### Security Monitoring
- Failed login attempts
- Suspicious activity detection
- Device authorization requests
- Security policy violations

### Business Analytics
- Harvest data statistics
- User activity patterns
- Estate productivity metrics
- Approval workflow efficiency

## 🧪 Testing

### Test Environment Setup
```bash
# Set test environment
export NODE_ENV=test

# Run tests
npm run test
npm run test:e2e
npm run test:cov
```

### Sample Test Requests
```bash
# Health check
curl http://localhost:3001/api/v1/health

# Login
curl -X POST http://localhost:3001/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"mandor@agrinova.com","password":"password123"}'

# Get profile (requires token)
curl -H "Authorization: Bearer <token>" \
  http://localhost:3001/api/v1/auth/me
```

## 📞 Support & Contact

Untuk bantuan teknis atau pertanyaan mengenai API:

- **Documentation**: `http://localhost:3001/docs`
- **Health Check**: `http://localhost:3001/api/v1/health`  
- **Error Logs**: Tersedia di console server
- **Database**: PostgreSQL dengan Prisma ORM
- **Cache**: Redis (dengan fallback ke memory)

---

**Agrinova API v1.0.0** - Digital Palm Oil Management System