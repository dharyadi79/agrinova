# Agrinova Database Architecture Documentation

## Executive Summary

The Agrinova Palm Oil Management System employs an enterprise-grade PostgreSQL database architecture with **centralized database management** through Prisma ORM. The database supports a multi-tenant palm oil plantation management system with offline-first mobile capabilities, comprehensive role-based access control, and real-time synchronization.

## Table of Contents

1. [Database Architecture Overview](#database-architecture-overview)
2. [Schema Design & Entity Relationships](#schema-design--entity-relationships)
3. [Multi-Tenancy Architecture](#multi-tenancy-architecture)
4. [Migration Strategy & Management](#migration-strategy--management)
5. [Data Seeding & Initialization](#data-seeding--initialization)
6. [Database Service Implementation](#database-service-implementation)
7. [Performance Optimization](#performance-optimization)
8. [Security & Access Control](#security--access-control)
9. [Backup & Recovery](#backup--recovery)
10. [Development & Deployment](#development--deployment)
11. [Troubleshooting Guide](#troubleshooting-guide)

---

## Database Architecture Overview

### Architecture Principles

- **Centralized Management**: Single source of truth through `apps/api/prisma/`
- **Enterprise-Grade Service**: Comprehensive logging, monitoring, and health checks
- **Clean Separation**: API layer handles all database operations, web/mobile apps consume via REST API
- **Multi-Tenant Support**: Company-based data isolation with hierarchical permissions
- **Offline-First Ready**: Sync status tracking and conflict resolution mechanisms

### Technology Stack

```yaml
Database Engine: PostgreSQL 13+
ORM: Prisma 5.x
Connection Pooling: Prisma Connection Pool
SSL Support: Configurable (Development/Production)
Migration Tool: Prisma Migrate
Schema Management: Prisma Schema Definition Language
```

### Project Structure

```
apps/api/prisma/
├── schema.prisma                    # Main database schema (1,260 lines)
├── migrations/                      # Database migrations (15+ files)
│   ├── 20250822000001_init_panen_module/
│   ├── 20250823000001_add_hierarchical_role_management/
│   ├── 20250824000001_enhance_multi_assignment_support/
│   ├── 20250824000002_add_area_manager_multi_company_support/
│   └── [additional migrations...]
├── seeds/                          # Data initialization
│   ├── standardized-seed.ts        # Production-ready seed data
│   ├── comprehensive-seed.ts       # Full dataset for development
│   └── validate-seed-data.ts       # Data validation utilities
└── schemas/                        # Modular schema files
    ├── gatecheck.prisma            # Gate check specific schema
    └── enhanced-role-management.prisma
```

---

## Schema Design & Entity Relationships

### Core Entity Relationship Diagram (ERD)

```mermaid
erDiagram
    Company ||--o{ Estate : "has many"
    Company ||--o{ User : "employs"
    Company ||--o{ HrisEmployee : "manages"
    Company ||--o{ UnitLog : "tracks"
    
    Estate ||--o{ Divisi : "contains"
    Estate ||--o{ UserEstate : "assigned to"
    
    Divisi ||--o{ Block : "contains" 
    Divisi ||--o{ UserDivisi : "assigned to"
    
    Block ||--o{ Panen : "harvested from"
    Block ||--o{ TBS : "produces"
    
    User ||--o{ Panen : "creates (mandor)"
    User ||--o{ Panen : "approves (asisten)"
    User ||--o{ UserSession : "has sessions"
    User ||--o{ RefreshToken : "has tokens"
    User ||--o{ UserDevice : "uses devices"
    
    Panen ||--o{ PanenEmployee : "involves"
    Panen ||--o{ TBS : "contains"
    
    Employee ||--o{ PanenEmployee : "works in"
    
    User ||--o{ AreaManagerCompany : "manages companies"
    User ||--o{ CompanyAdmin : "administers"
```

### Primary Entity Categories

#### 1. **Organizational Hierarchy**
- **Company**: Top-level organizational entity
- **Estate**: Physical plantation location within a company
- **Divisi**: Administrative division within an estate
- **Block**: Individual cultivation blocks within a division

#### 2. **User Management & Authentication**
- **User**: System users with role-based access
- **UserRole**: Enum defining system roles (super_admin, company_admin, area_manager, manager, asisten, mandor, satpam)
- **UserSession**: Active user sessions with platform tracking
- **RefreshToken**: JWT refresh token management
- **UserDevice**: Registered mobile devices

#### 3. **Multi-Assignment System**
- **UserEstate**: Many-to-many user-estate relationships
- **UserDivisi**: Many-to-many user-divisi relationships  
- **EstateAssignment**: Manager multi-estate assignments
- **DivisiAssignment**: Asisten multi-division assignments
- **AreaManagerCompany**: Area manager multi-company assignments

#### 4. **Harvest Management**
- **Panen**: Central harvest record entity
- **PanenEmployee**: Employee participation in harvest
- **TBS**: Individual fresh fruit bunch records
- **Employee**: Worker/employee master data

#### 5. **Security & Audit**
- **LoginAttempt**: Authentication attempt tracking
- **SecurityEvent**: Security incident logging
- **AuditLog**: Data change audit trail
- **BiometricAuth**: Mobile biometric authentication
- **DeviceAuthorization**: Device approval workflow

#### 6. **Synchronization & Offline Support**
- **SyncLog**: Offline sync operation tracking
- **SyncStatus**: Enum for sync states (PENDING, SYNCING, SYNCED, FAILED, CONFLICT)
- **OfflineAuth**: Offline authentication capabilities

### Key Schema Features

#### Multi-Tenancy Support
```sql
-- Company-based data isolation
company_id TEXT NOT NULL -- Present in most entities
-- Hierarchical relationships
estate.company_id -> companies.id
divisi.estate_id -> estates.id  
block.divisi_id -> divisis.id
```

#### Offline-First Design
```sql
-- Sync tracking in all major entities
sync_status SyncStatus DEFAULT 'SYNCED'
synced_at TIMESTAMP(3)
version INTEGER DEFAULT 1
-- Client-side metadata
client_timestamp TIMESTAMP(3)
device_id TEXT
```

#### Comprehensive Indexing
```sql
-- Performance indexes for common queries
CREATE INDEX "idx_panen_date_status" ON "panen"("harvest_date", "status");
CREATE INDEX "idx_users_reporting_hierarchy" ON "users"("reporting_to_area_manager_id", "role");
CREATE INDEX "idx_company_status" ON "companies"("isActive", "code");
```

---

## Multi-Tenancy Architecture

### Tenant Isolation Strategy

The Agrinova database implements **Row-Level Multi-Tenancy** with hierarchical data isolation:

#### 1. **Company-Level Isolation**
```sql
-- All major entities include company_id for data isolation
companies (root tenant)
├── users (company_id)
├── estates (company_id) 
├── employees (company_id)
├── audit_logs (company_id via user)
└── [other entities...]
```

#### 2. **Hierarchical Access Patterns**
- **Super Admin**: Cross-company access
- **Company Admin**: Single company scope
- **Area Manager**: Multi-company assignments (super admin assigned)
- **Manager**: Multi-estate assignments within company
- **Asisten**: Multi-division assignments within estates
- **Mandor/Satpam**: Single division/estate scope

#### 3. **Multi-Assignment Architecture**
```typescript
// Manager can be assigned to multiple estates
EstateAssignment {
  userId: string     // Manager ID
  estateId: string   // Target estate
  isActive: boolean  // Assignment status
}

// Asisten can work across multiple divisions
DivisiAssignment {
  userId: string     // Asisten ID  
  divisiId: string   // Target division
  isActive: boolean  // Assignment status
}

// Area Manager can oversee multiple companies
AreaManagerCompany {
  userId: string     // Area Manager ID
  companyId: string  // Target company  
  canViewReports: boolean
  canManageUsers: boolean
}
```

### Data Access Patterns

#### Query-Level Tenant Filtering
```typescript
// Automatic company scoping in service layer
async findPanenByCompany(companyId: string) {
  return prisma.panen.findMany({
    where: {
      block: {
        divisi: {
          estate: {
            companyId: companyId
          }
        }
      }
    },
    include: {
      block: {
        include: {
          divisi: {
            include: {
              estate: {
                include: {
                  company: true
                }
              }
            }
          }
        }
      }
    }
  });
}
```

---

## Migration Strategy & Management

### Migration Management Overview

Agrinova uses a **comprehensive migration strategy** with:
- **15+ Production Migrations**: Evolutionary database schema changes
- **Rollback Support**: Every migration includes rollback scripts
- **Documentation**: Each migration includes README with business context
- **Validation**: Post-migration data validation

### Migration Evolution Timeline

```
Timeline of Database Evolution:

20250822000001_init_panen_module
├── Initial schema: Company, Estate, Block, User, Panen, TBS
├── Basic role system: MANDOR, ASISTEN, MANAGER, AREA_MANAGER, SATPAM, ADMIN  
├── Sync infrastructure: SyncStatus, SyncLog, AuditLog
└── Core business entities and relationships

20250822000002_add_divisi_hierarchy  
├── Added Divisi entity between Estate and Block
├── Enhanced organizational hierarchy
├── Multi-level data organization
└── Improved scalability for large estates

20250823000001_add_hierarchical_role_management
├── Advanced role assignment system
├── Role hierarchy permissions matrix
├── User management scopes
├── Compliance snapshots and audit trails
└── Approval workflows for role changes

20250824000001_enhance_multi_assignment_support
├── Manager multi-estate assignments
├── Asisten multi-division assignments  
├── Enhanced user-location relationship tables
├── Assignment tracking and validation
└── Performance optimization indexes

20250824000002_add_area_manager_multi_company_support
├── Area Manager multi-company assignments
├── Cross-company oversight capabilities
├── Enhanced permission matrix
├── Reporting relationship structure
└── Advanced authorization patterns

20250824000003_add_manager_to_area_manager_reporting  
├── Manager-to-Area Manager reporting lines
├── Hierarchical reporting structure
├── Enhanced organizational chart
├── Direct report relationships
└── Managerial oversight capabilities

20250828000001_add_unit_logging_system
├── Comprehensive vehicle/unit tracking
├── Gate check system integration  
├── Data quality management
├── Business rule validation
└── Anomaly detection capabilities
```

### Migration Best Practices

#### 1. **Safe Migration Pattern**
```sql
-- Migration structure example
-- Step 1: Add new columns with defaults
ALTER TABLE "users" ADD COLUMN "new_field" TEXT DEFAULT 'default_value';

-- Step 2: Create new indexes
CREATE INDEX "idx_users_new_field" ON "users"("new_field");

-- Step 3: Data migration with validation
UPDATE "users" SET "new_field" = 'computed_value' 
WHERE "new_field" = 'default_value';

-- Step 4: Add constraints
ALTER TABLE "users" ALTER COLUMN "new_field" SET NOT NULL;
```

#### 2. **Rollback Strategy**
```sql
-- Every migration includes rollback.sql
-- rollback.sql example:
ALTER TABLE "users" DROP COLUMN "new_field";
DROP INDEX "idx_users_new_field";
-- Restore previous state completely
```

#### 3. **Migration Validation**
```sql
-- Post-migration validation queries
-- Verify data consistency
SELECT COUNT(*) FROM users WHERE new_field IS NULL; -- Should be 0

-- Verify referential integrity  
SELECT COUNT(*) FROM estates e 
LEFT JOIN companies c ON e.company_id = c.id 
WHERE c.id IS NULL; -- Should be 0

-- Performance validation
EXPLAIN ANALYZE SELECT * FROM users WHERE new_field = 'value';
```

### Database Change Management Workflow

```mermaid
flowchart TD
    A[Schema Change Request] --> B[Create Migration File]
    B --> C[Write Migration SQL]
    C --> D[Create Rollback Script] 
    D --> E[Add Migration README]
    E --> F[Test on Development DB]
    F --> G{Migration Successful?}
    G -->|Yes| H[Test Rollback]
    G -->|No| I[Fix Migration Issues]
    I --> F
    H --> J{Rollback Successful?}
    J -->|Yes| K[Code Review]
    J -->|No| L[Fix Rollback Issues]
    L --> H
    K --> M[Deploy to Staging]
    M --> N[Validate Data Integrity]
    N --> O[Deploy to Production]
    O --> P[Monitor Performance]
```

---

## Data Seeding & Initialization

### Seeding Strategy Overview

Agrinova implements a **multi-tier seeding strategy** to support different environments:

#### 1. **Standardized Seed** (`standardized-seed.ts`)
- **Production-Ready**: Clean, minimal dataset for production deployment
- **3 Companies**: PT Agrinova Sentosa, PT Sawit Makmur, PT Palm Jaya
- **Complete Hierarchy**: Estates → Divisions → Blocks for each company
- **Role-Based Users**: All user roles with proper assignments
- **Sample Data**: Realistic harvest records for testing workflows

#### 2. **Comprehensive Seed** (`comprehensive-seed.ts`)
- **Development Environment**: Rich dataset for full feature testing
- **Extended Data**: Multiple employees, extensive harvest records
- **Edge Cases**: Data scenarios for testing error handling
- **Performance Testing**: Large datasets for performance optimization

#### 3. **Data Validation** (`validate-seed-data.ts`)
- **Referential Integrity**: Ensures all foreign key relationships are valid
- **Business Rule Validation**: Confirms data meets business requirements
- **Data Quality Checks**: Validates data completeness and consistency

### Sample Seeding Data Structure

#### Companies & Organizational Hierarchy
```typescript
// Company Creation
const companies = [
  {
    code: 'AGR001',
    name: 'PT Agrinova Sentosa',  
    description: 'Perusahaan perkebunan kelapa sawit terdepan di Indonesia'
  },
  {
    code: 'SM001',
    name: 'PT Sawit Makmur',
    description: 'Perusahaan perkebunan kelapa sawit dengan fokus sustainability'  
  },
  {
    code: 'PJ001', 
    name: 'PT Palm Jaya',
    description: 'Perusahaan perkebunan kelapa sawit dengan teknologi modern'
  }
];

// Estate Structure per Company
estates: [
  { code: 'EST01', name: 'Estate Rambutan', area: 2500.00 },
  { code: 'EST02', name: 'Estate Durian', area: 1800.00 },
  { code: 'EST03', name: 'Estate Mangga', area: 3200.00 }
]

// Division Structure per Estate  
divisions: [
  { code: 'DIV01', name: 'Divisi Utara', area: 800.00 },
  { code: 'DIV02', name: 'Divisi Selatan', area: 900.00 },
  { code: 'DIV03', name: 'Divisi Timur', area: 800.00 }
]
```

#### User Creation with Role Assignments
```typescript
// Complete user creation with multi-assignments
const createUserWithAssignments = async (userData, assignments) => {
  // 1. Create base user
  const user = await prisma.user.create({
    data: {
      ...userData,
      passwordHash: await bcrypt.hash(userData.password, 12)
    }
  });

  // 2. Create role-specific assignments
  if (userData.role === 'manager') {
    // Manager can be assigned to multiple estates
    await Promise.all(assignments.estates.map(estateId =>
      prisma.estateAssignment.create({
        data: { userId: user.id, estateId, assignedBy: 'system-seed' }
      })
    ));
  }

  if (userData.role === 'asisten') {
    // Asisten can be assigned to multiple divisions  
    await Promise.all(assignments.divisions.map(divisionId =>
      prisma.divisiAssignment.create({
        data: { userId: user.id, divisiId: divisionId, assignedBy: 'system-seed' }
      })
    ));
  }

  return user;
};
```

#### Sample Harvest Data
```typescript
// Realistic harvest records for workflow testing
const createSamplePanen = async (blockId, mandorId) => {
  const panenNumber = `PNR${Date.now()}`;
  
  return prisma.panen.create({
    data: {
      panenNumber,
      blockId,
      harvestDate: new Date(),
      mandorId,
      status: 'PENDING', // Workflow starts here
      totalEmployees: 12,
      totalTBS: 156,
      totalWeight: 2840.5,
      totalBrondolan: 45.2,
      averageRipeness: 'MATANG',
      syncStatus: 'SYNCED',
      employees: {
        create: [
          {
            employeeId: 'EMP001',
            role: 'Pemanen',
            tbsCount: 45,
            weight: 820.0,
            brondolan: 12.5
          }
          // Additional employees...
        ]
      },
      tbsRecords: {
        create: [
          {
            blockId,
            recordedById: mandorId,
            weight: 18.5,
            ripeness: 'MATANG',
            quality: 'GOOD',
            brondolan: 0.8,
            latitude: -2.5489,
            longitude: 118.0149
          }
          // Additional TBS records...
        ]
      }
    }
  });
};
```

### Seeding Execution Commands

```bash
# Production-ready seeding
npm run db:seed

# Development environment seeding  
npm run db:seed:comprehensive

# Validate seed data integrity
npm run db:validate

# Reset and re-seed database
npm run db:reset
```

---

## Database Service Implementation

### Service Architecture

The Agrinova database service implements **enterprise-grade patterns** with comprehensive monitoring and management capabilities:

#### Core Service Features
```typescript
@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  // ✅ Connection Management: SSL configuration, environment-aware setup
  // ✅ Logging Integration: Query logging, error tracking, performance monitoring  
  // ✅ Health Monitoring: Connection validation, database metrics
  // ✅ Transaction Support: Advanced transaction utilities
  // ✅ Graceful Shutdown: Proper resource cleanup
}
```

#### Connection Management
```typescript
constructor(private configService: ConfigService) {
  const databaseConfig = configService.get('database');
  
  // SSL Configuration (Production/Development)
  const sslConfig = databaseConfig.ssl ? {
    rejectUnauthorized: databaseConfig.sslRejectUnauthorized,
    ca: databaseConfig.sslCaPath,
    cert: databaseConfig.sslCertPath, 
    key: databaseConfig.sslKeyPath,
  } : undefined;

  super({
    datasources: {
      db: {
        url: databaseConfig.url,
        ...(sslConfig && { ssl: sslConfig }),
      },
    },
    log: ['query', 'error', 'info', 'warn'], // Comprehensive logging
  });
}
```

#### Health Monitoring
```typescript
// Database health check
async healthCheck(): Promise<boolean> {
  try {
    await this.$queryRaw`SELECT 1`;
    return true;
  } catch (error) {
    this.logger.error('Database health check failed:', error);
    return false;
  }
}

// Database metrics collection
async getDatabaseMetrics() {
  const [userCount, companyCount, estateCount, panenCount, tbsCount] = 
    await Promise.all([
      this.user.count(),
      this.company.count(), 
      this.estate.count(),
      this.panen.count(),
      this.tBS.count(),
    ]);

  return {
    users: userCount,
    companies: companyCount,
    estates: estateCount,
    harvests: panenCount,
    tbs: tbsCount,
    timestamp: new Date(),
  };
}
```

#### Transaction Support
```typescript
// Utility method for complex transactions
async withTransaction<T>(fn: (prisma: PrismaClient) => Promise<T>): Promise<T> {
  return this.$transaction(fn);
}

// Usage example: Multi-step harvest creation
await prismaService.withTransaction(async (tx) => {
  const panen = await tx.panen.create({ data: panenData });
  await tx.panenEmployee.createMany({ data: employeeData });
  await tx.tBS.createMany({ data: tbsData });
  await tx.auditLog.create({ data: auditData });
  return panen;
});
```

### Global Module Configuration

```typescript
@Global()
@Module({
  providers: [PrismaService],
  exports: [PrismaService],
})
export class PrismaModule {}
```

**Benefits of Global Module:**
- **Single Instance**: Ensures one database connection pool across the application
- **Dependency Injection**: Automatic service injection in all modules  
- **Consistent Configuration**: Centralized database setup
- **Resource Management**: Proper connection lifecycle management

---

## Performance Optimization

### Indexing Strategy

Agrinova implements a **comprehensive indexing strategy** optimized for common query patterns:

#### 1. **Primary Key Optimization**
```sql
-- UUID primary keys with proper indexing
"id" TEXT PRIMARY KEY DEFAULT gen_random_uuid()

-- Composite unique constraints for business logic
UNIQUE("company_id", "code") -- Estate uniqueness per company
UNIQUE("user_id", "estate_id") -- Prevent duplicate assignments
```

#### 2. **Query-Optimized Indexes**
```sql
-- Multi-column indexes for common queries
CREATE INDEX "idx_panen_date_status" ON "panen"("harvest_date", "status");
CREATE INDEX "idx_users_role_company" ON "users"("role", "company_id", "isActive");
CREATE INDEX "idx_tbs_collection_ripeness" ON "tbs"("collection_time", "ripeness");

-- Hierarchical relationship indexes
CREATE INDEX "idx_estates_company_active" ON "estates"("company_id", "isActive");
CREATE INDEX "idx_blocks_divisi_active" ON "blocks"("divisi_id", "isActive");
```

#### 3. **Search and Filter Indexes**
```sql
-- Text search optimization
CREATE INDEX "idx_users_username" ON "users"("username");
CREATE INDEX "idx_users_email" ON "users"("email");
CREATE INDEX "idx_companies_code" ON "companies"("code");

-- Date range queries
CREATE INDEX "idx_panen_harvest_date" ON "panen"("harvest_date");
CREATE INDEX "idx_user_sessions_expires" ON "user_sessions"("expires_at");
CREATE INDEX "idx_login_attempts_time" ON "login_attempts"("attempted_at");
```

#### 4. **Audit and Sync Indexes**
```sql
-- Sync operation optimization
CREATE INDEX "idx_sync_logs_status_time" ON "sync_logs"("status", "synced_at");
CREATE INDEX "idx_audit_logs_table_time" ON "audit_logs"("table_name", "timestamp");

-- Security monitoring
CREATE INDEX "idx_security_events_severity_time" ON "security_events"("severity", "occurred_at");
```

### Query Performance Patterns

#### Efficient Hierarchical Queries
```sql
-- Optimized company-to-blocks traversal
SELECT b.*, d.name as division_name, e.name as estate_name, c.name as company_name
FROM blocks b
JOIN divisis d ON b.divisi_id = d.id  
JOIN estates e ON d.estate_id = e.id
JOIN companies c ON e.company_id = c.id
WHERE c.id = $1 AND b.isActive = true
ORDER BY c.name, e.name, d.name, b.name;
```

#### Batch Operation Optimization
```sql
-- Efficient bulk panen retrieval with related data
SELECT p.*, 
       b.name as block_name,
       d.name as division_name, 
       e.name as estate_name,
       u.full_name as mandor_name,
       ua.full_name as approver_name
FROM panen p
JOIN blocks b ON p.block_id = b.id
JOIN divisis d ON b.divisi_id = d.id
JOIN estates e ON d.estate_id = e.id  
JOIN users u ON p.mandor_id = u.id
LEFT JOIN users ua ON p.approved_by_id = ua.id
WHERE e.company_id = $1 
  AND p.harvest_date >= $2 
  AND p.harvest_date <= $3
ORDER BY p.harvest_date DESC, p.created_at DESC;
```

### Connection Pool Optimization

```typescript
// Prisma connection pool configuration
datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
  // Connection pool settings optimized for production
  // connection_limit = 20
  // pool_timeout = 10
}
```

**Production Configuration:**
- **Connection Limit**: 20 connections per instance
- **Pool Timeout**: 10 seconds
- **Connection Lifetime**: 30 minutes  
- **Idle Timeout**: 10 minutes

---

## Security & Access Control

### Database Security Architecture

#### 1. **Connection Security**
```yaml
SSL Configuration:
  Development: Optional SSL
  Production: Required SSL with certificate validation
  Certificate Management: Environment-based cert loading
  Connection Encryption: TLS 1.2+
```

#### 2. **Authentication & Authorization**
```sql
-- Role-based data access patterns
-- User table with comprehensive security fields
"password_hash" TEXT -- bcrypt hashed passwords
"failed_login_attempts" INTEGER DEFAULT 0
"account_locked_at" TIMESTAMP(3)
"account_locked_until" TIMESTAMP(3) 
"two_factor_enabled" BOOLEAN DEFAULT false
"email_verified" BOOLEAN DEFAULT false
```

#### 3. **Audit Trail System**
```sql
-- Comprehensive audit logging
CREATE TABLE "audit_logs" (
  "table_name" TEXT NOT NULL,      -- Which table was modified
  "record_id" TEXT NOT NULL,       -- Which record was modified  
  "operation" TEXT NOT NULL,       -- CREATE, UPDATE, DELETE
  "old_values" JSONB,              -- Previous values
  "new_values" JSONB,              -- New values
  "user_id" TEXT NOT NULL,         -- Who made the change
  "ip_address" TEXT,               -- Source IP
  "user_agent" TEXT,               -- Client information
  "timestamp" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP
);
```

#### 4. **Security Event Monitoring**
```sql
-- Security incident tracking
CREATE TABLE "security_events" (
  "event_type" SecurityEventType NOT NULL, -- LOGIN_FAILURE, SUSPICIOUS_ACTIVITY, etc.
  "severity" SecuritySeverity NOT NULL,    -- LOW, MEDIUM, HIGH, CRITICAL
  "description" TEXT NOT NULL,
  "metadata" JSON,                         -- Event-specific data
  "ip_address" TEXT,
  "user_agent" TEXT,
  "device_id" TEXT,
  "is_resolved" BOOLEAN DEFAULT false
);
```

### Row-Level Security Implementation

#### Multi-Tenant Data Isolation
```sql
-- Automatic company-level filtering in application layer
function getCompanyFilteredQuery(userId: string, baseQuery: any) {
  return {
    ...baseQuery,
    where: {
      ...baseQuery.where,
      // Automatic company scoping based on user's company
      company: { 
        id: await getUserCompanyId(userId) 
      }
    }
  };
}
```

#### Permission Matrix
```typescript
// Role-based permission system
const ROLE_PERMISSIONS = {
  super_admin: ['*'], // All permissions
  company_admin: ['company.*', 'estate.*', 'user.manage'],
  area_manager: ['estate.view', 'panen.view', 'reporting.*'],
  manager: ['estate.view', 'panen.manage', 'employee.view'],
  asisten: ['panen.approve', 'panen.reject', 'tbs.view'],
  mandor: ['panen.create', 'employee.manage', 'tbs.create'],
  satpam: ['gatecheck.create', 'gatecheck.view']
};
```

---

## Backup & Recovery

### Backup Strategy

#### 1. **Automated Backup Schedule**
```bash
# Production backup schedule
# Full backup: Daily at 2:00 AM
# Incremental backup: Every 4 hours
# Point-in-time recovery: WAL archiving enabled

# Sample backup command
pg_dump \
  --host=$DB_HOST \
  --port=$DB_PORT \
  --username=$DB_USER \
  --dbname=$DB_NAME \
  --format=custom \
  --compress=9 \
  --file="agrinova_backup_$(date +%Y%m%d_%H%M%S).dump"
```

#### 2. **Backup Retention Policy**
```yaml
Retention Schedule:
  Daily Backups: 30 days
  Weekly Backups: 12 weeks  
  Monthly Backups: 12 months
  Annual Backups: 7 years
```

#### 3. **Recovery Procedures**
```bash
# Full database restore
pg_restore \
  --host=$DB_HOST \
  --port=$DB_PORT \
  --username=$DB_USER \
  --dbname=$DB_NAME \
  --clean \
  --if-exists \
  --verbose \
  agrinova_backup_file.dump

# Point-in-time recovery
pg_basebackup -D /var/lib/postgresql/backup \
  -Ft -z -P -W -h $DB_HOST -U $DB_USER
```

### Disaster Recovery Plan

#### RTO/RPO Targets
- **Recovery Time Objective (RTO)**: 4 hours
- **Recovery Point Objective (RPO)**: 1 hour
- **Business Continuity**: Multi-region backup replication

#### Recovery Testing
```bash
# Monthly recovery testing procedure
1. Create test environment from backup
2. Validate data integrity
3. Test critical business functions
4. Measure recovery time
5. Document lessons learned
```

---

## Development & Deployment

### Environment Configuration

#### Development Setup
```bash
# Development database setup
npm run db:setup:dev          # Setup development database
npm run db:migrate:dev        # Apply migrations  
npm run db:seed:dev          # Seed with development data
npm run db:studio            # Open Prisma Studio
```

#### Production Deployment
```bash
# Production deployment process
npm run db:migrate:prod      # Apply pending migrations
npm run db:seed:prod        # Apply production seed data
npm run db:validate:prod    # Validate deployment
npm run db:backup:prod      # Create deployment backup
```

### CI/CD Integration

```yaml
# Database CI/CD pipeline
name: Database Deployment
jobs:
  migration_validation:
    steps:
      - name: Validate Migration Files
        run: npm run db:migrate:validate
      
      - name: Check Migration Safety  
        run: npm run db:migrate:safety-check
      
      - name: Test Rollback Scripts
        run: npm run db:rollback:test
        
  deployment:
    steps:
      - name: Apply Migrations
        run: npm run db:migrate:prod
        
      - name: Validate Deployment
        run: npm run db:validate:prod
        
      - name: Health Check
        run: npm run db:health:prod
```

### Database Monitoring

#### Key Metrics
```typescript
// Production monitoring metrics
interface DatabaseMetrics {
  connectionPool: {
    active: number;
    idle: number;
    waiting: number;
  };
  performance: {
    avgQueryTime: number;
    slowQueries: number;
    deadlocks: number;
  };
  storage: {
    dbSize: string;
    tableSpaces: Record<string, string>;
    indexUsage: number;
  };
  security: {
    failedLogins: number;
    suspiciousActivity: number;
    dataBreachAttempts: number;
  };
}
```

---

## Troubleshooting Guide

### Common Issues & Solutions

#### 1. **Connection Issues**
```bash
# Issue: Cannot connect to database
# Solution: Check connection configuration
npx prisma db:ping  # Test database connectivity

# Check SSL configuration
export NODE_TLS_REJECT_UNAUTHORIZED=0  # Development only

# Verify environment variables
echo $DATABASE_URL
```

#### 2. **Migration Failures**
```bash
# Issue: Migration fails halfway
# Solution: Manual intervention required

# Check migration status
npx prisma migrate status

# Reset migration (CAUTION: Data loss)
npx prisma migrate reset

# Apply specific migration
npx prisma db execute --file migration.sql
```

#### 3. **Performance Issues**
```sql
-- Issue: Slow queries
-- Solution: Analyze query performance

-- Check query execution plan
EXPLAIN ANALYZE SELECT * FROM panen 
WHERE harvest_date >= '2025-01-01';

-- Identify missing indexes
SELECT schemaname, tablename, attname
FROM pg_stats 
WHERE n_distinct > 100 AND correlation < 0.1;

-- Monitor active connections
SELECT count(*) as active_connections 
FROM pg_stat_activity 
WHERE state = 'active';
```

#### 4. **Data Inconsistency**
```sql
-- Issue: Foreign key violations
-- Solution: Data validation queries

-- Check orphaned records
SELECT p.* FROM panen p 
LEFT JOIN blocks b ON p.block_id = b.id 
WHERE b.id IS NULL;

-- Validate sync status consistency
SELECT table_name, sync_status, COUNT(*) 
FROM (
  SELECT 'panen' as table_name, sync_status FROM panen
  UNION ALL
  SELECT 'tbs' as table_name, sync_status FROM tbs
) subq 
GROUP BY table_name, sync_status 
ORDER BY table_name, sync_status;
```

### Maintenance Procedures

#### 1. **Regular Maintenance Tasks**
```sql
-- Weekly maintenance
VACUUM ANALYZE; -- Update table statistics
REINDEX DATABASE agrinova; -- Rebuild indexes

-- Monthly maintenance  
SELECT schemaname, tablename, n_dead_tup, n_live_tup
FROM pg_stat_user_tables
WHERE n_dead_tup > 1000;

-- Clean old audit logs (keep 1 year)
DELETE FROM audit_logs 
WHERE timestamp < NOW() - INTERVAL '1 year';
```

#### 2. **Performance Tuning**
```sql
-- Identify slow queries
SELECT query, mean_time, calls, total_time
FROM pg_stat_statements
WHERE mean_time > 1000
ORDER BY mean_time DESC
LIMIT 10;

-- Index usage analysis
SELECT 
  schemaname, tablename, indexname,
  idx_scan, idx_tup_read, idx_tup_fetch
FROM pg_stat_user_indexes
WHERE idx_scan = 0;
```

---

## Best Practices & Recommendations

### Development Best Practices

1. **Always Use Transactions**: For multi-table operations
2. **Implement Proper Indexing**: Based on query patterns  
3. **Monitor Query Performance**: Use EXPLAIN ANALYZE regularly
4. **Validate Foreign Keys**: Ensure referential integrity
5. **Use Connection Pooling**: Optimize resource usage
6. **Implement Audit Trails**: Track all data changes
7. **Regular Backups**: Automated backup procedures
8. **Security First**: Always validate and sanitize inputs

### Production Recommendations

1. **SSL Required**: Always use encrypted connections
2. **Monitor Performance**: Set up comprehensive monitoring
3. **Regular Maintenance**: Schedule vacuum and reindex operations  
4. **Backup Testing**: Regularly test backup and restore procedures
5. **Security Monitoring**: Monitor for suspicious activities
6. **Capacity Planning**: Monitor storage and connection usage
7. **Documentation**: Keep schema documentation up-to-date
8. **Change Management**: Use proper migration procedures

---

## Conclusion

The Agrinova Database Architecture provides a **robust, scalable, and secure foundation** for palm oil plantation management. With its centralized management approach, comprehensive migration strategy, and enterprise-grade service implementation, the database supports both current operational needs and future growth requirements.

**Key Strengths:**
- ✅ **Enterprise-Grade Architecture**: Comprehensive logging, monitoring, and security
- ✅ **Multi-Tenant Support**: Secure data isolation with flexible access patterns  
- ✅ **Offline-First Ready**: Synchronization tracking and conflict resolution
- ✅ **Scalable Design**: Optimized indexes and query patterns
- ✅ **Migration Management**: Safe, documented, and reversible schema changes
- ✅ **Security Focus**: Comprehensive audit trails and access control

This documentation serves as the authoritative guide for developers, database administrators, and system architects working with the Agrinova database system.

---

*Document Version: 1.0*  
*Last Updated: August 31, 2025*  
*Prepared by: Database Architecture Team*