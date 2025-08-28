# Migration: Add Divisi Hierarchy

## Overview
This migration adds a new hierarchical level "Divisi" (Division) between Estate and Block in the Agrinova palm oil management system.

**Migration ID:** `20250822000002_add_divisi_hierarchy`  
**Date:** August 22, 2025  
**Type:** Schema and Data Migration

## What This Migration Does

### Schema Changes
1. **Creates `divisis` table** - New division entity between estates and blocks
2. **Creates `user_divisis` table** - User access control at division level  
3. **Updates `blocks` table** - Changes foreign key from `estate_id` to `divisi_id`
4. **Adds indexes** - Performance optimization for new hierarchy
5. **Updates constraints** - Maintains data integrity with new relationships

### Data Migration
1. **Creates default divisions** - One "DEFAULT" division per existing estate
2. **Migrates block relationships** - All existing blocks assigned to default divisions
3. **Preserves all data** - No data loss during migration
4. **Maintains functionality** - All existing features continue to work

## New Hierarchy Structure

```
BEFORE: Company → Estate → Block
AFTER:  Company → Estate → Divisi → Block
```

### Benefits
- **Better Organization:** Large estates divided into manageable operational units
- **Granular Access Control:** Users can access specific divisions within estates  
- **Enhanced Reporting:** Performance tracking at division level
- **Operational Flexibility:** Different management structures for different estates

## Files in This Migration

### `migration.sql`
Main migration script that:
- Creates new tables and relationships
- Migrates existing data safely
- Updates indexes and constraints
- Ensures zero data loss

### `rollback.sql`
Emergency rollback script that:
- Restores original Estate → Block relationship
- Removes division-related tables
- Returns database to pre-migration state
- **WARNING:** Will lose all division-specific data

### `README.md` (this file)
Complete documentation of the migration process

## Pre-Migration Checklist

### Database Backup
```bash
# Create full database backup
pg_dump -h localhost -U postgres -d agrinova_db > backup_before_divisi_migration.sql

# Verify backup
psql -h localhost -U postgres -d agrinova_test < backup_before_divisi_migration.sql
```

### Verify Current State
```sql
-- Check current data counts
SELECT 
  (SELECT COUNT(*) FROM companies) as companies,
  (SELECT COUNT(*) FROM estates) as estates, 
  (SELECT COUNT(*) FROM blocks) as blocks,
  (SELECT COUNT(*) FROM users) as users;

-- Check for any data integrity issues
SELECT COUNT(*) FROM blocks b 
LEFT JOIN estates e ON b.estate_id = e.id 
WHERE e.id IS NULL;
```

### Environment Preparation
- [ ] Database backup completed
- [ ] Test database available for validation
- [ ] Application maintenance mode enabled (if needed)
- [ ] All team members notified
- [ ] Rollback plan reviewed

## Running the Migration

### Option 1: Using Prisma (Recommended)
```bash
# Generate and apply migration
cd /path/to/agrinova/infra/prisma
npx prisma db push

# Or if using migrate
npx prisma migrate deploy
```

### Option 2: Manual SQL Execution
```bash
# Apply migration manually
psql -h localhost -U postgres -d agrinova_db -f migration.sql

# Validate results
psql -h localhost -U postgres -d agrinova_db -f ../validate-migration.sql
```

## Post-Migration Validation

### Run Validation Script
```bash
cd /path/to/agrinova/infra/prisma
psql -h localhost -U postgres -d agrinova_db -f validate-migration.sql
```

### Expected Validation Results
All checks should show "✅ PASS" status:
- No blocks without divisions
- No orphaned relationships  
- No broken referential integrity
- All constraints working properly

### Manual Verification
```sql
-- Check new hierarchy structure
SELECT 
  c.name as company,
  e.name as estate, 
  d.name as division,
  COUNT(b.id) as blocks
FROM companies c
JOIN estates e ON c.id = e.company_id  
JOIN divisis d ON e.id = d.estate_id
JOIN blocks b ON d.id = b.divisi_id
GROUP BY c.name, e.name, d.name
ORDER BY c.name, e.name, d.name;

-- Verify user access patterns
SELECT 
  u.full_name,
  u.role,
  COUNT(DISTINCT ud.divisi_id) as division_access_count
FROM users u
LEFT JOIN user_divisis ud ON u.id = ud.user_id  
GROUP BY u.id, u.full_name, u.role
ORDER BY u.role, u.full_name;
```

## Rollback Procedure

**⚠️ WARNING:** Rollback will remove all division data and customizations.

### When to Rollback
- Migration fails with data integrity errors
- Critical application issues discovered
- Performance problems detected
- Team decides to postpone the hierarchy change

### Rollback Steps
```bash
# 1. Stop applications accessing the database
# 2. Create pre-rollback backup
pg_dump -h localhost -U postgres -d agrinova_db > backup_before_rollback.sql

# 3. Execute rollback
psql -h localhost -U postgres -d agrinova_db -f rollback.sql

# 4. Verify rollback success
psql -h localhost -U postgres -d agrinova_db -c "
SELECT 
  (SELECT COUNT(*) FROM blocks WHERE estate_id IS NOT NULL) as blocks_with_estates,
  (SELECT COUNT(*) FROM information_schema.tables WHERE table_name = 'divisis') as divisi_table_exists;
"

# Expected: blocks_with_estates > 0, divisi_table_exists = 0
```

## Application Code Updates Required

### Database Queries
```sql
-- OLD: Direct estate to block relationship
SELECT * FROM blocks WHERE estate_id = ?

-- NEW: Through division relationship  
SELECT b.* FROM blocks b 
JOIN divisis d ON b.divisi_id = d.id 
WHERE d.estate_id = ?
```

### API Endpoints to Update
- Block CRUD operations (use `divisiId` instead of `estateId`)
- User access control (add division-level permissions)
- Reporting queries (include division level)
- Mobile sync operations (handle division data)

### Frontend Components
- Add division selection dropdowns
- Update block forms to select division
- Add user-division management interface
- Update hierarchy displays

## Performance Considerations

### New Indexes Added
- `idx_divisis_estate` - Fast estate → division lookups
- `idx_divisis_estate_code` - Division lookup by estate + code
- `idx_blocks_divisi` - Fast division → block lookups
- `idx_blocks_divisi_code` - Block lookup by division + code

### Query Performance Impact
- **Estate to Block queries:** Now requires one additional join through division
- **Division filtering:** Much faster with dedicated indexes
- **User access control:** More granular but slightly more complex

### Monitoring Recommendations
```sql
-- Monitor query performance
SELECT 
  schemaname,
  tablename, 
  indexname,
  idx_tup_read,
  idx_tup_fetch
FROM pg_stat_user_indexes 
WHERE tablename IN ('divisis', 'blocks')
ORDER BY idx_tup_read DESC;
```

## Troubleshooting

### Common Issues

#### Issue: Foreign Key Constraint Violation
```
ERROR: insert or update on table "blocks" violates foreign key constraint
```
**Solution:** Check that all divisions exist before updating blocks

#### Issue: Unique Constraint Violation  
```
ERROR: duplicate key value violates unique constraint "divisis_estate_id_code_key"
```
**Solution:** Ensure division codes are unique within each estate

#### Issue: Migration Timeout
```
ERROR: canceling statement due to statement timeout
```  
**Solution:** Increase statement timeout or run migration during low-traffic period

### Recovery Procedures

#### Partial Migration Failure
1. Check which step failed in migration log
2. Fix underlying issue  
3. Resume migration from failed step
4. Or rollback and retry after fixing

#### Data Inconsistency After Migration
1. Run validation script to identify issues
2. Fix data manually with targeted SQL
3. Re-run validation to confirm fixes
4. Document any manual corrections made

## Success Criteria

Migration is considered successful when:
- [ ] All validation checks pass
- [ ] No data loss detected  
- [ ] All existing functionality works
- [ ] Performance within acceptable limits
- [ ] User access controls function properly
- [ ] Mobile sync works with new hierarchy
- [ ] Reporting displays new division level

## Contact Information

**Database Team:** database@agrinova.com  
**Migration Owner:** Database Architect  
**Emergency Contact:** +62-xxx-xxxx-xxxx

For issues during migration, contact the database team immediately.

## Change Log

| Date | Version | Changes | Author |
|------|---------|---------|---------|
| 2025-08-22 | 1.0 | Initial migration created | Database Architect |

---

**Next Migration:** TBD  
**Related Documentation:** `/infra/prisma/HIERARCHY_MIGRATION.md`