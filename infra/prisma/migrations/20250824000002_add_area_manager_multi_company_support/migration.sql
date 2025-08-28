-- Migration: Add Area Manager Multi-Company Assignment Support
-- This migration adds support for Area Manager role to be assigned to multiple companies
-- with super-admin exclusive control over these assignments.

BEGIN;

-- ================================
-- AREA MANAGER MULTI-COMPANY ASSIGNMENT TABLES
-- ================================

-- Area Manager Company Assignment (for multi-company access)
-- This allows Area Managers to be assigned to multiple companies
-- Only super-admin can manage these assignments
CREATE TABLE IF NOT EXISTS area_manager_companies (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL,
    company_id UUID NOT NULL,
    
    -- Assignment permissions for each company
    can_view_reports BOOLEAN NOT NULL DEFAULT true,
    can_manage_users BOOLEAN NOT NULL DEFAULT true,
    can_access_system_logs BOOLEAN NOT NULL DEFAULT false,
    can_export_data BOOLEAN NOT NULL DEFAULT true,
    
    -- Audit fields
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    created_by UUID, -- Super admin who assigned
    updated_by UUID, -- Super admin who last updated
    
    -- Foreign key constraints
    CONSTRAINT fk_area_manager_companies_user 
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    CONSTRAINT fk_area_manager_companies_company 
        FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE,
    CONSTRAINT fk_area_manager_companies_created_by 
        FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL,
    CONSTRAINT fk_area_manager_companies_updated_by 
        FOREIGN KEY (updated_by) REFERENCES users(id) ON DELETE SET NULL,
        
    -- Unique constraint to prevent duplicate assignments
    CONSTRAINT uk_area_manager_companies_user_company UNIQUE (user_id, company_id)
);

-- Business rule: Only Area Manager role can be assigned to multiple companies
-- This check constraint ensures data integrity
ALTER TABLE area_manager_companies 
ADD CONSTRAINT chk_area_manager_companies_role_validation 
CHECK (
    -- This will be validated by application logic since we can't directly
    -- reference the users table role in a check constraint efficiently
    -- The constraint will be enforced by triggers and application code
    user_id IS NOT NULL
);

-- ================================
-- INDEXES FOR PERFORMANCE
-- ================================

-- Core lookup indexes
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_area_manager_companies_user_id 
    ON area_manager_companies (user_id);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_area_manager_companies_company_id 
    ON area_manager_companies (company_id);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_area_manager_companies_created_by 
    ON area_manager_companies (created_by);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_area_manager_companies_updated_by 
    ON area_manager_companies (updated_by);

-- Composite indexes for common query patterns
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_area_manager_companies_user_permissions 
    ON area_manager_companies (user_id, can_view_reports, can_manage_users);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_area_manager_companies_company_active 
    ON area_manager_companies (company_id, created_at);

-- Filtered indexes for performance optimization
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_area_manager_companies_user_active_reports 
    ON area_manager_companies (user_id) 
    WHERE can_view_reports = true;
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_area_manager_companies_user_active_management 
    ON area_manager_companies (user_id) 
    WHERE can_manage_users = true;

-- ================================
-- VIEWS FOR SIMPLIFIED QUERYING
-- ================================

-- View: Area Manager users with their assigned companies
CREATE OR REPLACE VIEW user_area_manager_companies AS
SELECT 
    u.id as user_id,
    u.employee_id,
    u.username,
    u.full_name,
    u.email,
    u.role,
    u.is_active as user_active,
    u.company_id as primary_company_id,
    
    -- Company assignments
    amc.id as assignment_id,
    amc.company_id as assigned_company_id,
    c.code as company_code,
    c.name as company_name,
    c.is_active as company_active,
    
    -- Assignment permissions
    amc.can_view_reports,
    amc.can_manage_users,
    amc.can_access_system_logs,
    amc.can_export_data,
    
    -- Assignment metadata
    amc.created_at as assigned_at,
    amc.updated_at as assignment_updated_at,
    creator.full_name as assigned_by,
    updater.full_name as updated_by
    
FROM users u
INNER JOIN area_manager_companies amc ON u.id = amc.user_id
INNER JOIN companies c ON amc.company_id = c.id
LEFT JOIN users creator ON amc.created_by = creator.id
LEFT JOIN users updater ON amc.updated_by = updater.id
WHERE u.role = 'AREA_MANAGER'
  AND u.is_active = true;

-- Comment on view
COMMENT ON VIEW user_area_manager_companies IS 
'Simplified view showing Area Manager users with their multi-company assignments and permissions';

-- ================================
-- UTILITY FUNCTIONS
-- ================================

-- Function: Get all companies assigned to an Area Manager
CREATE OR REPLACE FUNCTION get_area_manager_companies(p_user_id UUID)
RETURNS TABLE (
    company_id UUID,
    company_code VARCHAR,
    company_name VARCHAR,
    company_active BOOLEAN,
    can_view_reports BOOLEAN,
    can_manage_users BOOLEAN,
    can_access_system_logs BOOLEAN,
    can_export_data BOOLEAN,
    assigned_at TIMESTAMP WITH TIME ZONE
) 
LANGUAGE SQL
STABLE
SECURITY DEFINER
AS $$
    SELECT 
        c.id,
        c.code,
        c.name,
        c.is_active,
        amc.can_view_reports,
        amc.can_manage_users,
        amc.can_access_system_logs,
        amc.can_export_data,
        amc.created_at
    FROM area_manager_companies amc
    INNER JOIN companies c ON amc.company_id = c.id
    WHERE amc.user_id = p_user_id
    ORDER BY c.name;
$$;

-- Function: Check if Area Manager has access to specific company
CREATE OR REPLACE FUNCTION check_area_manager_company_access(
    p_user_id UUID,
    p_company_id UUID,
    p_permission_type VARCHAR DEFAULT 'view'
)
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SECURITY DEFINER
AS $$
    SELECT EXISTS(
        SELECT 1 
        FROM area_manager_companies amc
        INNER JOIN companies c ON amc.company_id = c.id
        INNER JOIN users u ON amc.user_id = u.id
        WHERE amc.user_id = p_user_id 
          AND amc.company_id = p_company_id
          AND u.role = 'AREA_MANAGER'
          AND u.is_active = true
          AND c.is_active = true
          AND CASE p_permission_type
              WHEN 'view' THEN true  -- Basic view access always allowed
              WHEN 'reports' THEN amc.can_view_reports
              WHEN 'users' THEN amc.can_manage_users
              WHEN 'logs' THEN amc.can_access_system_logs
              WHEN 'export' THEN amc.can_export_data
              ELSE false
          END
    );
$$;

-- Function: Get Area Manager assignment statistics
CREATE OR REPLACE FUNCTION get_area_manager_statistics(p_user_id UUID DEFAULT NULL)
RETURNS TABLE (
    total_area_managers BIGINT,
    total_assignments BIGINT,
    companies_with_area_managers BIGINT,
    avg_assignments_per_manager NUMERIC,
    max_assignments BIGINT,
    active_assignments BIGINT
)
LANGUAGE SQL
STABLE
SECURITY DEFINER
AS $$
    WITH stats AS (
        SELECT 
            COUNT(DISTINCT amc.user_id) as total_managers,
            COUNT(*) as total_assignments,
            COUNT(DISTINCT amc.company_id) as companies_covered,
            COUNT(*) FILTER (WHERE u.is_active = true AND c.is_active = true) as active_assignments
        FROM area_manager_companies amc
        INNER JOIN users u ON amc.user_id = u.id
        INNER JOIN companies c ON amc.company_id = c.id
        WHERE u.role = 'AREA_MANAGER'
          AND (p_user_id IS NULL OR u.id = p_user_id)
    ),
    assignment_counts AS (
        SELECT 
            COUNT(*) as assignments_per_manager
        FROM area_manager_companies amc
        INNER JOIN users u ON amc.user_id = u.id
        WHERE u.role = 'AREA_MANAGER'
          AND u.is_active = true
          AND (p_user_id IS NULL OR u.id = p_user_id)
        GROUP BY amc.user_id
    )
    SELECT 
        s.total_managers,
        s.total_assignments,
        s.companies_covered,
        COALESCE(AVG(ac.assignments_per_manager), 0)::NUMERIC(10,2) as avg_assignments,
        COALESCE(MAX(ac.assignments_per_manager), 0) as max_assignments,
        s.active_assignments
    FROM stats s
    FULL OUTER JOIN assignment_counts ac ON true
    GROUP BY s.total_managers, s.total_assignments, s.companies_covered, s.active_assignments;
$$;

-- ================================
-- TRIGGERS FOR DATA INTEGRITY
-- ================================

-- Trigger: Validate Area Manager role on assignment
CREATE OR REPLACE FUNCTION validate_area_manager_assignment()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
    -- Check if user has Area Manager role
    IF NOT EXISTS(
        SELECT 1 FROM users 
        WHERE id = NEW.user_id 
        AND role = 'AREA_MANAGER'
        AND is_active = true
    ) THEN
        RAISE EXCEPTION 'User must have AREA_MANAGER role to be assigned to multiple companies';
    END IF;
    
    -- Check if company is active
    IF NOT EXISTS(
        SELECT 1 FROM companies 
        WHERE id = NEW.company_id 
        AND is_active = true
    ) THEN
        RAISE EXCEPTION 'Cannot assign to inactive company';
    END IF;
    
    -- Set updated_at timestamp
    NEW.updated_at = NOW();
    
    RETURN NEW;
END;
$$;

-- Create trigger on INSERT and UPDATE
CREATE TRIGGER tr_validate_area_manager_assignment
    BEFORE INSERT OR UPDATE ON area_manager_companies
    FOR EACH ROW
    EXECUTE FUNCTION validate_area_manager_assignment();

-- Trigger: Audit trail for Area Manager assignments
CREATE OR REPLACE FUNCTION audit_area_manager_assignment_changes()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    operation_type TEXT;
    old_values JSONB;
    new_values JSONB;
BEGIN
    -- Determine operation type
    IF TG_OP = 'INSERT' THEN
        operation_type = 'AREA_MANAGER_ASSIGNED';
        old_values = NULL;
        new_values = row_to_json(NEW)::JSONB;
    ELSIF TG_OP = 'UPDATE' THEN
        operation_type = 'AREA_MANAGER_ASSIGNMENT_UPDATED';
        old_values = row_to_json(OLD)::JSONB;
        new_values = row_to_json(NEW)::JSONB;
    ELSIF TG_OP = 'DELETE' THEN
        operation_type = 'AREA_MANAGER_UNASSIGNED';
        old_values = row_to_json(OLD)::JSONB;
        new_values = NULL;
    END IF;
    
    -- Insert audit record
    INSERT INTO audit_logs (
        table_name,
        record_id,
        operation,
        old_values,
        new_values,
        user_id,
        timestamp
    ) VALUES (
        'area_manager_companies',
        COALESCE(NEW.id, OLD.id)::TEXT,
        operation_type,
        old_values,
        new_values,
        COALESCE(NEW.updated_by, NEW.created_by, OLD.updated_by, OLD.created_by),
        NOW()
    );
    
    RETURN COALESCE(NEW, OLD);
END;
$$;

-- Create audit trigger
CREATE TRIGGER tr_audit_area_manager_assignment_changes
    AFTER INSERT OR UPDATE OR DELETE ON area_manager_companies
    FOR EACH ROW
    EXECUTE FUNCTION audit_area_manager_assignment_changes();

-- ================================
-- DATA CONSTRAINTS & BUSINESS RULES
-- ================================

-- Business rule: Area Manager must be assigned to at least one company
-- This will be enforced by application logic rather than database constraint
-- to allow for atomic operations during user creation

-- Business rule: Only super-admin can create/modify Area Manager assignments
-- This will be enforced by application-level permission checks

-- ================================
-- COMMENTS FOR DOCUMENTATION
-- ================================

COMMENT ON TABLE area_manager_companies IS 
'Multi-company assignments for Area Manager role. Only super-admin can manage these assignments.';

COMMENT ON COLUMN area_manager_companies.user_id IS 
'Area Manager user ID. Must have AREA_MANAGER role.';

COMMENT ON COLUMN area_manager_companies.company_id IS 
'Company ID that the Area Manager is assigned to monitor.';

COMMENT ON COLUMN area_manager_companies.can_view_reports IS 
'Permission to view reports across assigned companies.';

COMMENT ON COLUMN area_manager_companies.can_manage_users IS 
'Permission to manage users within assigned companies.';

COMMENT ON COLUMN area_manager_companies.can_access_system_logs IS 
'Permission to access system logs for assigned companies.';

COMMENT ON COLUMN area_manager_companies.can_export_data IS 
'Permission to export data from assigned companies.';

COMMENT ON COLUMN area_manager_companies.created_by IS 
'Super admin user ID who created this assignment.';

COMMENT ON COLUMN area_manager_companies.updated_by IS 
'Super admin user ID who last updated this assignment.';

COMMENT ON FUNCTION get_area_manager_companies(UUID) IS 
'Returns all company assignments for a specific Area Manager with permissions.';

COMMENT ON FUNCTION check_area_manager_company_access(UUID, UUID, VARCHAR) IS 
'Checks if Area Manager has specific permission access to a company.';

COMMENT ON FUNCTION get_area_manager_statistics(UUID) IS 
'Returns comprehensive statistics about Area Manager assignments system-wide or for specific user.';

-- ================================
-- GRANT PERMISSIONS
-- ================================

-- Grant appropriate permissions to application roles
-- These would typically be set up based on your database user setup

-- Example grants (adjust based on your database role structure):
-- GRANT SELECT, INSERT, UPDATE, DELETE ON area_manager_companies TO agrinova_app;
-- GRANT SELECT ON user_area_manager_companies TO agrinova_app;
-- GRANT EXECUTE ON FUNCTION get_area_manager_companies(UUID) TO agrinova_app;
-- GRANT EXECUTE ON FUNCTION check_area_manager_company_access(UUID, UUID, VARCHAR) TO agrinova_app;
-- GRANT EXECUTE ON FUNCTION get_area_manager_statistics(UUID) TO agrinova_app;

COMMIT;

-- ================================
-- POST-MIGRATION VALIDATION
-- ================================

-- Validate that the table was created successfully
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.tables 
        WHERE table_name = 'area_manager_companies' 
        AND table_schema = 'public'
    ) THEN
        RAISE EXCEPTION 'Migration failed: area_manager_companies table was not created';
    END IF;
    
    RAISE NOTICE 'Area Manager multi-company assignment migration completed successfully';
    RAISE NOTICE 'Created table: area_manager_companies';
    RAISE NOTICE 'Created view: user_area_manager_companies';
    RAISE NOTICE 'Created functions: get_area_manager_companies, check_area_manager_company_access, get_area_manager_statistics';
    RAISE NOTICE 'Created triggers: validation and audit triggers';
    RAISE NOTICE 'Ready for Area Manager multi-company assignment functionality';
END $$;