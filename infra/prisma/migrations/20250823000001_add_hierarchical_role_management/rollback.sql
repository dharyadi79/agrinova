-- Rollback Migration: Remove Hierarchical Role Management System
-- This script safely rolls back the hierarchical role management implementation
-- Date: 2025-08-23

-- Step 1: Drop trigger and function
DROP TRIGGER IF EXISTS trigger_role_assignment_audit ON user_role_assignments;
DROP FUNCTION IF EXISTS log_role_assignment_change();

-- Step 2: Drop all foreign key constraints first
ALTER TABLE "user_role_assignments" DROP CONSTRAINT IF EXISTS "user_role_assignments_user_id_fkey";
ALTER TABLE "user_role_assignments" DROP CONSTRAINT IF EXISTS "user_role_assignments_company_id_fkey";
ALTER TABLE "user_role_assignments" DROP CONSTRAINT IF EXISTS "user_role_assignments_estate_id_fkey";
ALTER TABLE "user_role_assignments" DROP CONSTRAINT IF EXISTS "user_role_assignments_division_id_fkey";
ALTER TABLE "user_role_assignments" DROP CONSTRAINT IF EXISTS "user_role_assignments_assigned_by_id_fkey";
ALTER TABLE "user_role_assignments" DROP CONSTRAINT IF EXISTS "user_role_assignments_revoked_by_id_fkey";

ALTER TABLE "user_management_scopes" DROP CONSTRAINT IF EXISTS "user_management_scopes_manager_id_fkey";
ALTER TABLE "user_management_scopes" DROP CONSTRAINT IF EXISTS "user_management_scopes_company_id_fkey";
ALTER TABLE "user_management_scopes" DROP CONSTRAINT IF EXISTS "user_management_scopes_estate_id_fkey";
ALTER TABLE "user_management_scopes" DROP CONSTRAINT IF EXISTS "user_management_scopes_division_id_fkey";
ALTER TABLE "user_management_scopes" DROP CONSTRAINT IF EXISTS "user_management_scopes_assigned_by_id_fkey";
ALTER TABLE "user_management_scopes" DROP CONSTRAINT IF EXISTS "user_management_scopes_revoked_by_id_fkey";

ALTER TABLE "role_change_audits" DROP CONSTRAINT IF EXISTS "role_change_audits_target_user_id_fkey";
ALTER TABLE "role_change_audits" DROP CONSTRAINT IF EXISTS "role_change_audits_changed_by_id_fkey";
ALTER TABLE "role_change_audits" DROP CONSTRAINT IF EXISTS "role_change_audits_approved_by_id_fkey";

ALTER TABLE "permission_usage_logs" DROP CONSTRAINT IF EXISTS "permission_usage_logs_user_id_fkey";
ALTER TABLE "permission_usage_logs" DROP CONSTRAINT IF EXISTS "permission_usage_logs_company_id_fkey";
ALTER TABLE "permission_usage_logs" DROP CONSTRAINT IF EXISTS "permission_usage_logs_estate_id_fkey";
ALTER TABLE "permission_usage_logs" DROP CONSTRAINT IF EXISTS "permission_usage_logs_division_id_fkey";

ALTER TABLE "compliance_snapshots" DROP CONSTRAINT IF EXISTS "compliance_snapshots_company_id_fkey";
ALTER TABLE "compliance_snapshots" DROP CONSTRAINT IF EXISTS "compliance_snapshots_created_by_id_fkey";

ALTER TABLE "role_assignment_approvals" DROP CONSTRAINT IF EXISTS "role_assignment_approvals_requester_id_fkey";
ALTER TABLE "role_assignment_approvals" DROP CONSTRAINT IF EXISTS "role_assignment_approvals_target_user_id_fkey";
ALTER TABLE "role_assignment_approvals" DROP CONSTRAINT IF EXISTS "role_assignment_approvals_approver_id_fkey";
ALTER TABLE "role_assignment_approvals" DROP CONSTRAINT IF EXISTS "role_assignment_approvals_implemented_by_id_fkey";
ALTER TABLE "role_assignment_approvals" DROP CONSTRAINT IF EXISTS "role_assignment_approvals_requested_company_id_fkey";
ALTER TABLE "role_assignment_approvals" DROP CONSTRAINT IF EXISTS "role_assignment_approvals_requested_estate_id_fkey";
ALTER TABLE "role_assignment_approvals" DROP CONSTRAINT IF EXISTS "role_assignment_approvals_requested_division_id_fkey";
ALTER TABLE "role_assignment_approvals" DROP CONSTRAINT IF EXISTS "role_assignment_approvals_role_assignment_id_fkey";

-- Step 3: Drop all indexes
DROP INDEX IF EXISTS "idx_user_role_assignments_user";
DROP INDEX IF EXISTS "idx_user_role_assignments_role";
DROP INDEX IF EXISTS "idx_user_role_assignments_company";
DROP INDEX IF EXISTS "idx_user_role_assignments_estate";
DROP INDEX IF EXISTS "idx_user_role_assignments_division";
DROP INDEX IF EXISTS "idx_user_role_assignments_active";
DROP INDEX IF EXISTS "idx_user_role_assignments_primary";
DROP INDEX IF EXISTS "idx_user_role_assignments_assigned_by";
DROP INDEX IF EXISTS "idx_user_role_assignments_effective";
DROP INDEX IF EXISTS "idx_user_role_assignments_user_active";
DROP INDEX IF EXISTS "idx_user_role_assignments_role_company";

DROP INDEX IF EXISTS "idx_role_hierarchy_manager";
DROP INDEX IF EXISTS "idx_role_hierarchy_managed";
DROP INDEX IF EXISTS "idx_role_hierarchy_active";

DROP INDEX IF EXISTS "idx_user_management_scope_manager";
DROP INDEX IF EXISTS "idx_user_management_scope_target_role";
DROP INDEX IF EXISTS "idx_user_management_scope_company";
DROP INDEX IF EXISTS "idx_user_management_scope_estate";
DROP INDEX IF EXISTS "idx_user_management_scope_division";
DROP INDEX IF EXISTS "idx_user_management_scope_active";
DROP INDEX IF EXISTS "idx_user_management_scope_manager_active";
DROP INDEX IF EXISTS "idx_user_management_scope_company_role";

DROP INDEX IF EXISTS "idx_role_change_audit_target_user";
DROP INDEX IF EXISTS "idx_role_change_audit_changed_by";
DROP INDEX IF EXISTS "idx_role_change_audit_change_type";
DROP INDEX IF EXISTS "idx_role_change_audit_status";
DROP INDEX IF EXISTS "idx_role_change_audit_requested_at";
DROP INDEX IF EXISTS "idx_role_change_audit_roles";
DROP INDEX IF EXISTS "idx_role_change_audit_target_time";
DROP INDEX IF EXISTS "idx_role_change_audit_changer_time";

DROP INDEX IF EXISTS "idx_permission_usage_log_user";
DROP INDEX IF EXISTS "idx_permission_usage_log_permission";
DROP INDEX IF EXISTS "idx_permission_usage_log_allowed";
DROP INDEX IF EXISTS "idx_permission_usage_log_executed_at";
DROP INDEX IF EXISTS "idx_permission_usage_log_user_time";
DROP INDEX IF EXISTS "idx_permission_usage_log_permission_time";
DROP INDEX IF EXISTS "idx_permission_usage_log_company_permission";

DROP INDEX IF EXISTS "idx_compliance_snapshots_date";
DROP INDEX IF EXISTS "idx_compliance_snapshots_company";
DROP INDEX IF EXISTS "idx_compliance_snapshots_type";
DROP INDEX IF EXISTS "idx_compliance_snapshots_status";
DROP INDEX IF EXISTS "idx_compliance_snapshots_company_date";

DROP INDEX IF EXISTS "idx_role_assignment_approvals_requester";
DROP INDEX IF EXISTS "idx_role_assignment_approvals_target";
DROP INDEX IF EXISTS "idx_role_assignment_approvals_approver";
DROP INDEX IF EXISTS "idx_role_assignment_approvals_status";
DROP INDEX IF EXISTS "idx_role_assignment_approvals_role";
DROP INDEX IF EXISTS "idx_role_assignment_approvals_urgency";
DROP INDEX IF EXISTS "idx_role_assignment_approvals_requested_at";
DROP INDEX IF EXISTS "idx_role_assignment_approvals_status_expires";

-- Step 4: Drop unique constraints
ALTER TABLE "user_role_assignments" DROP CONSTRAINT IF EXISTS "unique_user_role_scope";
ALTER TABLE "role_hierarchy_permissions" DROP CONSTRAINT IF EXISTS "unique_role_hierarchy";

-- Step 5: Drop all tables in dependency order
DROP TABLE IF EXISTS "role_assignment_approvals";
DROP TABLE IF EXISTS "compliance_snapshots";
DROP TABLE IF EXISTS "permission_usage_logs";
DROP TABLE IF EXISTS "role_change_audits";
DROP TABLE IF EXISTS "user_management_scopes";
DROP TABLE IF EXISTS "role_hierarchy_permissions";
DROP TABLE IF EXISTS "user_role_assignments";

-- Step 6: Drop new enums
DROP TYPE IF EXISTS "ApprovalUrgency";
DROP TYPE IF EXISTS "ApprovalStatus";
DROP TYPE IF EXISTS "SnapshotStatus";
DROP TYPE IF EXISTS "ComplianceSnapshotType";
DROP TYPE IF EXISTS "ChangeStatus";
DROP TYPE IF EXISTS "RoleChangeType";

-- Step 7: Note about data preservation
-- IMPORTANT: The original company_admins table is preserved
-- If you need to restore the old role assignments, they are still available
-- The migration created new role assignments without removing the old ones

-- Verification query to check rollback success:
-- SELECT count(*) FROM information_schema.tables 
-- WHERE table_schema = 'public' 
-- AND table_name IN ('user_role_assignments', 'role_hierarchy_permissions', 'user_management_scopes', 
--                    'role_change_audits', 'permission_usage_logs', 'compliance_snapshots', 
--                    'role_assignment_approvals');
-- This should return 0 if rollback was successful