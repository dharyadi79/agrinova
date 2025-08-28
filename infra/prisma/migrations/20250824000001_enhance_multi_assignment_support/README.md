# Multi-Assignment Enhancement Migration

## Overview
This migration enhances the existing Agrinova database schema to provide optimized support for multi-assignment capabilities for Manager and Asisten roles. 

**Important**: The core multi-assignment functionality already exists in the database via `user_estates` and `user_divisis` tables. This migration adds performance optimizations, constraints, and utility functions.

## Migration Details

### Date: 2025-08-24
### Migration ID: `20250824000001_enhance_multi_assignment_support`

## What This Migration Does

### 1. **Views for Better Queries**
- `user_manager_estates`: Clean view of Manager users with their assigned estates
- `user_asisten_divisions`: Clean view of Asisten users with their assigned divisions

### 2. **Materialized Views for Performance** 
- `mv_manager_estate_permissions`: Fast lookup for Manager estate permissions
- `mv_asisten_division_permissions`: Fast lookup for Asisten division permissions

### 3. **Specialized Indexes**
- Optimized composite indexes for multi-assignment queries
- Filtered indexes for active users and resources only
- Concurrent index creation to minimize downtime

### 4. **Business Rule Constraints**
- Ensures Managers can only be assigned to estates within their company
- Ensures Asistens can only be assigned to divisions within their company

### 5. **Utility Functions**
- `get_manager_estates(user_id)`: Get all estates for a Manager
- `get_asisten_divisions(user_id)`: Get all divisions for an Asisten  
- `check_user_resource_permission()`: Check user access to resources
- `refresh_multi_assignment_views()`: Refresh materialized views

## Current Multi-Assignment Support

The database **already supports** multi-assignment through:

### Manager Multi-Estate Assignment
```sql
-- Managers can be assigned to multiple estates via user_estates table
INSERT INTO user_estates (id, user_id, estate_id) 
VALUES (gen_random_uuid(), 'manager-id', 'estate-1-id');

INSERT INTO user_estates (id, user_id, estate_id) 
VALUES (gen_random_uuid(), 'manager-id', 'estate-2-id');
```

### Asisten Multi-Division Assignment  
```sql
-- Asistens can be assigned to multiple divisions via user_divisis table
INSERT INTO user_divisis (id, user_id, divisi_id)
VALUES (gen_random_uuid(), 'asisten-id', 'division-1-id');

INSERT INTO user_divisis (id, user_id, divisi_id)
VALUES (gen_random_uuid(), 'asisten-id', 'division-2-id');
```

## Performance Benefits

### Before Migration
- Complex JOINs required for permission checks
- No specialized indexes for multi-assignment queries
- Potential slow queries for users with many assignments

### After Migration  
- Materialized views for sub-second permission lookups
- Optimized indexes for common query patterns
- Utility functions reduce code complexity

## Usage Examples

### Get Manager Estates
```sql
SELECT * FROM get_manager_estates('manager-user-id');
```

### Get Asisten Divisions
```sql
SELECT * FROM get_asisten_divisions('asisten-user-id');
```

### Check Resource Permission
```sql
SELECT check_user_resource_permission('user-id', 'estate', 'estate-id');
SELECT check_user_resource_permission('user-id', 'division', 'division-id');
SELECT check_user_resource_permission('user-id', 'block', 'block-id');
```

### Query Views
```sql
-- All Manager assignments
SELECT * FROM user_manager_estates WHERE user_id = 'manager-id';

-- All Asisten assignments  
SELECT * FROM user_asisten_divisions WHERE user_id = 'asisten-id';
```

## API Integration Recommendations

### 1. **User Permissions Endpoint**
```typescript
// GET /api/users/{userId}/permissions
interface UserPermissions {
  userId: string;
  role: UserRole;
  assignedEstates?: Estate[];  // For MANAGER
  assignedDivisions?: Division[]; // For ASISTEN
  totalAssignments: number;
}
```

### 2. **Permission Check Middleware**
```typescript
async function checkResourcePermission(
  userId: string, 
  resourceType: 'estate' | 'division' | 'block',
  resourceId: string
): Promise<boolean> {
  // Use check_user_resource_permission function
  return await prisma.$queryRaw`
    SELECT check_user_resource_permission(${userId}, ${resourceType}, ${resourceId})
  `;
}
```

### 3. **Multi-Assignment Management**
```typescript
// POST /api/users/{userId}/assignments/estates
async function assignManagerToEstates(userId: string, estateIds: string[]) {
  await prisma.userEstate.createMany({
    data: estateIds.map(estateId => ({
      userId,
      estateId,
      id: generateId()
    }))
  });
}
```

## Maintenance

### Refresh Materialized Views
The materialized views should be refreshed periodically (daily/hourly based on assignment change frequency):

```sql
SELECT refresh_multi_assignment_views();
```

### Monitor Performance
Check query performance with:
```sql
EXPLAIN ANALYZE SELECT * FROM user_manager_estates WHERE user_id = 'some-id';
```

## Rollback Plan

If issues arise, run the rollback migration:
```bash
# Apply rollback (removes enhancements but keeps core functionality)
psql -f rollback.sql
```

The rollback will:
- Remove optimization views and functions  
- Drop specialized indexes
- Remove business rule constraints
- **Preserve all assignment data** in core tables

## Testing Recommendations

1. **Load Test**: Test with users having 10+ estate/division assignments
2. **Permission Tests**: Verify resource access checks work correctly
3. **Query Performance**: Benchmark before/after migration
4. **Offline Sync**: Ensure mobile sync still works with new constraints

## Schema Compatibility

This migration is **backward compatible** with:
- Existing Prisma client code
- Current API endpoints  
- Mobile app sync functionality
- Web dashboard queries

The core `user_estates` and `user_divisis` tables remain unchanged.