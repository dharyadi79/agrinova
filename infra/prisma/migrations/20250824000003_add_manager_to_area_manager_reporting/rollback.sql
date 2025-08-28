-- Rollback: Remove Manager to Area Manager Hierarchical Reporting
-- Date: 2025-08-24
-- Description: Safely removes hierarchical reporting relationship

BEGIN;

-- Drop indexes first
DROP INDEX IF EXISTS "idx_users_reporting_hierarchy";
DROP INDEX IF EXISTS "idx_users_reporting_to_area_manager";

-- Drop foreign key constraint
ALTER TABLE "users" 
DROP CONSTRAINT IF EXISTS "fk_users_reporting_to_area_manager";

-- Drop the reporting relationship column
ALTER TABLE "users" 
DROP COLUMN IF EXISTS "reporting_to_area_manager_id";

COMMIT;

-- Post-rollback notes:
-- 1. All Manager-to-Area Manager reporting relationships are removed
-- 2. No data loss occurs as this was relationship data only
-- 3. Application should handle gracefully missing reporting relationships
-- 4. UI should be updated to remove Area Manager assignment for Managers