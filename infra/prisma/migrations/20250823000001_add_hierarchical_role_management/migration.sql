-- Migration: Add Hierarchical Role Management System
-- This migration adds comprehensive role management with hierarchical permissions
-- Date: 2025-08-23

-- Step 1: Create new enums for role management
CREATE TYPE "RoleChangeType" AS ENUM ('ROLE_ASSIGNED', 'ROLE_UPDATED', 'ROLE_REVOKED', 'SCOPE_EXPANDED', 'SCOPE_REDUCED', 'ROLE_ACTIVATED', 'ROLE_DEACTIVATED', 'PERMISSION_GRANTED', 'PERMISSION_REVOKED');

CREATE TYPE "ChangeStatus" AS ENUM ('PENDING', 'IN_PROGRESS', 'COMPLETED', 'FAILED', 'ROLLED_BACK', 'REQUIRES_APPROVAL');

CREATE TYPE "ComplianceSnapshotType" AS ENUM ('DAILY', 'WEEKLY', 'MONTHLY', 'QUARTERLY', 'ANNUAL', 'AUDIT', 'INCIDENT_RESPONSE');

CREATE TYPE "SnapshotStatus" AS ENUM ('PENDING', 'IN_PROGRESS', 'COMPLETED', 'FAILED', 'EXPIRED');

CREATE TYPE "ApprovalStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'EXPIRED', 'WITHDRAWN', 'IMPLEMENTED');

CREATE TYPE "ApprovalUrgency" AS ENUM ('LOW', 'NORMAL', 'HIGH', 'CRITICAL');

-- Step 2: Create user_role_assignments table
CREATE TABLE "user_role_assignments" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "role" "UserRole" NOT NULL,
    "company_id" TEXT,
    "estate_id" TEXT,
    "division_id" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_primary" BOOLEAN NOT NULL DEFAULT false,
    "priority" INTEGER NOT NULL DEFAULT 1,
    "assigned_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "effective_from" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "effective_until" TIMESTAMP(3),
    "revoked_at" TIMESTAMP(3),
    "revoked_reason" TEXT,
    "assigned_by_id" TEXT NOT NULL,
    "revoked_by_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "sync_status" "SyncStatus" NOT NULL DEFAULT 'SYNCED',
    "synced_at" TIMESTAMP(3),
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "user_role_assignments_pkey" PRIMARY KEY ("id")
);

-- Step 3: Create role_hierarchy_permissions table
CREATE TABLE "role_hierarchy_permissions" (
    "id" TEXT NOT NULL,
    "manager_role" "UserRole" NOT NULL,
    "managed_role" "UserRole" NOT NULL,
    "can_manage_in_same_company" BOOLEAN NOT NULL DEFAULT true,
    "can_manage_in_same_estate" BOOLEAN NOT NULL DEFAULT false,
    "can_manage_in_same_division" BOOLEAN NOT NULL DEFAULT false,
    "can_manage_across_hierarchy" BOOLEAN NOT NULL DEFAULT false,
    "can_create" BOOLEAN NOT NULL DEFAULT true,
    "can_update" BOOLEAN NOT NULL DEFAULT true,
    "can_delete" BOOLEAN NOT NULL DEFAULT false,
    "can_activate" BOOLEAN NOT NULL DEFAULT true,
    "can_deactivate" BOOLEAN NOT NULL DEFAULT true,
    "can_assign_scope" BOOLEAN NOT NULL DEFAULT true,
    "can_delegate_permission" BOOLEAN NOT NULL DEFAULT false,
    "requires_approval" BOOLEAN NOT NULL DEFAULT false,
    "max_assignments" INTEGER,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "role_hierarchy_permissions_pkey" PRIMARY KEY ("id")
);

-- Step 4: Create user_management_scopes table
CREATE TABLE "user_management_scopes" (
    "id" TEXT NOT NULL,
    "manager_id" TEXT NOT NULL,
    "target_role" "UserRole",
    "company_id" TEXT,
    "estate_id" TEXT,
    "division_id" TEXT,
    "can_create_users" BOOLEAN NOT NULL DEFAULT true,
    "can_update_users" BOOLEAN NOT NULL DEFAULT true,
    "can_delete_users" BOOLEAN NOT NULL DEFAULT false,
    "can_assign_roles" BOOLEAN NOT NULL DEFAULT true,
    "can_revoke_roles" BOOLEAN NOT NULL DEFAULT true,
    "can_change_scope" BOOLEAN NOT NULL DEFAULT true,
    "can_view_audit_log" BOOLEAN NOT NULL DEFAULT false,
    "max_users_can_manage" INTEGER,
    "requires_approval" BOOLEAN NOT NULL DEFAULT false,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "assigned_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "assigned_by_id" TEXT NOT NULL,
    "revoked_at" TIMESTAMP(3),
    "revoked_by_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "user_management_scopes_pkey" PRIMARY KEY ("id")
);

-- Step 5: Create role_change_audits table
CREATE TABLE "role_change_audits" (
    "id" TEXT NOT NULL,
    "target_user_id" TEXT NOT NULL,
    "changed_by_id" TEXT NOT NULL,
    "change_type" "RoleChangeType" NOT NULL,
    "old_role" "UserRole",
    "new_role" "UserRole",
    "old_company_id" TEXT,
    "new_company_id" TEXT,
    "old_estate_id" TEXT,
    "new_estate_id" TEXT,
    "old_division_id" TEXT,
    "new_division_id" TEXT,
    "reason" TEXT,
    "approved_by_id" TEXT,
    "approval_required" BOOLEAN NOT NULL DEFAULT false,
    "status" "ChangeStatus" NOT NULL DEFAULT 'COMPLETED',
    "ip_address" TEXT,
    "user_agent" TEXT,
    "platform" "PlatformType",
    "session_id" TEXT,
    "requested_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completed_at" TIMESTAMP(3),
    "approved_at" TIMESTAMP(3),
    "previous_state" JSONB,
    "new_state" JSONB,
    "metadata" JSONB,

    CONSTRAINT "role_change_audits_pkey" PRIMARY KEY ("id")
);

-- Step 6: Create permission_usage_logs table
CREATE TABLE "permission_usage_logs" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "permission" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "target_resource" TEXT,
    "target_id" TEXT,
    "company_id" TEXT,
    "estate_id" TEXT,
    "division_id" TEXT,
    "was_allowed" BOOLEAN NOT NULL,
    "denial_reason" TEXT,
    "ip_address" TEXT,
    "user_agent" TEXT,
    "platform" "PlatformType",
    "session_id" TEXT,
    "executed_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "response_time_ms" INTEGER,
    "metadata" JSONB,

    CONSTRAINT "permission_usage_logs_pkey" PRIMARY KEY ("id")
);

-- Step 7: Create compliance_snapshots table
CREATE TABLE "compliance_snapshots" (
    "id" TEXT NOT NULL,
    "snapshot_date" TIMESTAMP(3) NOT NULL,
    "company_id" TEXT,
    "created_by_id" TEXT NOT NULL,
    "snapshot_type" "ComplianceSnapshotType" NOT NULL,
    "status" "SnapshotStatus" NOT NULL DEFAULT 'COMPLETED',
    "total_users" INTEGER NOT NULL,
    "active_users" INTEGER NOT NULL,
    "role_distribution" JSONB NOT NULL,
    "scope_distribution" JSONB NOT NULL,
    "recent_changes" JSONB NOT NULL,
    "compliance_score" DECIMAL(65,30),
    "violations" JSONB,
    "recommendations" JSONB,
    "data_file_path" TEXT,
    "report_file_path" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completed_at" TIMESTAMP(3),

    CONSTRAINT "compliance_snapshots_pkey" PRIMARY KEY ("id")
);

-- Step 8: Create role_assignment_approvals table
CREATE TABLE "role_assignment_approvals" (
    "id" TEXT NOT NULL,
    "requester_id" TEXT NOT NULL,
    "target_user_id" TEXT NOT NULL,
    "requested_role" "UserRole" NOT NULL,
    "requested_company_id" TEXT,
    "requested_estate_id" TEXT,
    "requested_division_id" TEXT,
    "status" "ApprovalStatus" NOT NULL DEFAULT 'PENDING',
    "approver_id" TEXT,
    "reason" TEXT NOT NULL,
    "justification" TEXT,
    "urgency" "ApprovalUrgency" NOT NULL DEFAULT 'NORMAL',
    "expires_at" TIMESTAMP(3),
    "approved_at" TIMESTAMP(3),
    "rejected_at" TIMESTAMP(3),
    "rejection_reason" TEXT,
    "approver_comments" TEXT,
    "implemented_at" TIMESTAMP(3),
    "implemented_by_id" TEXT,
    "role_assignment_id" TEXT,
    "requested_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "role_assignment_approvals_pkey" PRIMARY KEY ("id")
);

-- Step 9: Create unique constraints
ALTER TABLE "user_role_assignments" ADD CONSTRAINT "unique_user_role_scope" UNIQUE ("user_id", "role", "company_id", "estate_id", "division_id");
ALTER TABLE "role_hierarchy_permissions" ADD CONSTRAINT "unique_role_hierarchy" UNIQUE ("manager_role", "managed_role");

-- Step 10: Create indexes for optimal performance

-- user_role_assignments indexes
CREATE INDEX "idx_user_role_assignments_user" ON "user_role_assignments"("user_id");
CREATE INDEX "idx_user_role_assignments_role" ON "user_role_assignments"("role");
CREATE INDEX "idx_user_role_assignments_company" ON "user_role_assignments"("company_id");
CREATE INDEX "idx_user_role_assignments_estate" ON "user_role_assignments"("estate_id");
CREATE INDEX "idx_user_role_assignments_division" ON "user_role_assignments"("division_id");
CREATE INDEX "idx_user_role_assignments_active" ON "user_role_assignments"("is_active");
CREATE INDEX "idx_user_role_assignments_primary" ON "user_role_assignments"("is_primary");
CREATE INDEX "idx_user_role_assignments_assigned_by" ON "user_role_assignments"("assigned_by_id");
CREATE INDEX "idx_user_role_assignments_effective" ON "user_role_assignments"("effective_from", "effective_until");
CREATE INDEX "idx_user_role_assignments_user_active" ON "user_role_assignments"("user_id", "is_active");
CREATE INDEX "idx_user_role_assignments_role_company" ON "user_role_assignments"("role", "company_id", "is_active");

-- role_hierarchy_permissions indexes
CREATE INDEX "idx_role_hierarchy_manager" ON "role_hierarchy_permissions"("manager_role");
CREATE INDEX "idx_role_hierarchy_managed" ON "role_hierarchy_permissions"("managed_role");
CREATE INDEX "idx_role_hierarchy_active" ON "role_hierarchy_permissions"("is_active");

-- user_management_scopes indexes
CREATE INDEX "idx_user_management_scope_manager" ON "user_management_scopes"("manager_id");
CREATE INDEX "idx_user_management_scope_target_role" ON "user_management_scopes"("target_role");
CREATE INDEX "idx_user_management_scope_company" ON "user_management_scopes"("company_id");
CREATE INDEX "idx_user_management_scope_estate" ON "user_management_scopes"("estate_id");
CREATE INDEX "idx_user_management_scope_division" ON "user_management_scopes"("division_id");
CREATE INDEX "idx_user_management_scope_active" ON "user_management_scopes"("is_active");
CREATE INDEX "idx_user_management_scope_manager_active" ON "user_management_scopes"("manager_id", "is_active");
CREATE INDEX "idx_user_management_scope_company_role" ON "user_management_scopes"("company_id", "target_role", "is_active");

-- role_change_audits indexes
CREATE INDEX "idx_role_change_audit_target_user" ON "role_change_audits"("target_user_id");
CREATE INDEX "idx_role_change_audit_changed_by" ON "role_change_audits"("changed_by_id");
CREATE INDEX "idx_role_change_audit_change_type" ON "role_change_audits"("change_type");
CREATE INDEX "idx_role_change_audit_status" ON "role_change_audits"("status");
CREATE INDEX "idx_role_change_audit_requested_at" ON "role_change_audits"("requested_at");
CREATE INDEX "idx_role_change_audit_roles" ON "role_change_audits"("old_role", "new_role");
CREATE INDEX "idx_role_change_audit_target_time" ON "role_change_audits"("target_user_id", "requested_at");
CREATE INDEX "idx_role_change_audit_changer_time" ON "role_change_audits"("changed_by_id", "requested_at");

-- permission_usage_logs indexes
CREATE INDEX "idx_permission_usage_log_user" ON "permission_usage_logs"("user_id");
CREATE INDEX "idx_permission_usage_log_permission" ON "permission_usage_logs"("permission");
CREATE INDEX "idx_permission_usage_log_allowed" ON "permission_usage_logs"("was_allowed");
CREATE INDEX "idx_permission_usage_log_executed_at" ON "permission_usage_logs"("executed_at");
CREATE INDEX "idx_permission_usage_log_user_time" ON "permission_usage_logs"("user_id", "executed_at");
CREATE INDEX "idx_permission_usage_log_permission_time" ON "permission_usage_logs"("permission", "executed_at");
CREATE INDEX "idx_permission_usage_log_company_permission" ON "permission_usage_logs"("company_id", "permission");

-- compliance_snapshots indexes
CREATE INDEX "idx_compliance_snapshots_date" ON "compliance_snapshots"("snapshot_date");
CREATE INDEX "idx_compliance_snapshots_company" ON "compliance_snapshots"("company_id");
CREATE INDEX "idx_compliance_snapshots_type" ON "compliance_snapshots"("snapshot_type");
CREATE INDEX "idx_compliance_snapshots_status" ON "compliance_snapshots"("status");
CREATE INDEX "idx_compliance_snapshots_company_date" ON "compliance_snapshots"("company_id", "snapshot_date");

-- role_assignment_approvals indexes
CREATE INDEX "idx_role_assignment_approvals_requester" ON "role_assignment_approvals"("requester_id");
CREATE INDEX "idx_role_assignment_approvals_target" ON "role_assignment_approvals"("target_user_id");
CREATE INDEX "idx_role_assignment_approvals_approver" ON "role_assignment_approvals"("approver_id");
CREATE INDEX "idx_role_assignment_approvals_status" ON "role_assignment_approvals"("status");
CREATE INDEX "idx_role_assignment_approvals_role" ON "role_assignment_approvals"("requested_role");
CREATE INDEX "idx_role_assignment_approvals_urgency" ON "role_assignment_approvals"("urgency");
CREATE INDEX "idx_role_assignment_approvals_requested_at" ON "role_assignment_approvals"("requested_at");
CREATE INDEX "idx_role_assignment_approvals_status_expires" ON "role_assignment_approvals"("status", "expires_at");

-- Step 11: Add foreign key constraints
-- user_role_assignments foreign keys
ALTER TABLE "user_role_assignments" ADD CONSTRAINT "user_role_assignments_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "user_role_assignments" ADD CONSTRAINT "user_role_assignments_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "user_role_assignments" ADD CONSTRAINT "user_role_assignments_estate_id_fkey" FOREIGN KEY ("estate_id") REFERENCES "estates"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "user_role_assignments" ADD CONSTRAINT "user_role_assignments_division_id_fkey" FOREIGN KEY ("division_id") REFERENCES "divisis"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "user_role_assignments" ADD CONSTRAINT "user_role_assignments_assigned_by_id_fkey" FOREIGN KEY ("assigned_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "user_role_assignments" ADD CONSTRAINT "user_role_assignments_revoked_by_id_fkey" FOREIGN KEY ("revoked_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- user_management_scopes foreign keys
ALTER TABLE "user_management_scopes" ADD CONSTRAINT "user_management_scopes_manager_id_fkey" FOREIGN KEY ("manager_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "user_management_scopes" ADD CONSTRAINT "user_management_scopes_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "user_management_scopes" ADD CONSTRAINT "user_management_scopes_estate_id_fkey" FOREIGN KEY ("estate_id") REFERENCES "estates"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "user_management_scopes" ADD CONSTRAINT "user_management_scopes_division_id_fkey" FOREIGN KEY ("division_id") REFERENCES "divisis"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "user_management_scopes" ADD CONSTRAINT "user_management_scopes_assigned_by_id_fkey" FOREIGN KEY ("assigned_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "user_management_scopes" ADD CONSTRAINT "user_management_scopes_revoked_by_id_fkey" FOREIGN KEY ("revoked_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- role_change_audits foreign keys
ALTER TABLE "role_change_audits" ADD CONSTRAINT "role_change_audits_target_user_id_fkey" FOREIGN KEY ("target_user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "role_change_audits" ADD CONSTRAINT "role_change_audits_changed_by_id_fkey" FOREIGN KEY ("changed_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "role_change_audits" ADD CONSTRAINT "role_change_audits_approved_by_id_fkey" FOREIGN KEY ("approved_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- permission_usage_logs foreign keys
ALTER TABLE "permission_usage_logs" ADD CONSTRAINT "permission_usage_logs_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "permission_usage_logs" ADD CONSTRAINT "permission_usage_logs_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "permission_usage_logs" ADD CONSTRAINT "permission_usage_logs_estate_id_fkey" FOREIGN KEY ("estate_id") REFERENCES "estates"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "permission_usage_logs" ADD CONSTRAINT "permission_usage_logs_division_id_fkey" FOREIGN KEY ("division_id") REFERENCES "divisis"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- compliance_snapshots foreign keys
ALTER TABLE "compliance_snapshots" ADD CONSTRAINT "compliance_snapshots_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "compliance_snapshots" ADD CONSTRAINT "compliance_snapshots_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- role_assignment_approvals foreign keys
ALTER TABLE "role_assignment_approvals" ADD CONSTRAINT "role_assignment_approvals_requester_id_fkey" FOREIGN KEY ("requester_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "role_assignment_approvals" ADD CONSTRAINT "role_assignment_approvals_target_user_id_fkey" FOREIGN KEY ("target_user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "role_assignment_approvals" ADD CONSTRAINT "role_assignment_approvals_approver_id_fkey" FOREIGN KEY ("approver_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "role_assignment_approvals" ADD CONSTRAINT "role_assignment_approvals_implemented_by_id_fkey" FOREIGN KEY ("implemented_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "role_assignment_approvals" ADD CONSTRAINT "role_assignment_approvals_requested_company_id_fkey" FOREIGN KEY ("requested_company_id") REFERENCES "companies"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "role_assignment_approvals" ADD CONSTRAINT "role_assignment_approvals_requested_estate_id_fkey" FOREIGN KEY ("requested_estate_id") REFERENCES "estates"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "role_assignment_approvals" ADD CONSTRAINT "role_assignment_approvals_requested_division_id_fkey" FOREIGN KEY ("requested_division_id") REFERENCES "divisis"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "role_assignment_approvals" ADD CONSTRAINT "role_assignment_approvals_role_assignment_id_fkey" FOREIGN KEY ("role_assignment_id") REFERENCES "user_role_assignments"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Step 12: Insert default role hierarchy permissions
INSERT INTO "role_hierarchy_permissions" ("id", "manager_role", "managed_role", "can_manage_in_same_company", "can_manage_in_same_estate", "can_manage_in_same_division", "can_manage_across_hierarchy") VALUES

-- Super Admin can manage Company Admins across all companies
(gen_random_uuid(), 'SUPER_ADMIN', 'COMPANY_ADMIN', true, false, false, true),
(gen_random_uuid(), 'SUPER_ADMIN', 'ADMIN', true, false, false, true),

-- Company Admin can manage all roles within their company
(gen_random_uuid(), 'COMPANY_ADMIN', 'AREA_MANAGER', true, false, false, false),
(gen_random_uuid(), 'COMPANY_ADMIN', 'MANAGER', true, false, false, false),
(gen_random_uuid(), 'COMPANY_ADMIN', 'ASISTEN', true, false, false, false),
(gen_random_uuid(), 'COMPANY_ADMIN', 'MANDOR', true, false, false, false),
(gen_random_uuid(), 'COMPANY_ADMIN', 'SATPAM', true, false, false, false),
(gen_random_uuid(), 'COMPANY_ADMIN', 'ADMIN', true, false, false, false),

-- Area Manager can manage roles within same estate
(gen_random_uuid(), 'AREA_MANAGER', 'MANAGER', true, true, false, false),
(gen_random_uuid(), 'AREA_MANAGER', 'ASISTEN', true, true, false, false),
(gen_random_uuid(), 'AREA_MANAGER', 'MANDOR', true, true, false, false),
(gen_random_uuid(), 'AREA_MANAGER', 'SATPAM', true, true, false, false),

-- Manager can manage roles within same division
(gen_random_uuid(), 'MANAGER', 'ASISTEN', true, true, true, false),
(gen_random_uuid(), 'MANAGER', 'MANDOR', true, true, true, false),
(gen_random_uuid(), 'MANAGER', 'SATPAM', true, true, true, false);

-- Step 13: Create data migration from existing company_admins table
-- Migrate existing company_admins to new role assignment system
INSERT INTO "user_role_assignments" (
    "id", 
    "user_id", 
    "role", 
    "company_id", 
    "is_active", 
    "is_primary", 
    "assigned_by_id", 
    "created_at", 
    "updated_at"
)
SELECT 
    gen_random_uuid(),
    ca."user_id",
    'COMPANY_ADMIN',
    ca."company_id",
    true,
    true,
    ca."user_id", -- Self-assigned for migration
    ca."created_at",
    ca."updated_at"
FROM "company_admins" ca
WHERE NOT EXISTS (
    SELECT 1 FROM "user_role_assignments" ura 
    WHERE ura."user_id" = ca."user_id" 
    AND ura."role" = 'COMPANY_ADMIN' 
    AND ura."company_id" = ca."company_id"
);

-- Step 14: Create default management scopes for Company Admins
INSERT INTO "user_management_scopes" (
    "id",
    "manager_id",
    "company_id",
    "can_create_users",
    "can_update_users",
    "can_assign_roles", 
    "can_revoke_roles",
    "can_change_scope",
    "assigned_by_id",
    "created_at",
    "updated_at"
)
SELECT 
    gen_random_uuid(),
    ca."user_id",
    ca."company_id",
    ca."can_manage_users",
    ca."can_manage_users",
    ca."can_manage_users",
    ca."can_manage_users",
    ca."can_manage_estate",
    ca."user_id", -- Self-assigned for migration
    ca."created_at",
    ca."updated_at"
FROM "company_admins" ca
WHERE NOT EXISTS (
    SELECT 1 FROM "user_management_scopes" ums
    WHERE ums."manager_id" = ca."user_id"
    AND ums."company_id" = ca."company_id"
);

-- Step 15: Create function for automatic audit logging (optional trigger)
CREATE OR REPLACE FUNCTION log_role_assignment_change()
RETURNS TRIGGER AS $$
BEGIN
    IF TG_OP = 'INSERT' THEN
        INSERT INTO role_change_audits (
            id, target_user_id, changed_by_id, change_type,
            new_role, new_company_id, new_estate_id, new_division_id,
            status, requested_at, completed_at, new_state
        )
        VALUES (
            gen_random_uuid(), NEW.user_id, NEW.assigned_by_id, 'ROLE_ASSIGNED',
            NEW.role, NEW.company_id, NEW.estate_id, NEW.division_id,
            'COMPLETED', NOW(), NOW(), row_to_json(NEW)
        );
    ELSIF TG_OP = 'UPDATE' THEN
        INSERT INTO role_change_audits (
            id, target_user_id, changed_by_id, change_type,
            old_role, new_role, old_company_id, new_company_id,
            old_estate_id, new_estate_id, old_division_id, new_division_id,
            status, requested_at, completed_at, previous_state, new_state
        )
        VALUES (
            gen_random_uuid(), NEW.user_id, COALESCE(NEW.revoked_by_id, NEW.assigned_by_id),
            CASE WHEN OLD.is_active AND NOT NEW.is_active THEN 'ROLE_REVOKED' ELSE 'ROLE_UPDATED' END,
            OLD.role, NEW.role, OLD.company_id, NEW.company_id,
            OLD.estate_id, NEW.estate_id, OLD.division_id, NEW.division_id,
            'COMPLETED', NOW(), NOW(), row_to_json(OLD), row_to_json(NEW)
        );
    END IF;
    RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql;

-- Create trigger for automatic audit logging
CREATE TRIGGER trigger_role_assignment_audit
    AFTER INSERT OR UPDATE ON user_role_assignments
    FOR EACH ROW EXECUTE FUNCTION log_role_assignment_change();