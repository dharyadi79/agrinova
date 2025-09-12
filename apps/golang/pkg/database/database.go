package database

import (
	"context"
	"fmt"
	"log"
	
	"gorm.io/driver/postgres"
	"gorm.io/gorm"
	"gorm.io/gorm/logger"
	
	"agrinovagraphql/server/internal/graphql/generated"
)

var (
	db                  *gorm.DB
	relationshipService *RelationshipService
)

// DatabaseConfig holds database connection configuration
type DatabaseConfig struct {
	Host     string
	Port     string
	User     string
	Password string
	DBName   string
	SSLMode  string
}

// DatabaseService provides comprehensive database operations
type DatabaseService struct {
	db                  *gorm.DB
	relationshipService *RelationshipService
}

// Connect initializes the database connection with proper configuration
func Connect(config *DatabaseConfig) (*DatabaseService, error) {
	dsn := fmt.Sprintf("host=%s user=%s password=%s dbname=%s port=%s sslmode=%s TimeZone=Asia/Jakarta",
		config.Host, config.User, config.Password, config.DBName, config.Port, config.SSLMode)
	
	var err error
	db, err = gorm.Open(postgres.Open(dsn), &gorm.Config{
		Logger: logger.Default.LogMode(logger.Info),
		// Enable foreign key constraints
		DisableForeignKeyConstraintWhenMigrating: false,
		// Improve query performance
		PrepareStmt: true,
		// Batch size for bulk operations
		CreateBatchSize: 1000,
	})
	
	if err != nil {
		return nil, fmt.Errorf("failed to connect to database: %w", err)
	}
	
	// Configure connection pool
	if sqlDB, err := db.DB(); err == nil {
		sqlDB.SetMaxOpenConns(100)
		sqlDB.SetMaxIdleConns(10)
	}
	
	// Initialize relationship service
	relationshipService = NewRelationshipService(db)
	
	service := &DatabaseService{
		db:                  db,
		relationshipService: relationshipService,
	}
	
	log.Println("Database connected successfully with relationship management")
	return service, nil
}

// GetDB returns the database instance (for backward compatibility)
func GetDB() *gorm.DB {
	return db
}

// GetRelationshipService returns the relationship service
func GetRelationshipService() *RelationshipService {
	return relationshipService
}

// Initialize runs all database setup including migrations and relationship validation
func (ds *DatabaseService) Initialize(ctx context.Context) error {
	log.Println("Initializing database with GORM migrations...")
	
	// Run GORM migrations
	if err := AutoMigrateWithGORM(ds.db); err != nil {
		return fmt.Errorf("failed to run GORM migrations: %w", err)
	}
	
	// Run legacy migrations for backward compatibility
	if err := AutoMigrate(ds.db); err != nil {
		log.Printf("Warning: Legacy migrations failed: %v", err)
	}
	
	// Validate and fix relationships
	if err := ds.relationshipService.ValidateAndFixRelationships(ctx); err != nil {
		log.Printf("Warning: Relationship validation failed: %v", err)
	}
	
	// Create composite indexes
	if err := CreateCompositeIndexes(ds.db); err != nil {
		log.Printf("Warning: Failed to create composite indexes: %v", err)
	}
	
	// Optimize queries
	if err := ds.relationshipService.OptimizeRelationshipQueries(ctx); err != nil {
		log.Printf("Warning: Query optimization failed: %v", err)
	}
	
	log.Println("Database initialization completed successfully")
	return nil
}

// GetStatistics returns database relationship statistics
func (ds *DatabaseService) GetStatistics(ctx context.Context) (*RelationshipStatistics, error) {
	return ds.relationshipService.GetRelationshipStatistics(ctx)
}

// ValidateUserAssignments validates user role assignments
func (ds *DatabaseService) ValidateUserAssignments(ctx context.Context, userID string) ([]string, error) {
	return ds.relationshipService.ValidateUserAssignments(ctx, userID)
}

// GetUserWithRelationships retrieves user with all relationships
func (ds *DatabaseService) GetUserWithRelationships(ctx context.Context, userID string) (*UserWithRelationships, error) {
	user, err := ds.relationshipService.GetUserWithRelationships(ctx, userID)
	if err != nil {
		return nil, err
	}
	
	// Convert to response format
	result := &UserWithRelationships{
		User:        user,
		EstateIDs:   user.GetActiveEstateIDs(),
		DivisionIDs: user.GetActiveDivisionIDs(),
		CanApprove:  user.CanApproveHarvest(),
	}
	
	return result, nil
}

// GetCompanyHierarchy retrieves complete company hierarchy
func (ds *DatabaseService) GetCompanyHierarchy(ctx context.Context, companyID string) (*CompanyHierarchy, error) {
	company, err := ds.relationshipService.GetCompanyHierarchy(ctx, companyID)
	if err != nil {
		return nil, err
	}
	
	// Convert to response format
	result := &CompanyHierarchy{
		Company: company,
	}
	
	// Calculate hierarchy statistics
	for _, estate := range company.Estates {
		result.TotalEstates++
		for _, division := range estate.Divisions {
			result.TotalDivisions++
			for range division.Blocks {
				result.TotalBlocks++
			}
		}
	}
	
	return result, nil
}

// Health checks database connectivity and relationship integrity
func (ds *DatabaseService) Health(ctx context.Context) error {
	// Test basic connectivity
	if err := ds.db.WithContext(ctx).Exec("SELECT 1").Error; err != nil {
		return fmt.Errorf("database connectivity failed: %w", err)
	}
	
	// Test foreign key integrity (sample)
	if err := ValidateForeignKeyRelationships(ds.db); err != nil {
		return fmt.Errorf("foreign key validation failed: %w", err)
	}
	
	return nil
}

// Response types for API layer

// UserWithRelationships represents a user with their relationship context
type UserWithRelationships struct {
	User        *UserWithGORM `json:"user"`
	EstateIDs   []string      `json:"estate_ids"`
	DivisionIDs []string      `json:"division_ids"`
	CanApprove  bool          `json:"can_approve"`
}

// CompanyHierarchy represents a company with its complete hierarchy
type CompanyHierarchy struct {
	Company        *CompanyWithGORM `json:"company"`
	TotalEstates   int              `json:"total_estates"`
	TotalDivisions int              `json:"total_divisions"`
	TotalBlocks    int              `json:"total_blocks"`
}

// Import from generated models (alias for easier use)
type (
	CompanyWithGORM                   = generated.CompanyWithGORM
	UserWithGORM                      = generated.UserWithGORM
	EstateWithGORM                    = generated.EstateWithGORM
	DivisionWithGORM                  = generated.DivisionWithGORM
	BlockWithGORM                     = generated.BlockWithGORM
	HarvestRecordWithGORM             = generated.HarvestRecordWithGORM
	UserEstateAssignmentWithGORM      = generated.UserEstateAssignmentWithGORM
	UserDivisionAssignmentWithGORM    = generated.UserDivisionAssignmentWithGORM
	UserCompanyAssignmentWithGORM     = generated.UserCompanyAssignmentWithGORM
)