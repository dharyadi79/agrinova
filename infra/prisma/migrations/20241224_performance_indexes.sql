-- Performance optimization indexes for Agrinova database
-- Execute after main schema migration

-- ================================
-- HARVEST (PANEN) PERFORMANCE INDEXES
-- ================================

-- Compound index for common harvest queries (status + date + mandor)
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_panen_compound_queries 
ON "Panen" (status, "harvestDate" DESC, "mandorId") 
WHERE "deletedAt" IS NULL;

-- Index for pending approvals by divisi/estate
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_panen_pending_approvals 
ON "Panen" (status, "createdAt" DESC) 
WHERE status = 'PENDING' AND "deletedAt" IS NULL;

-- Index for sync operations
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_panen_sync_status 
ON "Panen" ("syncStatus", "updatedAt" DESC) 
WHERE "syncStatus" IN ('PENDING', 'FAILED');

-- Index for mandor's harvest history
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_panen_mandor_history 
ON "Panen" ("mandorId", "harvestDate" DESC, status) 
WHERE "deletedAt" IS NULL;

-- Partial index for approved harvests (most queried)
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_panen_approved_reports 
ON "Panen" ("harvestDate" DESC, "blockId", "totalWeight") 
WHERE status = 'APPROVED' AND "deletedAt" IS NULL;

-- ================================
-- TBS PERFORMANCE INDEXES
-- ================================

-- Index for TBS by harvest
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_tbs_panen_employee 
ON "TBS" ("panenId", "employeeId", "tbsWeight");

-- Index for employee productivity queries
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_tbs_employee_performance 
ON "TBS" ("employeeId", "createdAt" DESC, "tbsCount", "tbsWeight") 
WHERE "deletedAt" IS NULL;

-- Sync index for TBS
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_tbs_sync 
ON "TBS" ("syncStatus", "updatedAt" DESC);

-- ================================
-- USER & ROLE PERFORMANCE INDEXES  
-- ================================

-- Active users by role and company
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_users_active_by_role 
ON "User" (role, "companyId", "isActive") 
WHERE "isActive" = true AND "deletedAt" IS NULL;

-- User authentication lookups
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_users_auth_lookup 
ON "User" (email, "isActive") 
WHERE "isActive" = true AND "deletedAt" IS NULL;

-- User sessions for security monitoring
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_user_sessions_active 
ON "UserSession" ("userId", "isActive", "expiresAt") 
WHERE "isActive" = true;

-- ================================
-- ASSIGNMENT PERFORMANCE INDEXES
-- ================================

-- Estate assignments by user
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_estate_assignments_user 
ON "EstateAssignment" ("userId", "isActive", "estateId") 
WHERE "isActive" = true;

-- Divisi assignments by user  
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_divisi_assignments_user 
ON "DivisiAssignment" ("userId", "isActive", "divisiId") 
WHERE "isActive" = true;

-- Manager assignments for reporting
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_area_manager_companies 
ON "AreaManagerCompany" ("userId", "isActive", "companyId") 
WHERE "isActive" = true;

-- ================================
-- ORGANIZATIONAL STRUCTURE INDEXES
-- ================================

-- Blocks by divisi for hierarchy queries
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_blocks_by_divisi 
ON "Block" ("divisiId", "isActive", name) 
WHERE "isActive" = true AND "deletedAt" IS NULL;

-- Divisi by estate
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_divisi_by_estate 
ON "Divisi" ("estateId", "isActive", name) 
WHERE "isActive" = true AND "deletedAt" IS NULL;

-- Estate by company
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_estates_by_company 
ON "Estate" ("companyId", "isActive", name) 
WHERE "isActive" = true AND "deletedAt" IS NULL;

-- ================================
-- GATE CHECK PERFORMANCE INDEXES
-- ================================

-- Gate check by estate and date
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_gate_check_estate_date 
ON "GateCheck" ("estateId", "timestamp" DESC, "gateType") 
WHERE "deletedAt" IS NULL;

-- Gate check by truck plate (for tracking)
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_gate_check_truck_tracking 
ON "GateCheck" ("truckPlate", "timestamp" DESC, "gateType") 
WHERE "deletedAt" IS NULL;

-- Gate check sync status
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_gate_check_sync 
ON "GateCheck" ("syncStatus", "updatedAt" DESC);

-- ================================
-- EMPLOYEE PERFORMANCE INDEXES
-- ================================

-- Active employees by company
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_employees_active_company 
ON "Employee" ("companyId", "isActive", name) 
WHERE "isActive" = true AND "deletedAt" IS NULL;

-- Employee work history (for TBS lookup)
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_employees_for_harvest 
ON "Employee" (id, "companyId", "isActive") 
WHERE "isActive" = true;

-- ================================
-- AUDIT & LOGGING INDEXES
-- ================================

-- Audit logs by entity for compliance
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_audit_logs_entity 
ON "AuditLog" ("entityType", "entityId", "timestamp" DESC);

-- Audit logs by user for activity tracking
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_audit_logs_user_activity 
ON "AuditLog" ("userId", "timestamp" DESC, action) 
WHERE "userId" IS NOT NULL;

-- System logs by level and context
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_system_logs_monitoring 
ON "SystemLog" (level, context, "timestamp" DESC) 
WHERE level IN ('error', 'warn');

-- Security events for threat monitoring
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_security_events_monitoring 
ON "SecurityEvent" (type, "timestamp" DESC, "userId") 
WHERE type IN ('LOGIN_FAILURE', 'PERMISSION_DENIED', 'SUSPICIOUS_ACTIVITY');

-- ================================
-- NOTIFICATION INDEXES
-- ================================

-- User notifications (unread first)
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_notifications_user_unread 
ON "Notification" ("userId", "isRead", "createdAt" DESC);

-- Notification cleanup (for expired notifications)
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_notifications_expired 
ON "Notification" ("expiresAt") 
WHERE "expiresAt" IS NOT NULL;

-- ================================
-- SPATIAL INDEXES (if using PostGIS)
-- ================================

-- Spatial index for harvest locations (if coordinates are used)
-- Note: This requires PostGIS extension
-- CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_panen_spatial 
-- ON "Panen" USING GIST (
--   ST_Point(
--     CAST(coordinates->>'longitude' AS FLOAT), 
--     CAST(coordinates->>'latitude' AS FLOAT)
--   )
-- ) WHERE coordinates IS NOT NULL;

-- ================================
-- PARTIAL INDEXES FOR EFFICIENCY
-- ================================

-- Only index active/valid records to save space and improve performance

-- FCM tokens (only active)
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_fcm_tokens_active 
ON "FCMToken" ("userId", "isActive") 
WHERE "isActive" = true;

-- Device registrations (only active)
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_device_registrations_active 
ON "DeviceRegistration" ("userId", "isActive", "deviceId") 
WHERE "isActive" = true;

-- ================================
-- COMPOSITE INDEXES FOR COMPLEX QUERIES
-- ================================

-- Harvest approval workflow (asisten dashboard)
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_harvest_approval_workflow 
ON "Panen" ("createdAt" DESC, status, "blockId") 
WHERE status = 'PENDING' AND "deletedAt" IS NULL;

-- Harvest productivity reports
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_harvest_productivity_reports 
ON "Panen" ("harvestDate", "blockId", "totalTbs", "totalWeight") 
WHERE status = 'APPROVED' AND "deletedAt" IS NULL;

-- Employee productivity analysis
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_employee_productivity_analysis 
ON "TBS" ("employeeId", "createdAt" DESC, "tbsCount", "tbsWeight") 
WHERE "deletedAt" IS NULL;

-- ================================
-- STATS AND MAINTENANCE
-- ================================

-- Update table statistics after index creation
ANALYZE "Panen";
ANALYZE "TBS"; 
ANALYZE "User";
ANALYZE "Block";
ANALYZE "Employee";
ANALYZE "GateCheck";
ANALYZE "AuditLog";
ANALYZE "SystemLog";
ANALYZE "Notification";

-- Check index usage (run periodically to monitor)
-- SELECT schemaname, tablename, indexname, idx_tup_read, idx_tup_fetch 
-- FROM pg_stat_user_indexes 
-- WHERE schemaname = 'public' 
-- ORDER BY idx_tup_read DESC;

COMMIT;