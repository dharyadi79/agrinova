# Migration 20250824000003: Add Manager to Area Manager Reporting

## Overview
Implements hierarchical reporting structure where Managers report directly to their assigned Area Managers in the Agrinova palm oil harvest management system.

## Changes

### Schema Changes
- Added `reporting_to_area_manager_id` field to `users` table
- Added `ManagerReportsToAreaManager` relationship between Manager and Area Manager roles
- Added indexes for efficient hierarchical queries

### Key Features
1. **Direct Reporting Line**: Each Manager must be assigned to a specific Area Manager
2. **Cross-Estate Oversight**: Area Manager supervises Managers across multiple estates
3. **Multi-Company Coordination**: Area Manager can supervise Managers across different companies
4. **Reporting Validation**: Manager assignment must align with Area Manager's company assignments

### Database Impact
- New column: `reporting_to_area_manager_id` (nullable String, foreign key to users.id)
- New indexes for performance optimization
- Self-referential relationship in users table

### Migration Strategy
- Safe to apply: uses nullable field with SetNull on delete
- Existing Managers will have null reporting relationship initially
- Can be populated through admin interface after migration

## Validation Rules
- Only Manager role users can have `reporting_to_area_manager_id`
- Referenced Area Manager must have AREA_MANAGER role
- Manager's assigned estates must be within Area Manager's assigned companies
- Area Manager must be active to receive Manager assignments

## Testing
- Verify Manager can be assigned to Area Manager
- Test hierarchical queries for reporting structure
- Validate cross-company Manager supervision
- Ensure notification flow works for reporting hierarchy

## Rollback Plan
Rollback script removes the new column and indexes safely without data loss.