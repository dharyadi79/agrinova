-- Simple SQL script to fix missing user assignments
-- Run this directly against the PostgreSQL database

-- First, let's check current assignments
SELECT 'Current Mandor assignments:' as info;
SELECT
    uea.user_id,
    u.username,
    uea.estate_id,
    e.nama as estate_nama
FROM user_estate_assignments uea
JOIN users u ON uea.user_id = u.id
LEFT JOIN estates e ON uea.estate_id = e.id
WHERE u.username = 'mandor';

SELECT 'Current Mandor division assignments:' as info;
SELECT
    uda.user_id,
    u.username,
    uda.division_id,
    d.nama as division_nama
FROM user_division_assignments uda
JOIN users u ON uda.user_id = u.id
LEFT JOIN divisions d ON uda.division_id = d.id
WHERE u.username = 'mandor';

-- Add missing Mandor estate assignment
INSERT INTO user_estate_assignments (
    id,
    user_id,
    estate_id,
    is_active,
    assigned_by,
    assigned_at,
    created_at,
    updated_at
) VALUES (
    gen_random_uuid(), -- Generate proper UUID
    'f0000000-0000-0000-0000-000000000001', -- Mandor user ID
    '34567890-bcde-f012-3456-789abcdef012', -- Estate Agrinova 1 ID
    true,
    'a0000000-0000-0000-0000-000000000001', -- Super Admin assigned
    NOW(),
    NOW(),
    NOW()
) ON CONFLICT (user_id, estate_id) DO NOTHING;

-- Add missing Mandor division assignment
INSERT INTO user_division_assignments (
    id,
    user_id,
    division_id,
    is_active,
    assigned_by,
    assigned_at,
    created_at,
    updated_at
) VALUES (
    gen_random_uuid(), -- Generate proper UUID
    'f0000000-0000-0000-0000-000000000001', -- Mandor user ID
    '78901234-f012-3456-7890-bcdef0123456', -- Divisi A ID
    true,
    'a0000000-0000-0000-0000-000000000001', -- Super Admin assigned
    NOW(),
    NOW(),
    NOW()
) ON CONFLICT (user_id, division_id) DO NOTHING;

-- Verify the assignments were created
SELECT 'Updated Mandor assignments:' as info;
SELECT
    uea.user_id,
    u.username,
    uea.estate_id,
    e.nama as estate_nama
FROM user_estate_assignments uea
JOIN users u ON uea.user_id = u.id
LEFT JOIN estates e ON uea.estate_id = e.id
WHERE u.username = 'mandor';

SELECT 'Updated Mandor division assignments:' as info;
SELECT
    uda.user_id,
    u.username,
    uda.division_id,
    d.nama as division_nama
FROM user_division_assignments uda
JOIN users u ON uda.user_id = u.id
LEFT JOIN divisions d ON uda.division_id = d.id
WHERE u.username = 'mandor';

-- Also check Asisten assignments and add if missing
INSERT INTO user_estate_assignments (
    id,
    user_id,
    estate_id,
    is_active,
    assigned_by,
    assigned_at,
    created_at,
    updated_at
) VALUES (
    gen_random_uuid(),
    'e0000000-0000-0000-0000-000000000001', -- Asisten user ID
    '34567890-bcde-f012-3456-789abcdef012', -- Estate Agrinova 1 ID
    true,
    'a0000000-0000-0000-0000-000000000001',
    NOW(),
    NOW(),
    NOW()
) ON CONFLICT (user_id, estate_id) DO NOTHING;

INSERT INTO user_division_assignments (
    id,
    user_id,
    division_id,
    is_active,
    assigned_by,
    assigned_at,
    created_at,
    updated_at
) SELECT
    gen_random_uuid(),
    'e0000000-0000-0000-0000-000000000001', -- Asisten user ID
    d.id,
    true,
    'a0000000-0000-0000-0000-000000000001',
    NOW(),
    NOW(),
    NOW()
FROM divisions d
WHERE d.estate_id = '34567890-bcde-f012-3456-789abcdef012' -- Estate Agrinova 1
AND d.kode IN ('A', 'B') -- Divisi A and B
ON CONFLICT (user_id, division_id) DO NOTHING;

SELECT 'Assignments fix completed!' as info;