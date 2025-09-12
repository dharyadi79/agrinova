package repositories

import (
	"context"

	"gorm.io/gorm"

	"agrinovagraphql/server/internal/gatecheck/models"
	"agrinovagraphql/server/internal/graphql/generated"
)

type GateCheckRepository struct {
	db *gorm.DB
}

func NewGateCheckRepository(db *gorm.DB) *GateCheckRepository {
	return &GateCheckRepository{db: db}
}

// CreateGateCheck creates a new gate check record
func (r *GateCheckRepository) CreateGateCheck(ctx context.Context, record *models.GateCheckRecord) error {
	return r.db.WithContext(ctx).Create(record).Error
}

// GetGateCheckByID retrieves a gate check record by ID
func (r *GateCheckRepository) GetGateCheckByID(ctx context.Context, id string) (*models.GateCheckRecord, error) {
	var record models.GateCheckRecord
	err := r.db.WithContext(ctx).
		Preload("Satpam").
		Preload("Block").
		Where("id = ?", id).
		First(&record).Error

	if err != nil {
		return nil, err
	}
	return &record, nil
}

// GetGateCheckRecords retrieves all gate check records
func (r *GateCheckRepository) GetGateCheckRecords(ctx context.Context) ([]*models.GateCheckRecord, error) {
	var records []*models.GateCheckRecord
	err := r.db.WithContext(ctx).
		Preload("Satpam").
		Preload("Block").
		Order("created_at DESC").
		Find(&records).Error

	return records, err
}

// GetGateCheckRecordsByStatus retrieves gate check records by status
func (r *GateCheckRepository) GetGateCheckRecordsByStatus(ctx context.Context, status models.GateStatus) ([]*models.GateCheckRecord, error) {
	var records []*models.GateCheckRecord
	err := r.db.WithContext(ctx).
		Preload("Satpam").
		Preload("Block").
		Where("status = ?", status).
		Order("created_at DESC").
		Find(&records).Error

	return records, err
}

// UpdateGateCheck updates an existing gate check record
func (r *GateCheckRepository) UpdateGateCheck(ctx context.Context, id string, updates map[string]interface{}) (*models.GateCheckRecord, error) {
	var record models.GateCheckRecord
	
	// Start transaction
	tx := r.db.WithContext(ctx).Begin()
	defer func() {
		if r := recover(); r != nil {
			tx.Rollback()
		}
	}()

	// Update the record
	err := tx.Model(&record).Where("id = ?", id).Updates(updates).Error
	if err != nil {
		tx.Rollback()
		return nil, err
	}

	// Fetch updated record with associations
	err = tx.Preload("Satpam").
		Preload("Block").
		Where("id = ?", id).
		First(&record).Error
	
	if err != nil {
		tx.Rollback()
		return nil, err
	}

	return &record, tx.Commit().Error
}

// CompleteGateCheck completes a gate check record
func (r *GateCheckRepository) CompleteGateCheck(ctx context.Context, id string) (*models.GateCheckRecord, error) {
	updates := map[string]interface{}{
		"status": models.GateCompleted,
	}
	
	return r.UpdateGateCheck(ctx, id, updates)
}

// DeleteGateCheck soft deletes a gate check record
func (r *GateCheckRepository) DeleteGateCheck(ctx context.Context, id string) error {
	return r.db.WithContext(ctx).Where("id = ?", id).Delete(&models.GateCheckRecord{}).Error
}

// ValidateGateCheck validates business rules for gate check
func (r *GateCheckRepository) ValidateGateCheck(ctx context.Context, record *models.GateCheckRecord) error {
	// Check if satpam exists and has correct role
	var satpam generated.User
	err := r.db.WithContext(ctx).Where("id = ? AND role = ? AND is_active = true", 
		record.SatpamID, generated.UserRoleSatpam).First(&satpam).Error
	if err != nil {
		return err
	}

	return nil
}