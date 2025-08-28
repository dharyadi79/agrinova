-- Migration: Enhance Multi-Assignment Support for Manager and Asisten Roles
-- This migration enhances the existing role management system for better multi-assignment semantics
-- Date: 2025-08-24
-- Purpose: Optimize multi-assignment queries and add specialized constraints

-- Step 1: Create specialized views for better multi-assignment queries
-- View for Manager multi-estate assignments
CREATE VIEW user_manager_estates AS 
SELECT DISTINCT
    u.id as user_id,
    u.username,
    u.full_name,
    u.role,
    e.id as estate_id,
    e.code as estate_code,
    e.name as estate_name,
    e.company_id,
    c.name as company_name,
    ue.id as assignment_id
FROM users u
JOIN user_estates ue ON u.id = ue.user_id
JOIN estates e ON ue.estate_id = e.id
JOIN companies c ON e.company_id = c.id
WHERE u.role = 'MANAGER' 
    AND u.is_active = true 
    AND e.is_active = true
    AND c.is_active = true;

-- View for Asisten multi-division assignments  
CREATE VIEW user_asisten_divisions AS
SELECT DISTINCT
    u.id as user_id,
    u.username,
    u.full_name,
    u.role,
    d.id as division_id,
    d.code as division_code,
    d.name as division_name,
    d.estate_id,
    e.name as estate_name,
    e.company_id,
    c.name as company_name,
    ud.id as assignment_id
FROM users u
JOIN user_divisis ud ON u.id = ud.user_id
JOIN divisis d ON ud.divisi_id = d.id
JOIN estates e ON d.estate_id = e.id
JOIN companies c ON e.company_id = c.id
WHERE u.role = 'ASISTEN' 
    AND u.is_active = true 
    AND d.is_active = true
    AND e.is_active = true
    AND c.is_active = true;

-- Step 2: Create materialized views for performance optimization (optional for high-volume queries)
-- These can be refreshed periodically for better performance
CREATE MATERIALIZED VIEW mv_manager_estate_permissions AS
SELECT 
    u.id as user_id,
    u.company_id,
    array_agg(DISTINCT e.id) as assigned_estate_ids,
    array_agg(DISTINCT e.code) as assigned_estate_codes,
    count(DISTINCT e.id) as total_estates,
    max(ue.created_at) as last_assignment_date
FROM users u
JOIN user_estates ue ON u.id = ue.user_id
JOIN estates e ON ue.estate_id = e.id
WHERE u.role = 'MANAGER' 
    AND u.is_active = true 
    AND e.is_active = true
GROUP BY u.id, u.company_id;

CREATE MATERIALIZED VIEW mv_asisten_division_permissions AS
SELECT 
    u.id as user_id,
    u.company_id,
    array_agg(DISTINCT d.id) as assigned_division_ids,
    array_agg(DISTINCT d.code) as assigned_division_codes,
    array_agg(DISTINCT d.estate_id) as assigned_estate_ids,
    count(DISTINCT d.id) as total_divisions,
    count(DISTINCT d.estate_id) as total_estates,
    max(ud.created_at) as last_assignment_date
FROM users u
JOIN user_divisis ud ON u.id = ud.user_id
JOIN divisis d ON ud.divisi_id = d.id
JOIN estates e ON d.estate_id = e.id
WHERE u.role = 'ASISTEN' 
    AND u.is_active = true 
    AND d.is_active = true
    AND e.is_active = true
GROUP BY u.id, u.company_id;

-- Step 3: Create indexes for optimal multi-assignment queries
-- Composite indexes for common query patterns
CREATE INDEX CONCURRENTLY idx_user_estates_user_active_estate 
ON user_estates (user_id, estate_id) 
WHERE EXISTS (
    SELECT 1 FROM users u 
    WHERE u.id = user_estates.user_id 
    AND u.is_active = true 
    AND u.role IN ('MANAGER', 'AREA_MANAGER')
);

CREATE INDEX CONCURRENTLY idx_user_divisis_user_active_division 
ON user_divisis (user_id, divisi_id)
WHERE EXISTS (
    SELECT 1 FROM users u 
    WHERE u.id = user_divisis.user_id 
    AND u.is_active = true 
    AND u.role IN ('ASISTEN', 'MANAGER')
);

-- Estate-based permission lookup index
CREATE INDEX CONCURRENTLY idx_estates_company_active_code 
ON estates (company_id, code) 
WHERE is_active = true;

-- Division-based permission lookup index  
CREATE INDEX CONCURRENTLY idx_divisis_estate_active_code 
ON divisis (estate_id, code)
WHERE is_active = true;

-- Step 4: Add check constraints for business rules
-- Ensure Manager users can only be assigned to estates within their company
ALTER TABLE user_estates 
ADD CONSTRAINT chk_manager_estate_same_company 
CHECK (
    NOT EXISTS (
        SELECT 1 
        FROM users u 
        JOIN estates e ON user_estates.estate_id = e.id
        WHERE u.id = user_estates.user_id 
        AND u.role = 'MANAGER'
        AND u.company_id != e.company_id
    )
);

-- Ensure Asisten users can only be assigned to divisions within their company  
ALTER TABLE user_divisis 
ADD CONSTRAINT chk_asisten_division_same_company
CHECK (
    NOT EXISTS (
        SELECT 1
        FROM users u
        JOIN divisis d ON user_divisis.divisi_id = d.id
        JOIN estates e ON d.estate_id = e.id
        WHERE u.id = user_divisis.user_id
        AND u.role = 'ASISTEN'  
        AND u.company_id != e.company_id
    )
);

-- Step 5: Create functions for multi-assignment operations
-- Function to get all estates for a manager
CREATE OR REPLACE FUNCTION get_manager_estates(manager_user_id TEXT)
RETURNS TABLE (
    estate_id TEXT,
    estate_code TEXT,
    estate_name TEXT,
    company_id TEXT,
    company_name TEXT
) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        e.id::TEXT,
        e.code,
        e.name,
        c.id::TEXT,
        c.name
    FROM user_estates ue
    JOIN estates e ON ue.estate_id = e.id
    JOIN companies c ON e.company_id = c.id
    JOIN users u ON ue.user_id = u.id
    WHERE u.id = manager_user_id
        AND u.role = 'MANAGER'
        AND u.is_active = true
        AND e.is_active = true
        AND c.is_active = true
    ORDER BY e.code;
END;
$$ LANGUAGE plpgsql STABLE;

-- Function to get all divisions for an asisten
CREATE OR REPLACE FUNCTION get_asisten_divisions(asisten_user_id TEXT)
RETURNS TABLE (
    division_id TEXT,
    division_code TEXT,
    division_name TEXT,
    estate_id TEXT,
    estate_name TEXT,
    company_id TEXT,
    company_name TEXT
) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        d.id::TEXT,
        d.code,
        d.name,
        e.id::TEXT,
        e.name,
        c.id::TEXT,
        c.name
    FROM user_divisis ud
    JOIN divisis d ON ud.divisi_id = d.id
    JOIN estates e ON d.estate_id = e.id
    JOIN companies c ON e.company_id = c.id
    JOIN users u ON ud.user_id = u.id
    WHERE u.id = asisten_user_id
        AND u.role = 'ASISTEN'
        AND u.is_active = true
        AND d.is_active = true
        AND e.is_active = true
        AND c.is_active = true
    ORDER BY e.code, d.code;
END;
$$ LANGUAGE plpgsql STABLE;

-- Function to check if user has permission to access specific resource
CREATE OR REPLACE FUNCTION check_user_resource_permission(
    user_id_param TEXT,
    resource_type TEXT, -- 'estate' or 'division' or 'block'
    resource_id TEXT
)
RETURNS BOOLEAN AS $$
DECLARE
    user_role TEXT;
    user_company_id TEXT;
    has_permission BOOLEAN := FALSE;
BEGIN
    -- Get user role and company
    SELECT u.role, u.company_id INTO user_role, user_company_id
    FROM users u WHERE u.id = user_id_param AND u.is_active = true;
    
    IF user_role IS NULL THEN
        RETURN FALSE;
    END IF;
    
    -- Super Admin and Company Admin have full access within company
    IF user_role IN ('SUPER_ADMIN', 'COMPANY_ADMIN') THEN
        IF resource_type = 'estate' THEN
            SELECT EXISTS(
                SELECT 1 FROM estates e 
                WHERE e.id = resource_id 
                AND (user_role = 'SUPER_ADMIN' OR e.company_id = user_company_id)
            ) INTO has_permission;
        ELSIF resource_type = 'division' THEN
            SELECT EXISTS(
                SELECT 1 FROM divisis d 
                JOIN estates e ON d.estate_id = e.id
                WHERE d.id = resource_id 
                AND (user_role = 'SUPER_ADMIN' OR e.company_id = user_company_id)
            ) INTO has_permission;
        ELSIF resource_type = 'block' THEN
            SELECT EXISTS(
                SELECT 1 FROM blocks b
                JOIN divisis d ON b.divisi_id = d.id  
                JOIN estates e ON d.estate_id = e.id
                WHERE b.id = resource_id 
                AND (user_role = 'SUPER_ADMIN' OR e.company_id = user_company_id)
            ) INTO has_permission;
        END IF;
    -- Manager checks - estate level access
    ELSIF user_role = 'MANAGER' THEN
        IF resource_type = 'estate' THEN
            SELECT EXISTS(
                SELECT 1 FROM user_estates ue
                WHERE ue.user_id = user_id_param AND ue.estate_id = resource_id
            ) INTO has_permission;
        ELSIF resource_type = 'division' THEN
            SELECT EXISTS(
                SELECT 1 FROM user_estates ue
                JOIN divisis d ON ue.estate_id = d.estate_id
                WHERE ue.user_id = user_id_param AND d.id = resource_id
            ) INTO has_permission;
        ELSIF resource_type = 'block' THEN
            SELECT EXISTS(
                SELECT 1 FROM user_estates ue
                JOIN divisis d ON ue.estate_id = d.estate_id
                JOIN blocks b ON d.id = b.divisi_id
                WHERE ue.user_id = user_id_param AND b.id = resource_id
            ) INTO has_permission;
        END IF;
    -- Asisten checks - division level access
    ELSIF user_role = 'ASISTEN' THEN
        IF resource_type = 'division' THEN
            SELECT EXISTS(
                SELECT 1 FROM user_divisis ud
                WHERE ud.user_id = user_id_param AND ud.divisi_id = resource_id
            ) INTO has_permission;
        ELSIF resource_type = 'block' THEN
            SELECT EXISTS(
                SELECT 1 FROM user_divisis ud
                JOIN blocks b ON ud.divisi_id = b.divisi_id
                WHERE ud.user_id = user_id_param AND b.id = resource_id
            ) INTO has_permission;
        ELSIF resource_type = 'estate' THEN
            SELECT EXISTS(
                SELECT 1 FROM user_divisis ud
                JOIN divisis d ON ud.divisi_id = d.id
                WHERE ud.user_id = user_id_param AND d.estate_id = resource_id
            ) INTO has_permission;
        END IF;
    END IF;
    
    RETURN has_permission;
END;
$$ LANGUAGE plpgsql STABLE;

-- Step 6: Create indexes on materialized views
CREATE UNIQUE INDEX mv_manager_estate_permissions_user_id_idx 
ON mv_manager_estate_permissions (user_id);

CREATE INDEX mv_manager_estate_permissions_company_idx 
ON mv_manager_estate_permissions (company_id);

CREATE UNIQUE INDEX mv_asisten_division_permissions_user_id_idx 
ON mv_asisten_division_permissions (user_id);

CREATE INDEX mv_asisten_division_permissions_company_idx 
ON mv_asisten_division_permissions (company_id);

-- Step 7: Create refresh functions for materialized views
CREATE OR REPLACE FUNCTION refresh_multi_assignment_views()
RETURNS VOID AS $$
BEGIN
    REFRESH MATERIALIZED VIEW CONCURRENTLY mv_manager_estate_permissions;
    REFRESH MATERIALIZED VIEW CONCURRENTLY mv_asisten_division_permissions;
END;
$$ LANGUAGE plpgsql;

-- Step 8: Insert example multi-assignment data (for testing)
-- This would be replaced with actual user assignments in production
INSERT INTO user_estates (id, user_id, estate_id)
SELECT 
    gen_random_uuid(),
    u.id,
    e.id
FROM users u
CROSS JOIN estates e
JOIN companies c ON e.company_id = c.id
WHERE u.role = 'MANAGER'
    AND u.company_id = e.company_id
    AND u.is_active = true
    AND e.is_active = true
    AND c.is_active = true
    AND NOT EXISTS (
        SELECT 1 FROM user_estates ue 
        WHERE ue.user_id = u.id AND ue.estate_id = e.id
    )
LIMIT 100; -- Limit for safety

INSERT INTO user_divisis (id, user_id, divisi_id)
SELECT 
    gen_random_uuid(),
    u.id,
    d.id
FROM users u
CROSS JOIN divisis d
JOIN estates e ON d.estate_id = e.id
JOIN companies c ON e.company_id = c.id
WHERE u.role = 'ASISTEN'
    AND u.company_id = e.company_id
    AND u.is_active = true
    AND d.is_active = true
    AND e.is_active = true
    AND c.is_active = true
    AND NOT EXISTS (
        SELECT 1 FROM user_divisis ud 
        WHERE ud.user_id = u.id AND ud.divisi_id = d.id
    )
LIMIT 200; -- Limit for safety

-- Step 9: Update statistics for better query planning
ANALYZE user_estates;
ANALYZE user_divisis;
ANALYZE users;
ANALYZE estates;
ANALYZE divisis;

-- Step 10: Initial refresh of materialized views
SELECT refresh_multi_assignment_views();

-- Step 11: Add comments for documentation
COMMENT ON VIEW user_manager_estates IS 'View showing all Manager users and their assigned estates with company information';
COMMENT ON VIEW user_asisten_divisions IS 'View showing all Asisten users and their assigned divisions with estate and company information';
COMMENT ON MATERIALIZED VIEW mv_manager_estate_permissions IS 'Materialized view for fast lookup of Manager estate permissions - refresh periodically';
COMMENT ON MATERIALIZED VIEW mv_asisten_division_permissions IS 'Materialized view for fast lookup of Asisten division permissions - refresh periodically';
COMMENT ON FUNCTION get_manager_estates(TEXT) IS 'Returns all estates assigned to a specific Manager user';
COMMENT ON FUNCTION get_asisten_divisions(TEXT) IS 'Returns all divisions assigned to a specific Asisten user';
COMMENT ON FUNCTION check_user_resource_permission(TEXT, TEXT, TEXT) IS 'Checks if a user has permission to access a specific resource (estate/division/block)';
COMMENT ON FUNCTION refresh_multi_assignment_views() IS 'Refreshes all materialized views related to multi-assignment permissions';