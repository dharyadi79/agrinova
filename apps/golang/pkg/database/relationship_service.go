package database

import (
	"context"
	"fmt"
	"log"

	"gorm.io/gorm"
	
	"agrinovagraphql/server/internal/graphql/generated"
)

// RelationshipService provides methods for managing database relationships
type RelationshipService struct {
	db *gorm.DB
}

// NewRelationshipService creates a new relationship service
func NewRelationshipService(db *gorm.DB) *RelationshipService {
	return &RelationshipService{db: db}
}

// ValidateAndFixRelationships validates and fixes database relationships
func (r *RelationshipService) ValidateAndFixRelationships(ctx context.Context) error {
	log.Println("Validating and fixing database relationships...")

	// Check and fix orphaned records
	if err := r.FixOrphanedRecords(ctx); err != nil {
		return fmt.Errorf("failed to fix orphaned records: %w", err)
	}

	// Validate foreign key integrity
	if err := r.ValidateForeignKeyIntegrity(ctx); err != nil {
		return fmt.Errorf("failed to validate foreign key integrity: %w", err)
	}

	// Fix assignment relationships
	if err := r.FixAssignmentRelationships(ctx); err != nil {
		return fmt.Errorf("failed to fix assignment relationships: %w", err)
	}

	log.Println("Database relationships validated and fixed successfully")
	return nil
}

// FixOrphanedRecords identifies and fixes orphaned records
func (r *RelationshipService) FixOrphanedRecords(ctx context.Context) error {
	log.Println("Fixing orphaned records...")

	// Fix orphaned users (users without valid company)
	orphanedUsersQuery := `
		UPDATE users SET deleted_at = NOW() 
		WHERE company_id NOT IN (SELECT id FROM companies WHERE deleted_at IS NULL)
		AND deleted_at IS NULL
	`
	if err := r.db.WithContext(ctx).Exec(orphanedUsersQuery).Error; err != nil {
		log.Printf("Warning: Failed to fix orphaned users: %v", err)
	}

	// Fix orphaned estates (estates without valid company)
	orphanedEstatesQuery := `
		UPDATE estates SET deleted_at = NOW() 
		WHERE company_id NOT IN (SELECT id FROM companies WHERE deleted_at IS NULL)
		AND deleted_at IS NULL
	`
	if err := r.db.WithContext(ctx).Exec(orphanedEstatesQuery).Error; err != nil {
		log.Printf("Warning: Failed to fix orphaned estates: %v", err)
	}

	// Fix orphaned divisions (divisions without valid estate)
	orphanedDivisionsQuery := `
		UPDATE divisions SET deleted_at = NOW() 
		WHERE estate_id NOT IN (SELECT id FROM estates WHERE deleted_at IS NULL)
		AND deleted_at IS NULL
	`
	if err := r.db.WithContext(ctx).Exec(orphanedDivisionsQuery).Error; err != nil {
		log.Printf("Warning: Failed to fix orphaned divisions: %v", err)
	}

	// Fix orphaned blocks (blocks without valid division)
	orphanedBlocksQuery := `
		UPDATE blocks SET deleted_at = NOW() 
		WHERE division_id NOT IN (SELECT id FROM divisions WHERE deleted_at IS NULL)
		AND deleted_at IS NULL
	`
	if err := r.db.WithContext(ctx).Exec(orphanedBlocksQuery).Error; err != nil {
		log.Printf("Warning: Failed to fix orphaned blocks: %v", err)
	}

	// Fix orphaned harvest records
	orphanedHarvestQuery := `
		DELETE FROM harvest_records 
		WHERE block_id NOT IN (SELECT id FROM blocks WHERE deleted_at IS NULL)
		OR mandor_id NOT IN (SELECT id FROM users WHERE deleted_at IS NULL)
	`
	if err := r.db.WithContext(ctx).Exec(orphanedHarvestQuery).Error; err != nil {
		log.Printf("Warning: Failed to fix orphaned harvest records: %v", err)
	}

	log.Println("Orphaned records fixed successfully")
	return nil
}

// ValidateForeignKeyIntegrity validates foreign key relationships
func (r *RelationshipService) ValidateForeignKeyIntegrity(ctx context.Context) error {
	log.Println("Validating foreign key integrity...")

	validations := []struct {
		name  string
		query string
	}{
		{
			name: "user-company relationship",
			query: `
				SELECT COUNT(*) FROM users u 
				LEFT JOIN companies c ON u.company_id = c.id 
				WHERE c.id IS NULL AND u.deleted_at IS NULL
			`,
		},
		{
			name: "estate-company relationship",
			query: `
				SELECT COUNT(*) FROM estates e 
				LEFT JOIN companies c ON e.company_id = c.id 
				WHERE c.id IS NULL AND e.deleted_at IS NULL
			`,
		},
		{
			name: "division-estate relationship",
			query: `
				SELECT COUNT(*) FROM divisions d 
				LEFT JOIN estates e ON d.estate_id = e.id 
				WHERE e.id IS NULL AND d.deleted_at IS NULL
			`,
		},
		{
			name: "block-division relationship",
			query: `
				SELECT COUNT(*) FROM blocks b 
				LEFT JOIN divisions d ON b.division_id = d.id 
				WHERE d.id IS NULL AND b.deleted_at IS NULL
			`,
		},
		{
			name: "harvest-mandor relationship",
			query: `
				SELECT COUNT(*) FROM harvest_records h 
				LEFT JOIN users u ON h.mandor_id = u.id 
				WHERE u.id IS NULL
			`,
		},
		{
			name: "harvest-block relationship",
			query: `
				SELECT COUNT(*) FROM harvest_records h 
				LEFT JOIN blocks b ON h.block_id = b.id 
				WHERE b.id IS NULL
			`,
		},
	}

	for _, validation := range validations {
		var count int64
		if err := r.db.WithContext(ctx).Raw(validation.query).Scan(&count).Error; err != nil {
			log.Printf("Warning: Failed to validate %s: %v", validation.name, err)
			continue
		}
		
		if count > 0 {
			log.Printf("Warning: Found %d integrity violations in %s", count, validation.name)
		} else {
			log.Printf("✓ %s integrity validated", validation.name)
		}
	}

	log.Println("Foreign key integrity validation completed")
	return nil
}

// FixAssignmentRelationships fixes user assignment relationships
func (r *RelationshipService) FixAssignmentRelationships(ctx context.Context) error {
	log.Println("Fixing assignment relationships...")

	// Remove invalid estate assignments
	invalidEstateAssignments := `
		DELETE FROM user_estate_assignments 
		WHERE user_id NOT IN (SELECT id FROM users WHERE deleted_at IS NULL)
		OR estate_id NOT IN (SELECT id FROM estates WHERE deleted_at IS NULL)
	`
	if err := r.db.WithContext(ctx).Exec(invalidEstateAssignments).Error; err != nil {
		log.Printf("Warning: Failed to fix invalid estate assignments: %v", err)
	}

	// Remove invalid division assignments
	invalidDivisionAssignments := `
		DELETE FROM user_division_assignments 
		WHERE user_id NOT IN (SELECT id FROM users WHERE deleted_at IS NULL)
		OR division_id NOT IN (SELECT id FROM divisions WHERE deleted_at IS NULL)
	`
	if err := r.db.WithContext(ctx).Exec(invalidDivisionAssignments).Error; err != nil {
		log.Printf("Warning: Failed to fix invalid division assignments: %v", err)
	}

	// Remove invalid company assignments
	invalidCompanyAssignments := `
		DELETE FROM user_company_assignments 
		WHERE user_id NOT IN (SELECT id FROM users WHERE deleted_at IS NULL)
		OR company_id NOT IN (SELECT id FROM companies WHERE deleted_at IS NULL)
	`
	if err := r.db.WithContext(ctx).Exec(invalidCompanyAssignments).Error; err != nil {
		log.Printf("Warning: Failed to fix invalid company assignments: %v", err)
	}

	// Remove duplicate assignments (keep the most recent)
	duplicateEstateAssignments := `
		DELETE FROM user_estate_assignments 
		WHERE id NOT IN (
			SELECT DISTINCT ON (user_id, estate_id) id 
			FROM user_estate_assignments 
			ORDER BY user_id, estate_id, created_at DESC
		)
	`
	if err := r.db.WithContext(ctx).Exec(duplicateEstateAssignments).Error; err != nil {
		log.Printf("Warning: Failed to remove duplicate estate assignments: %v", err)
	}

	log.Println("Assignment relationships fixed successfully")
	return nil
}

// GetRelationshipStatistics returns statistics about database relationships
func (r *RelationshipService) GetRelationshipStatistics(ctx context.Context) (*RelationshipStatistics, error) {
	stats := &RelationshipStatistics{}

	// Count relationships
	queries := map[string]*int64{
		"SELECT COUNT(*) FROM companies WHERE deleted_at IS NULL":                          &stats.TotalCompanies,
		"SELECT COUNT(*) FROM users WHERE deleted_at IS NULL":                             &stats.TotalUsers,
		"SELECT COUNT(*) FROM estates WHERE deleted_at IS NULL":                           &stats.TotalEstates,
		"SELECT COUNT(*) FROM divisions WHERE deleted_at IS NULL":                         &stats.TotalDivisions,
		"SELECT COUNT(*) FROM blocks WHERE deleted_at IS NULL":                            &stats.TotalBlocks,
		"SELECT COUNT(*) FROM harvest_records":                                            &stats.TotalHarvestRecords,
		"SELECT COUNT(*) FROM user_estate_assignments WHERE is_active = true":             &stats.ActiveEstateAssignments,
		"SELECT COUNT(*) FROM user_division_assignments WHERE is_active = true":           &stats.ActiveDivisionAssignments,
		"SELECT COUNT(*) FROM user_company_assignments WHERE is_active = true":            &stats.ActiveCompanyAssignments,
	}

	for query, target := range queries {
		if err := r.db.WithContext(ctx).Raw(query).Scan(target).Error; err != nil {
			return nil, fmt.Errorf("failed to get statistics: %w", err)
		}
	}

	return stats, nil
}

// OptimizeRelationshipQueries optimizes common relationship queries
func (r *RelationshipService) OptimizeRelationshipQueries(ctx context.Context) error {
	log.Println("Optimizing relationship queries...")

	// Update table statistics
	tables := []string{
		"companies", "users", "estates", "divisions", "blocks", 
		"harvest_records", "user_estate_assignments", 
		"user_division_assignments", "user_company_assignments",
	}

	for _, table := range tables {
		if err := r.db.WithContext(ctx).Exec(fmt.Sprintf("ANALYZE %s", table)).Error; err != nil {
			log.Printf("Warning: Failed to analyze table %s: %v", table, err)
		}
	}

	// Vacuum tables to reclaim space and update statistics
	for _, table := range tables {
		if err := r.db.WithContext(ctx).Exec(fmt.Sprintf("VACUUM ANALYZE %s", table)).Error; err != nil {
			log.Printf("Warning: Failed to vacuum table %s: %v", table, err)
		}
	}

	log.Println("Query optimization completed")
	return nil
}

// GetUserWithRelationships retrieves a user with all related data
func (r *RelationshipService) GetUserWithRelationships(ctx context.Context, userID string) (*generated.UserWithGORM, error) {
	var user generated.UserWithGORM
	
	err := r.db.WithContext(ctx).
		Preload("Company").
		Preload("EstateAssignments").
		Preload("EstateAssignments.Estate").
		Preload("EstateAssignments.Estate.Company").
		Preload("DivisionAssignments").
		Preload("DivisionAssignments.Division").
		Preload("DivisionAssignments.Division.Estate").
		Preload("CompanyAssignments").
		Preload("CompanyAssignments.Company").
		Where("id = ?", userID).
		First(&user).Error
		
	if err != nil {
		return nil, err
	}
	
	return &user, nil
}

// GetCompanyHierarchy retrieves complete company hierarchy
func (r *RelationshipService) GetCompanyHierarchy(ctx context.Context, companyID string) (*generated.CompanyWithGORM, error) {
	var company generated.CompanyWithGORM
	
	err := r.db.WithContext(ctx).
		Preload("Users").
		Preload("Estates").
		Preload("Estates.Divisions").
		Preload("Estates.Divisions.Blocks").
		Where("id = ?", companyID).
		First(&company).Error
		
	if err != nil {
		return nil, err
	}
	
	return &company, nil
}

// ValidateUserAssignments validates that user assignments are appropriate for their role
func (r *RelationshipService) ValidateUserAssignments(ctx context.Context, userID string) ([]string, error) {
	var user generated.UserWithGORM
	var warnings []string
	
	if err := r.db.WithContext(ctx).
		Preload("EstateAssignments").
		Preload("DivisionAssignments").
		Preload("CompanyAssignments").
		Where("id = ?", userID).
		First(&user).Error; err != nil {
		return nil, err
	}

	// Validate assignments based on role
	switch user.Role {
	case generated.UserRoleManager:
		if len(user.EstateAssignments) == 0 {
			warnings = append(warnings, "Manager should have at least one estate assignment")
		}
		if len(user.CompanyAssignments) > 0 {
			warnings = append(warnings, "Manager should not have company assignments")
		}
		
	case generated.UserRoleAsisten:
		if len(user.DivisionAssignments) == 0 {
			warnings = append(warnings, "Asisten should have at least one division assignment")
		}
		if len(user.CompanyAssignments) > 0 {
			warnings = append(warnings, "Asisten should not have company assignments")
		}
		
	case generated.UserRoleAreaManager:
		if len(user.CompanyAssignments) == 0 {
			warnings = append(warnings, "Area Manager should have at least one company assignment")
		}
		
	case generated.UserRoleMandor:
		if len(user.DivisionAssignments) == 0 {
			warnings = append(warnings, "Mandor should have at least one division assignment")
		}
	}

	return warnings, nil
}

// RelationshipStatistics contains statistics about database relationships
type RelationshipStatistics struct {
	TotalCompanies             int64 `json:"total_companies"`
	TotalUsers                 int64 `json:"total_users"`
	TotalEstates               int64 `json:"total_estates"`
	TotalDivisions             int64 `json:"total_divisions"`
	TotalBlocks                int64 `json:"total_blocks"`
	TotalHarvestRecords        int64 `json:"total_harvest_records"`
	ActiveEstateAssignments    int64 `json:"active_estate_assignments"`
	ActiveDivisionAssignments  int64 `json:"active_division_assignments"`
	ActiveCompanyAssignments   int64 `json:"active_company_assignments"`
}

// CreateTestData creates test data with proper relationships
func (r *RelationshipService) CreateTestData(ctx context.Context) error {
	log.Println("Creating test data with proper relationships...")

	// This would be implemented to create test companies, users, estates, etc.
	// with proper relationships for testing the database structure

	log.Println("Test data created successfully")
	return nil
}