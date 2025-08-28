-- Rollback Migration: Remove Multi-Assignment Enhancements
-- This rollback removes the multi-assignment optimization features
-- Date: 2025-08-24
-- WARNING: This will remove views and functions but preserve core data

-- Step 1: Drop functions
DROP FUNCTION IF EXISTS refresh_multi_assignment_views();
DROP FUNCTION IF EXISTS check_user_resource_permission(TEXT, TEXT, TEXT);
DROP FUNCTION IF EXISTS get_asisten_divisions(TEXT);
DROP FUNCTION IF EXISTS get_manager_estates(TEXT);

-- Step 2: Drop materialized views (with CASCADE to drop dependent indexes)
DROP MATERIALIZED VIEW IF EXISTS mv_asisten_division_permissions CASCADE;
DROP MATERIALIZED VIEW IF EXISTS mv_manager_estate_permissions CASCADE;

-- Step 3: Drop views
DROP VIEW IF EXISTS user_asisten_divisions;
DROP VIEW IF EXISTS user_manager_estates;

-- Step 4: Drop check constraints (these may prevent some edge cases)
ALTER TABLE user_divisis DROP CONSTRAINT IF EXISTS chk_asisten_division_same_company;
ALTER TABLE user_estates DROP CONSTRAINT IF EXISTS chk_manager_estate_same_company;

-- Step 5: Drop specialized indexes (CONCURRENTLY for minimal lock)
DROP INDEX CONCURRENTLY IF EXISTS idx_divisis_estate_active_code;
DROP INDEX CONCURRENTLY IF EXISTS idx_estates_company_active_code;
DROP INDEX CONCURRENTLY IF EXISTS idx_user_divisis_user_active_division;
DROP INDEX CONCURRENTLY IF EXISTS idx_user_estates_user_active_estate;

-- Note: Core tables (user_estates, user_divisis, users, etc.) are preserved
-- Note: Existing assignments and data remain intact
-- Note: Only optimization features are removed

-- Update statistics after rollback
ANALYZE user_estates;
ANALYZE user_divisis;
ANALYZE users;