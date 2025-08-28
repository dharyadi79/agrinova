-- Migration: Add Manager to Area Manager Hierarchical Reporting
-- Date: 2025-08-24
-- Description: Implements direct reporting relationship where Managers report to Area Managers

BEGIN;

-- Add reporting relationship column to users table
ALTER TABLE "users" 
ADD COLUMN "reporting_to_area_manager_id" VARCHAR;

-- Add foreign key constraint for reporting relationship
ALTER TABLE "users" 
ADD CONSTRAINT "fk_users_reporting_to_area_manager" 
FOREIGN KEY ("reporting_to_area_manager_id") 
REFERENCES "users"("id") 
ON DELETE SET NULL;

-- Add indexes for efficient hierarchical queries
CREATE INDEX "idx_users_reporting_to_area_manager" ON "users"("reporting_to_area_manager_id");
CREATE INDEX "idx_users_reporting_hierarchy" ON "users"("reporting_to_area_manager_id", "role");

-- Add comments for documentation
COMMENT ON COLUMN "users"."reporting_to_area_manager_id" IS 'Foreign key to Area Manager that this Manager reports to (Manager role only)';

-- Validation: Add check constraint to ensure only Manager role users can have reporting relationship
-- Note: This will be enforced at application level for flexibility, but documented here for clarity

COMMIT;

-- Post-migration notes:
-- 1. Only users with role = 'manager' should have reporting_to_area_manager_id set
-- 2. The referenced user must have role = 'area-manager'
-- 3. Manager's assigned estates should be within Area Manager's assigned companies
-- 4. This relationship enables hierarchical reporting and notification flow