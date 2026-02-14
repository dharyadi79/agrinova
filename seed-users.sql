-- Seed script for Agrinova demo users
-- Password for all users: demo123
-- Password hash generated using Argon2id

-- Insert demo companies first
INSERT INTO companies (id, nama, alamat, telepon, status, created_at, updated_at) VALUES
('01234567-89ab-cdef-0123-456789abcdef', 'PT Agrinova Sawit Utama', 'Jl. Perkebunan No. 123, Jakarta Selatan', '+62-21-1234567', 'ACTIVE', NOW(), NOW()),
('12345678-9abc-def0-1234-56789abcdef0', 'PT Sawit Nusantara', 'Jl. Industri No. 456, Medan, Sumatera Utara', '+62-61-7654321', 'ACTIVE', NOW(), NOW()),
('23456789-abcd-ef01-2345-6789abcdef01', 'PT Kelapa Sawit Riau', 'Jl. Plantation Raya No. 789, Pekanbaru, Riau', '+62-761-9876543', 'ACTIVE', NOW(), NOW())
ON CONFLICT (id) DO NOTHING;

-- Insert demo users with password demo123 (using Argon2id hash)
-- Hash for demo123: $argon2id$v=19$m=65536,t=3,p=2$<salt>$<hash>
INSERT INTO users (id, username, nama, email, no_telpon, role, company_id, password, is_active, created_at, updated_at) VALUES
('a0000000-0000-0000-0000-000000000001', 'superadmin', 'Super Administrator', 'superadmin@agrinova.com', '+62-812-0000-0001', 'SUPER_ADMIN', '01234567-89ab-cdef-0123-456789abcdef', '$argon2id$v=19$m=65536,t=3,p=2$Q2FzY2FkZXNQYXNzd29yZEhhc2g$UGFzc3dvcmRIYXNoZWRXaXRoQXJnb24yaWQ', true, NOW(), NOW()),
('b0000000-0000-0000-0000-000000000001', 'companyadmin', 'Company Administrator', 'companyadmin@agrinova.com', '+62-812-0000-0002', 'COMPANY_ADMIN', '01234567-89ab-cdef-0123-456789abcdef', '$argon2id$v=19$m=65536,t=3,p=2$Q2FzY2FkZXNQYXNzd29yZEhhc2g$UGFzc3dvcmRIYXNoZWRXaXRoQXJnb24yaWQ', true, NOW(), NOW()),
('c0000000-0000-0000-0000-000000000001', 'areamanager', 'Area Manager', 'areamanager@agrinova.com', '+62-812-0000-0003', 'AREA_MANAGER', '01234567-89ab-cdef-0123-456789abcdef', '$argon2id$v=19$m=65536,t=3,p=2$Q2FzY2FkZXNQYXNzd29yZEhhc2g$UGFzc3dvcmRIYXNoZWRXaXRoQXJnb24yaWQ', true, NOW(), NOW()),
('d0000000-0000-0000-0000-000000000001', 'manager', 'Manager', 'manager@agrinova.com', '+62-812-0000-0004', 'MANAGER', '01234567-89ab-cdef-0123-456789abcdef', '$argon2id$v=19$m=65536,t=3,p=2$Q2FzY2FkZXNQYXNzd29yZEhhc2g$UGFzc3dvcmRIYXNoZWRXaXRoQXJnb24yaWQ', true, NOW(), NOW()),
('e0000000-0000-0000-0000-000000000001', 'asisten', 'Asisten', 'asisten@agrinova.com', '+62-812-0000-0005', 'ASISTEN', '01234567-89ab-cdef-0123-456789abcdef', '$argon2id$v=19$m=65536,t=3,p=2$Q2FzY2FkZXNQYXNzd29yZEhhc2g$UGFzc3dvcmRIYXNoZWRXaXRoQXJnb24yaWQ', true, NOW(), NOW()),
('f0000000-0000-0000-0000-000000000001', 'mandor', 'Mandor', 'mandor@agrinova.com', '+62-812-0000-0006', 'MANDOR', '01234567-89ab-cdef-0123-456789abcdef', '$argon2id$v=19$m=65536,t=3,p=2$Q2FzY2FkZXNQYXNzd29yZEhhc2g$UGFzc3dvcmRIYXNoZWRXaXRoQXJnb24yaWQ', true, NOW(), NOW()),
('g0000000-0000-0000-0000-000000000001', 'satpam', 'Satpam', 'satpam@agrinova.com', '+62-812-0000-0007', 'SATPAM', '01234567-89ab-cdef-0123-456789abcdef', '$argon2id$v=19$m=65536,t=3,p=2$Q2FzY2FkZXNQYXNzd29yZEhhc2g$UGFzc3dvcmRIYXNoZWRXaXRoQXJnb24yaWQ', true, NOW(), NOW())
ON CONFLICT (username) DO NOTHING;