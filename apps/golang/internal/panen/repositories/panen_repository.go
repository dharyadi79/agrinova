package repositories

import (
	"context"
	"fmt"
	"strings"
	"time"

	"gorm.io/gorm"

	"agrinovagraphql/server/internal/graphql/domain/auth"
	"agrinovagraphql/server/internal/graphql/domain/mandor"
	"agrinovagraphql/server/internal/graphql/domain/master"
	"agrinovagraphql/server/internal/panen/models"
)

type PanenRepository struct {
	db *gorm.DB
}

func NewPanenRepository(db *gorm.DB) *PanenRepository {
	return &PanenRepository{db: db}
}

// CreateHarvestRecord creates a new harvest record
func (r *PanenRepository) CreateHarvestRecord(ctx context.Context, record *mandor.HarvestRecord) error {
	return r.db.WithContext(ctx).Create(record).Error
}

// GetHarvestRecordByID retrieves a harvest record by ID with associations
func (r *PanenRepository) GetHarvestRecordByID(ctx context.Context, id string) (*mandor.HarvestRecord, error) {
	var record mandor.HarvestRecord
	err := r.db.WithContext(ctx).
		Preload("Mandor").
		Preload("Block").
		Preload("Block.Division").
		Preload("Block.Division.Estate").
		Preload("Block.Division.Estate.Company").
		Where("id = ?", id).
		First(&record).Error

	if err != nil {
		return nil, err
	}
	return &record, nil
}

// GetByLocalID retrieves a harvest record by local ID and mandor ID
func (r *PanenRepository) GetByLocalID(ctx context.Context, localID, mandorID string) (*models.HarvestRecord, error) {
	var record models.HarvestRecord
	err := r.db.WithContext(ctx).
		Preload("Mandor").
		Preload("Block").
		Preload("Block.Division").
		Preload("Block.Division.Estate").
		Preload("Block.Division.Estate.Company").
		Where("local_id = ? AND mandor_id = ?", localID, mandorID).
		First(&record).Error

	if err != nil {
		return nil, err
	}
	return &record, nil
}

// GetHarvestRecords retrieves harvest records with optional filters
func (r *PanenRepository) GetHarvestRecords(ctx context.Context, filters *models.HarvestFilters) ([]*mandor.HarvestRecord, error) {
	query := r.db.WithContext(ctx).
		Preload("Mandor").
		Preload("Block").
		Preload("Block.Division").
		Preload("Block.Division.Estate").
		Preload("Block.Division.Estate.Company")

	// Apply filters
	query = r.applyHarvestFilters(query, filters)

	var records []*mandor.HarvestRecord
	err := query.Find(&records).Error
	return records, err
}

// GetHarvestRecordsByStatus retrieves harvest records filtered by status
func (r *PanenRepository) GetHarvestRecordsByStatus(ctx context.Context, status mandor.HarvestStatus) ([]*mandor.HarvestRecord, error) {
	var records []*mandor.HarvestRecord
	err := r.db.WithContext(ctx).
		Preload("Mandor").
		Preload("Block").
		Preload("Block.Division").
		Preload("Block.Division.Estate").
		Preload("Block.Division.Estate.Company").
		Where("status = ?", status).
		Order("tanggal DESC").
		Find(&records).Error

	return records, err
}

// UpdateHarvestRecord updates an existing harvest record
func (r *PanenRepository) UpdateHarvestRecord(ctx context.Context, id string, updates map[string]interface{}) (*models.HarvestRecord, error) {
	var record models.HarvestRecord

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
	err = tx.Preload("Mandor").
		Preload("Block").
		Preload("Block.Division").
		Preload("Block.Division.Estate").
		Preload("Block.Division.Estate.Company").
		Where("id = ?", id).
		First(&record).Error

	if err != nil {
		tx.Rollback()
		return nil, err
	}

	return &record, tx.Commit().Error
}

// ApproveHarvestRecord approves a harvest record
func (r *PanenRepository) ApproveHarvestRecord(ctx context.Context, id, approvedBy string) (*models.HarvestRecord, error) {
	now := time.Now()
	updates := map[string]interface{}{
		"status":      models.HarvestApproved,
		"approved_by": approvedBy,
		"approved_at": now,
		"updated_at":  now,
	}

	return r.UpdateHarvestRecord(ctx, id, updates)
}

// RejectHarvestRecord rejects a harvest record with reason
func (r *PanenRepository) RejectHarvestRecord(ctx context.Context, id, rejectedReason string) (*models.HarvestRecord, error) {
	now := time.Now()
	updates := map[string]interface{}{
		"status":          models.HarvestRejected,
		"rejected_reason": rejectedReason,
		"updated_at":      now,
	}

	return r.UpdateHarvestRecord(ctx, id, updates)
}

// DeleteHarvestRecord soft deletes a harvest record
func (r *PanenRepository) DeleteHarvestRecord(ctx context.Context, id string) error {
	return r.db.WithContext(ctx).Where("id = ?", id).Delete(&models.HarvestRecord{}).Error
}

// GetHarvestRecordsByMandor retrieves harvest records by mandor ID
func (r *PanenRepository) GetHarvestRecordsByMandor(ctx context.Context, mandorID string) ([]*models.HarvestRecord, error) {
	var records []*models.HarvestRecord
	err := r.db.WithContext(ctx).
		Preload("Mandor").
		Preload("Block").
		Preload("Block.Division").
		Preload("Block.Division.Estate").
		Where("mandor_id = ?", mandorID).
		Order("tanggal DESC").
		Find(&records).Error

	return records, err
}

// GetHarvestRecordsByBlock retrieves harvest records by block ID
func (r *PanenRepository) GetHarvestRecordsByBlock(ctx context.Context, blockID string) ([]*models.HarvestRecord, error) {
	var records []*models.HarvestRecord
	err := r.db.WithContext(ctx).
		Preload("Mandor").
		Preload("Block").
		Where("block_id = ?", blockID).
		Order("tanggal DESC").
		Find(&records).Error

	return records, err
}

// GetHarvestStatistics calculates harvest statistics
func (r *PanenRepository) GetHarvestStatistics(ctx context.Context, filters *models.HarvestFilters) (*models.HarvestStatistics, error) {
	query := r.db.WithContext(ctx).Model(&models.HarvestRecord{})

	// Apply filters (excluding pagination)
	if filters != nil {
		if filters.MandorID != nil {
			query = query.Where("mandor_id = ?", *filters.MandorID)
		}
		if filters.BlockID != nil {
			query = query.Where("block_id = ?", *filters.BlockID)
		}
		if filters.Status != nil {
			query = query.Where("status = ?", *filters.Status)
		}
		if filters.DateFrom != nil {
			query = query.Where("tanggal >= ?", *filters.DateFrom)
		}
		if filters.DateTo != nil {
			query = query.Where("tanggal <= ?", *filters.DateTo)
		}
	}

	stats := &models.HarvestStatistics{
		LastUpdated: time.Now(),
	}

	// Get total records
	query.Count(&stats.TotalRecords)

	// Get status counts
	r.db.WithContext(ctx).Model(&models.HarvestRecord{}).
		Where("status = ?", models.HarvestPending).
		Count(&stats.PendingRecords)

	r.db.WithContext(ctx).Model(&models.HarvestRecord{}).
		Where("status = ?", models.HarvestApproved).
		Count(&stats.ApprovedRecords)

	r.db.WithContext(ctx).Model(&models.HarvestRecord{}).
		Where("status = ?", models.HarvestRejected).
		Count(&stats.RejectedRecords)

	// Get sums
	var totals struct {
		TotalBeratTbs float64
		TotalJanjang  int64
	}

	query.Select("SUM(berat_tbs) as total_berat_tbs, SUM(jumlah_janjang) as total_janjang").
		Scan(&totals)

	stats.TotalBeratTbs = totals.TotalBeratTbs
	stats.TotalJanjang = totals.TotalJanjang

	// Calculate average
	if stats.TotalRecords > 0 {
		stats.AveragePerRecord = stats.TotalBeratTbs / float64(stats.TotalRecords)
	}

	return stats, nil
}

// ValidateHarvestRecord validates business rules for harvest record
func (r *PanenRepository) ValidateHarvestRecord(ctx context.Context, record *mandor.HarvestRecord) error {
	// Check if mandor exists and has correct role
	var mandor auth.User
	err := r.db.WithContext(ctx).Where("id = ? AND role = ? AND is_active = true",
		record.MandorID, auth.UserRoleMandor).First(&mandor).Error
	if err != nil {
		return models.NewHarvestError(models.ErrInvalidMandor, "Mandor tidak valid atau tidak aktif", "mandor_id")
	}

	// Check if block exists
	var block master.Block
	err = r.db.WithContext(ctx).Where("id = ?", record.BlockID).First(&block).Error
	if err != nil {
		return models.NewHarvestError(models.ErrInvalidBlock, "Block tidak ditemukan", "block_id")
	}

	return nil
}

// CanModifyHarvestRecord checks if harvest record can be modified
func (r *PanenRepository) CanModifyHarvestRecord(ctx context.Context, id string) error {
	var record models.HarvestRecord
	err := r.db.WithContext(ctx).Select("status").Where("id = ?", id).First(&record).Error
	if err != nil {
		return models.NewHarvestError(models.ErrHarvestNotFound, "Record panen tidak ditemukan", "id")
	}

	if record.Status == models.HarvestApproved {
		return models.NewHarvestError(models.ErrCannotModifyApproved, "Record yang sudah disetujui tidak dapat dimodifikasi", "status")
	}

	return nil
}

// GetHarvestRecordsByMandorSince retrieves harvest records by mandor ID updated since a given time
// This is used for mobile sync to pull approval status updates from the server
func (r *PanenRepository) GetHarvestRecordsByMandorSince(ctx context.Context, mandorID string, since time.Time) ([]*mandor.HarvestRecord, error) {
	var records []*mandor.HarvestRecord
	err := r.db.WithContext(ctx).
		Preload("Mandor").
		Preload("Block").
		Preload("Block.Division").
		Preload("Block.Division.Estate").
		Preload("Block.Division.Estate.Company").
		Where("mandor_id = ? AND updated_at > ?", mandorID, since).
		Order("updated_at DESC").
		Find(&records).Error

	return records, err
}

// SaveHarvestRecord saves an existing harvest record (for conflict resolution updates)
func (r *PanenRepository) SaveHarvestRecord(ctx context.Context, record *models.HarvestRecord) error {
	return r.db.WithContext(ctx).Save(record).Error
}

// applyHarvestFilters applies filtering, searching, sorting, and pagination to query
func (r *PanenRepository) applyHarvestFilters(query *gorm.DB, filters *models.HarvestFilters) *gorm.DB {
	if filters == nil {
		return query.Order("tanggal DESC").Limit(models.DefaultHarvestLimit)
	}

	// Apply filters
	if filters.MandorID != nil {
		query = query.Where("mandor_id = ?", *filters.MandorID)
	}
	if filters.BlockID != nil {
		query = query.Where("block_id = ?", *filters.BlockID)
	}
	if filters.Status != nil {
		query = query.Where("status = ?", *filters.Status)
	}
	if filters.DateFrom != nil {
		query = query.Where("tanggal >= ?", *filters.DateFrom)
	}
	if filters.DateTo != nil {
		query = query.Where("tanggal <= ?", *filters.DateTo)
	}

	// Apply search
	if filters.Search != nil && *filters.Search != "" {
		searchTerm := "%" + strings.ToLower(*filters.Search) + "%"
		query = query.Where("LOWER(karyawan) LIKE ?", searchTerm)
	}

	// Apply sorting
	orderBy := models.DefaultHarvestOrderBy
	if filters.OrderBy != nil && *filters.OrderBy != "" {
		orderBy = *filters.OrderBy
	}

	orderDir := models.DefaultOrderDir
	if filters.OrderDir != nil && *filters.OrderDir != "" {
		orderDir = strings.ToUpper(*filters.OrderDir)
	}

	query = query.Order(fmt.Sprintf("%s %s", orderBy, orderDir))

	// Apply pagination
	limit := models.DefaultHarvestLimit
	if filters.Limit != nil && *filters.Limit > 0 {
		if *filters.Limit > models.MaxHarvestLimit {
			limit = models.MaxHarvestLimit
		} else {
			limit = *filters.Limit
		}
	}
	query = query.Limit(limit)

	if filters.Offset != nil && *filters.Offset > 0 {
		query = query.Offset(*filters.Offset)
	}

	return query
}
