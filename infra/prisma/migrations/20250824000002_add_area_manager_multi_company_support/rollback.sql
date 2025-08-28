-- Rollback Migration: Remove Area Manager Multi-Company Assignment Support
-- This rollback script safely removes all components added by the Area Manager multi-company migration

BEGIN;

-- ================================
-- ROLLBACK CONFIRMATION
-- ================================

DO $$
BEGIN
    RAISE NOTICE 'Starting rollback of Area Manager multi-company assignment migration';
    RAISE NOTICE 'This will remove: tables, views, functions, triggers, and indexes';
    RAISE NOTICE 'All Area Manager multi-company assignments will be PERMANENTLY DELETED';
END $$;

-- ================================
-- DROP TRIGGERS FIRST (to prevent conflicts)
-- ================================

-- Drop audit trigger
DROP TRIGGER IF EXISTS tr_audit_area_manager_assignment_changes ON area_manager_companies;
DROP FUNCTION IF EXISTS audit_area_manager_assignment_changes();

-- Drop validation trigger  
DROP TRIGGER IF EXISTS tr_validate_area_manager_assignment ON area_manager_companies;
DROP FUNCTION IF EXISTS validate_area_manager_assignment();

-- ================================
-- DROP VIEWS
-- ================================

DROP VIEW IF EXISTS user_area_manager_companies;

-- ================================
-- DROP FUNCTIONS
-- ================================

DROP FUNCTION IF EXISTS get_area_manager_companies(UUID);
DROP FUNCTION IF EXISTS check_area_manager_company_access(UUID, UUID, VARCHAR);
DROP FUNCTION IF EXISTS get_area_manager_statistics(UUID);

-- ================================
-- DROP INDEXES (if they exist)
-- ================================

DROP INDEX CONCURRENTLY IF EXISTS idx_area_manager_companies_user_id;
DROP INDEX CONCURRENTLY IF EXISTS idx_area_manager_companies_company_id;
DROP INDEX CONCURRENTLY IF EXISTS idx_area_manager_companies_created_by;
DROP INDEX CONCURRENTLY IF EXISTS idx_area_manager_companies_updated_by;
DROP INDEX CONCURRENTLY IF EXISTS idx_area_manager_companies_user_permissions;
DROP INDEX CONCURRENTLY IF EXISTS idx_area_manager_companies_company_active;
DROP INDEX CONCURRENTLY IF EXISTS idx_area_manager_companies_user_active_reports;
DROP INDEX CONCURRENTLY IF EXISTS idx_area_manager_companies_user_active_management;

-- ================================
-- DROP MAIN TABLE
-- ================================

-- CRITICAL: This will permanently delete all Area Manager company assignments
DROP TABLE IF EXISTS area_manager_companies CASCADE;

-- ================================
-- CLEANUP AUDIT LOGS (OPTIONAL)
-- ================================

-- Remove audit log entries related to Area Manager assignments
-- Uncomment the following lines if you want to clean up audit history:

-- DELETE FROM audit_logs 
-- WHERE table_name = 'area_manager_companies';

-- ================================
-- ROLLBACK VALIDATION
-- ================================

-- Validate that the table was removed successfully
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.tables 
        WHERE table_name = 'area_manager_companies' 
        AND table_schema = 'public'
    ) THEN
        RAISE EXCEPTION 'Rollback failed: area_manager_companies table still exists';
    END IF;
    
    -- Validate that views were removed
    IF EXISTS (
        SELECT 1 FROM information_schema.views 
        WHERE table_name = 'user_area_manager_companies' 
        AND table_schema = 'public'
    ) THEN
        RAISE EXCEPTION 'Rollback failed: user_area_manager_companies view still exists';
    END IF;
    
    -- Validate that functions were removed
    IF EXISTS (
        SELECT 1 FROM information_schema.routines 
        WHERE routine_name IN ('get_area_manager_companies', 'check_area_manager_company_access', 'get_area_manager_statistics')
        AND routine_schema = 'public'
    ) THEN
        RAISE EXCEPTION 'Rollback failed: Area Manager functions still exist';
    END IF;
    
    RAISE NOTICE 'Area Manager multi-company assignment rollback completed successfully';
    RAISE NOTICE 'Removed table: area_manager_companies';
    RAISE NOTICE 'Removed view: user_area_manager_companies';
    RAISE NOTICE 'Removed functions: get_area_manager_companies, check_area_manager_company_access, get_area_manager_statistics';
    RAISE NOTICE 'Removed triggers: validation and audit triggers';
    RAISE NOTICE 'Removed indexes: all performance indexes';
    RAISE NOTICE 'System reverted to pre-Area Manager multi-company state';
END $$;

COMMIT;

-- ================================
-- POST-ROLLBACK NOTES
-- ================================

-- IMPORTANT NOTES:
-- 1. All Area Manager multi-company assignments have been permanently deleted
-- 2. Any Area Manager users will need to be reassigned through standard company assignment methods
-- 3. Application code that depends on multi-company Area Manager functionality will need to be updated
-- 4. Consider backing up data before running this rollback in production environments
-- 5. You may need to update your application's user management interfaces after rollback