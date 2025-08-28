# Hierarchical Role Management Migration

## Overview
This migration introduces a comprehensive hierarchical role management system for the Agrinova platform, enabling sophisticated multi-level access control with complete audit capabilities.

## Migration Details
- **Migration ID**: `20250823000001_add_hierarchical_role_management`
- **Date**: 2025-08-23
- **Type**: Schema Enhancement
- **Scope**: Role Management System

## What This Migration Does

### 1. New Tables Created

#### Core Role Management
- **`user_role_assignments`** - Central role assignment table with hierarchical scope restrictions
- **`role_hierarchy_permissions`** - Defines what each role can manage within the hierarchy
- **`user_management_scopes`** - Granular control over user management permissions

#### Audit & Compliance
- **`role_change_audits`** - Complete audit trail for all role changes
- **`permission_usage_logs`** - Track permission usage patterns for security analysis
- **`compliance_snapshots`** - Point-in-time compliance reporting
- **`role_assignment_approvals`** - Approval workflow for sensitive role changes

### 2. New Enums
- `RoleChangeType` - Types of role changes for audit tracking
- `ChangeStatus` - Status of role change operations
- `ComplianceSnapshotType` - Types of compliance snapshots
- `SnapshotStatus` - Status of snapshot generation
- `ApprovalStatus` - Status of approval requests
- `ApprovalUrgency` - Urgency levels for approval requests

### 3. Enhanced Features

#### Hierarchical Permissions
- Super-Admin can manage Company-Admin roles globally
- Company-Admin can manage all roles within assigned companies
- Area-Manager and Manager retain backup management capabilities
- Granular scope control (Company/Estate/Division levels)

#### Audit & Security
- Automatic audit logging via database triggers
- Permission usage tracking for security analysis
- Complete change history with before/after states
- IP address and session tracking

#### Compliance
- Automated compliance snapshot generation
- Policy violation detection
- Recommendation engine for improvements
- Configurable reporting schedules

### 4. Performance Optimizations
- Strategic indexing for hierarchical queries
- Composite indexes for common query patterns
- Optimized foreign key relationships
- Efficient audit log queries

## Data Migration

### Existing Data Preservation
- All existing `company_admins` data is preserved
- Automatic migration to new role assignment system
- No data loss during migration
- Backward compatibility maintained

### Migration Steps
1. Creates new schema structure
2. Migrates existing company admin assignments
3. Creates default management scopes
4. Establishes default role hierarchy rules
5. Sets up automatic audit logging

## Configuration

### Default Role Hierarchy Rules
```sql
SUPER_ADMIN -> COMPANY_ADMIN (cross-company)
COMPANY_ADMIN -> AREA_MANAGER, MANAGER, ASISTEN, MANDOR, SATPAM (same company)
AREA_MANAGER -> MANAGER, ASISTEN, MANDOR, SATPAM (same estate)
MANAGER -> ASISTEN, MANDOR, SATPAM (same division)
```

### Automatic Triggers
- Role assignment changes trigger audit logging
- All changes include IP, session, and timestamp information
- Complete before/after state capture

## Usage Examples

### Check User Role Assignments
```sql
SELECT ura.*, u.username, c.name as company_name, e.name as estate_name, d.name as division_name
FROM user_role_assignments ura
JOIN users u ON ura.user_id = u.id
LEFT JOIN companies c ON ura.company_id = c.id
LEFT JOIN estates e ON ura.estate_id = e.id
LEFT JOIN divisis d ON ura.division_id = d.id
WHERE ura.is_active = true;
```

### View Role Change History
```sql
SELECT rca.*, 
       target.username as target_user, 
       changer.username as changed_by_user
FROM role_change_audits rca
JOIN users target ON rca.target_user_id = target.id
JOIN users changer ON rca.changed_by_id = changer.id
ORDER BY rca.requested_at DESC;
```

### Check Management Permissions
```sql
SELECT ums.*, 
       manager.username as manager_name,
       c.name as company_scope,
       e.name as estate_scope,
       d.name as division_scope
FROM user_management_scopes ums
JOIN users manager ON ums.manager_id = manager.id
LEFT JOIN companies c ON ums.company_id = c.id
LEFT JOIN estates e ON ums.estate_id = e.id
LEFT JOIN divisis d ON ums.division_id = d.id
WHERE ums.is_active = true;
```

## Rollback Strategy

### Safe Rollback
- Rollback script provided: `rollback.sql`
- Original `company_admins` table preserved
- No data loss during rollback
- Complete cleanup of new schema elements

### Rollback Steps
1. Run `rollback.sql` to remove new tables
2. Original role system remains functional
3. All historical data preserved
4. Application code changes needed for complete rollback

## Monitoring & Maintenance

### Performance Monitoring
```sql
-- Check index usage
SELECT schemaname, tablename, indexname, idx_scan, idx_tup_read, idx_tup_fetch
FROM pg_stat_user_indexes 
WHERE schemaname = 'public'
AND tablename LIKE '%role%';

-- Monitor table sizes
SELECT tablename, n_tup_ins, n_tup_upd, n_tup_del
FROM pg_stat_user_tables
WHERE tablename LIKE '%role%';
```

### Audit Log Cleanup
```sql
-- Clean old audit logs (example: older than 1 year)
DELETE FROM role_change_audits 
WHERE requested_at < NOW() - INTERVAL '1 year';

DELETE FROM permission_usage_logs 
WHERE executed_at < NOW() - INTERVAL '1 year';
```

## Security Considerations

### Access Control
- All role changes require proper authorization
- Audit trail cannot be modified by users
- Permission usage logged for security analysis
- IP and session tracking for forensics

### Data Privacy
- Sensitive data properly encrypted
- Audit logs contain minimal PII
- Compliance with data retention policies
- Secure deletion of old logs

## Next Steps

### Application Integration
1. Update NestJS services to use new role system
2. Modify authentication guards and decorators
3. Update web dashboard role management UI
4. Test mobile app offline sync with new schema

### Advanced Features
1. Configure compliance reporting schedules
2. Set up automated policy violation alerts
3. Implement approval workflow notifications
4. Create role analytics dashboards

## Support & Troubleshooting

### Common Issues
- Foreign key constraint violations: Check user existence
- Permission denied: Verify role hierarchy rules
- Audit log size: Implement regular cleanup schedule
- Query performance: Monitor and optimize indexes

### Debugging Queries
```sql
-- Check role hierarchy violations
SELECT * FROM role_hierarchy_permissions 
WHERE is_active = true 
AND manager_role = 'SPECIFIC_ROLE';

-- Find orphaned role assignments
SELECT ura.* FROM user_role_assignments ura
LEFT JOIN users u ON ura.user_id = u.id
WHERE u.id IS NULL;
```

## Change Log
- v1.0.0 - Initial hierarchical role management implementation
- Comprehensive audit system with automatic logging
- Performance-optimized schema with strategic indexing
- Complete rollback capability with data preservation