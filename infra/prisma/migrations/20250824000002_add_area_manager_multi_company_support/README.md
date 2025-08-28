# Area Manager Multi-Company Assignment Migration

## Overview

This migration implements comprehensive multi-company assignment support for the Area Manager role in the Agrinova system, with exclusive super-admin control over these assignments.

## Migration Details

- **Migration ID**: `20250824000002_add_area_manager_multi_company_support`
- **Created**: 2025-08-24
- **Type**: Schema Enhancement + Business Logic
- **Risk Level**: Low (Non-destructive, additive changes)

## What This Migration Does

### 1. New Database Objects

#### Tables Created
- **`area_manager_companies`**: Main junction table for Area Manager multi-company assignments
  - Supports many-to-many relationship between Area Manager users and companies
  - Includes granular permissions per company assignment
  - Enforces super-admin exclusive control through audit fields

#### Views Created
- **`user_area_manager_companies`**: Simplified query view showing Area Manager assignments with company details and permissions

#### Functions Created
- **`get_area_manager_companies(user_id)`**: Returns all company assignments for a specific Area Manager
- **`check_area_manager_company_access(user_id, company_id, permission_type)`**: Validates Area Manager access to specific company resources
- **`get_area_manager_statistics(user_id?)`**: Provides comprehensive assignment statistics

#### Triggers Created
- **Role validation trigger**: Ensures only AREA_MANAGER role can be assigned to multiple companies
- **Audit trail trigger**: Tracks all assignment changes with super-admin accountability

### 2. Business Rules Implemented

#### Data Integrity Constraints
- Area Manager users can only be assigned to active companies
- Prevents duplicate assignments (same user to same company)
- Validates user has AREA_MANAGER role before assignment
- Ensures company is active before assignment

#### Permission Structure
- **`can_view_reports`**: Access to cross-company reporting
- **`can_manage_users`**: User management within assigned companies
- **`can_access_system_logs`**: System log access for assigned companies  
- **`can_export_data`**: Data export permissions

#### Super-Admin Control
- Only super-admin can create/modify Area Manager assignments
- All assignments tracked with `created_by` and `updated_by` fields
- Complete audit trail for assignment changes

### 3. Performance Optimizations

#### Indexes Created
- Core lookup indexes on `user_id`, `company_id`
- Composite indexes for common query patterns
- Filtered indexes for active assignments
- Performance indexes for permission checks

#### Query Optimization
- Materialized view pattern for fast assignment lookups
- Optimized functions for common business operations
- Efficient join patterns for multi-company queries

## Integration Points

### Frontend Integration
- Enhanced Area Manager user interface with multi-company selection
- Super-admin exclusive Area Manager management interface
- Permission indicators showing multi-company assignments
- Validation for Area Manager assignment operations

### API Integration
- New endpoints for Area Manager company assignments
- Permission middleware for multi-company access validation
- Super-admin authentication for assignment operations
- Bulk assignment operations support

### Authentication Integration
- Area Manager multi-company context switching
- Permission validation across assigned companies
- Cross-company data access control
- Session management for multi-company users

## Data Migration Strategy

### Safe Migration Approach
1. **Non-destructive**: No existing data is modified
2. **Additive**: Only adds new functionality
3. **Backward compatible**: Existing Area Manager users continue to work
4. **Atomic**: All changes in single transaction

### Migration Steps
1. Create new table structure
2. Add indexes and constraints
3. Create utility functions and views
4. Set up triggers for data integrity
5. Validate migration success

### Post-Migration Tasks
1. Update application code to use new multi-company features
2. Migrate existing Area Manager users to multi-company assignments
3. Configure super-admin permissions for assignment management
4. Test multi-company functionality across all user interfaces

## Rollback Information

### Rollback Safety
- Complete rollback script provided (`rollback.sql`)
- Safe to rollback at any time (no data dependencies)
- All created objects cleanly removed
- Audit log cleanup optional

### Rollback Impact
- All Area Manager multi-company assignments will be lost
- Area Manager users will revert to single-company assignment model
- Application code using multi-company features will need updates

## Testing Strategy

### Unit Tests
- Area Manager assignment validation
- Permission checking functions
- Super-admin exclusive access controls
- Data integrity constraints

### Integration Tests
- Multi-company user interface functionality
- Cross-company data access validation
- Super-admin assignment management workflows
- API endpoint authentication and authorization

### Performance Tests
- Assignment lookup query performance
- Multi-company permission validation speed
- Index effectiveness for large datasets
- Function execution time benchmarks

## Monitoring & Maintenance

### Key Metrics to Monitor
- Number of Area Manager users with multi-company assignments
- Assignment distribution across companies
- Permission usage patterns
- Query performance for multi-company operations

### Regular Maintenance Tasks
- Monitor assignment table growth
- Verify index effectiveness
- Review audit log accumulation
- Validate data integrity constraints

### Alert Conditions
- Users assigned to inactive companies
- Assignments without proper super-admin authorization
- Performance degradation in assignment queries
- Audit trail gaps or inconsistencies

## Security Considerations

### Access Control
- Super-admin exclusive assignment control
- Area Manager cannot self-assign to companies
- Permission-based resource access validation
- Complete audit trail for security reviews

### Data Protection
- Sensitive assignment data properly constrained
- Cross-company data isolation maintained
- Permission escalation prevention
- Secure function execution context

## Business Impact

### Benefits
- **Enhanced Flexibility**: Area Managers can monitor multiple companies
- **Improved Oversight**: Cross-company visibility for regional management
- **Scalability**: Support for complex organizational structures
- **Governance**: Super-admin control ensures proper assignment management

### Risk Mitigation
- Non-destructive migration minimizes deployment risk
- Complete rollback capability provides safety net
- Comprehensive testing strategy validates functionality
- Audit trail enables security monitoring and compliance

## Dependencies

### Database Requirements
- PostgreSQL 12+ (for advanced constraint features)
- UUID extension for primary keys
- JSONB support for audit metadata
- Trigger and function capabilities

### Application Requirements
- Super-admin authentication system
- Multi-company user interface components
- Permission validation middleware
- Area Manager role management

## Success Criteria

### Technical Success
- ✅ All database objects created without errors
- ✅ Indexes created with acceptable performance impact
- ✅ Functions and triggers working correctly
- ✅ Data integrity constraints properly enforced

### Business Success
- ✅ Super-admin can assign Area Managers to multiple companies
- ✅ Area Managers can access assigned company data
- ✅ Permission system properly restricts access
- ✅ Audit trail captures all assignment changes

### Performance Success  
- ✅ Assignment queries execute in < 100ms
- ✅ Permission checks complete in < 50ms
- ✅ Multi-company user interface responds quickly
- ✅ No significant impact on existing operations

---

**Migration Status**: Ready for deployment
**Estimated Deployment Time**: 5-10 minutes
**Recommended Deployment Window**: During maintenance window (low impact)
**Rollback Time**: 2-3 minutes if needed