package services

import (
	"context"
	"fmt"
	"time"

	"github.com/google/uuid"
	"gorm.io/gorm"

	"agrinovagraphql/server/internal/graphql/domain/asisten"
	"agrinovagraphql/server/internal/graphql/domain/auth"
	"agrinovagraphql/server/internal/graphql/domain/common"
	"agrinovagraphql/server/internal/graphql/domain/mandor"
	"agrinovagraphql/server/internal/panen/models"
	panenRepos "agrinovagraphql/server/internal/panen/repositories"
)

type PanenService struct {
	db   *gorm.DB
	repo *panenRepos.PanenRepository
}

func NewPanenService(db *gorm.DB) *PanenService {
	return &PanenService{
		db:   db,
		repo: panenRepos.NewPanenRepository(db),
	}
}

// CreateHarvestRecord creates a new harvest record
func (s *PanenService) CreateHarvestRecord(ctx context.Context, input mandor.CreateHarvestRecordInput) (*models.HarvestRecord, error) {
	// Create harvest record
	record := &models.HarvestRecord{
		ID:            uuid.New().String(),
		LocalID:       input.LocalID,
		Tanggal:       input.Tanggal,
		MandorID:      input.MandorID,
		BlockID:       input.BlockID,
		Karyawan:      input.Karyawan,
		BeratTbs:      input.BeratTbs,
		JumlahJanjang: int32(input.JumlahJanjang),
		Status:        models.HarvestPending,
		CreatedAt:     time.Now(),
		UpdatedAt:     time.Now(),
	}

	// Validate business rules
	if err := s.repo.ValidateHarvestRecord(ctx, record); err != nil {
		return nil, err
	}

	// Create record in database
	if err := s.repo.CreateHarvestRecord(ctx, record); err != nil {
		return nil, fmt.Errorf("failed to create harvest record: %w", err)
	}

	// Fetch created record with associations
	createdRecord, err := s.repo.GetHarvestRecordByID(ctx, record.ID)
	if err != nil {
		return nil, fmt.Errorf("failed to fetch created harvest record: %w", err)
	}

	return createdRecord, nil
}

// GetByLocalID retrieves a harvest record by local ID
func (s *PanenService) GetByLocalID(ctx context.Context, localID, mandorID string) (*models.HarvestRecord, error) {
	if localID == "" || mandorID == "" {
		return nil, fmt.Errorf("localID and mandorID are required")
	}
	return s.repo.GetByLocalID(ctx, localID, mandorID)
}

// GetHarvestRecords retrieves harvest records with optional filters
func (s *PanenService) GetHarvestRecords(ctx context.Context) ([]*models.HarvestRecord, error) {
	return s.repo.GetHarvestRecords(ctx, nil)
}

// GetHarvestRecord retrieves a specific harvest record by ID
func (s *PanenService) GetHarvestRecord(ctx context.Context, id string) (*models.HarvestRecord, error) {
	if id == "" {
		return nil, models.NewHarvestError(models.ErrHarvestNotFound, "ID harvest record tidak boleh kosong", "id")
	}

	record, err := s.repo.GetHarvestRecordByID(ctx, id)
	if err != nil {
		if err == gorm.ErrRecordNotFound {
			return nil, models.NewHarvestError(models.ErrHarvestNotFound, "Record panen tidak ditemukan", "id")
		}
		return nil, fmt.Errorf("failed to fetch harvest record: %w", err)
	}

	return record, nil
}

// GetHarvestRecordsByStatus retrieves harvest records filtered by status
func (s *PanenService) GetHarvestRecordsByStatus(ctx context.Context, status mandor.HarvestStatus) ([]*models.HarvestRecord, error) {
	var modelStatus models.HarvestStatus
	switch status {
	case mandor.HarvestStatusPending:
		modelStatus = models.HarvestPending
	case mandor.HarvestStatusApproved:
		modelStatus = models.HarvestApproved
	case mandor.HarvestStatusRejected:
		modelStatus = models.HarvestRejected
	default:
		return nil, models.NewHarvestError("INVALID_STATUS", "Status tidak valid", "status")
	}

	return s.repo.GetHarvestRecordsByStatus(ctx, modelStatus)
}

// UpdateHarvestRecord updates an existing harvest record
func (s *PanenService) UpdateHarvestRecord(ctx context.Context, input mandor.UpdateHarvestRecordInput) (*models.HarvestRecord, error) {
	// Check if record can be modified
	if err := s.repo.CanModifyHarvestRecord(ctx, input.ID); err != nil {
		return nil, err
	}

	// Build updates map
	updates := map[string]interface{}{
		"updated_at": time.Now(),
	}

	if input.BeratTbs != nil {
		updates["berat_tbs"] = *input.BeratTbs
	}
	if input.JumlahJanjang != nil {
		updates["jumlah_janjang"] = *input.JumlahJanjang
	}
	if input.Karyawan != nil {
		updates["karyawan"] = *input.Karyawan
	}

	// Update record
	updatedRecord, err := s.repo.UpdateHarvestRecord(ctx, input.ID, updates)
	if err != nil {
		return nil, fmt.Errorf("failed to update harvest record: %w", err)
	}

	return updatedRecord, nil
}

// ApproveHarvestRecord approves a harvest record
func (s *PanenService) ApproveHarvestRecord(ctx context.Context, input asisten.ApproveHarvestInput) (*models.HarvestRecord, error) {
	// Check if record exists and is pending
	existingRecord, err := s.repo.GetHarvestRecordByID(ctx, input.ID)
	if err != nil {
		if err == gorm.ErrRecordNotFound {
			return nil, models.NewHarvestError(models.ErrHarvestNotFound, "Record panen tidak ditemukan", "id")
		}
		return nil, fmt.Errorf("failed to fetch harvest record: %w", err)
	}

	if existingRecord.Status == models.HarvestApproved {
		return nil, models.NewHarvestError(models.ErrHarvestAlreadyApproved, "Record sudah disetujui", "status")
	}

	if existingRecord.Status == models.HarvestRejected {
		// Allow re-approval of rejected records
	}

	// Check if user has permission to approve harvest records
	var approver auth.User
	err = s.db.WithContext(ctx).Where("id = ? AND role = ? AND is_active = true",
		input.ApprovedBy, auth.UserRoleAsisten).First(&approver).Error
	if err != nil {
		return nil, models.NewHarvestError(models.ErrInvalidApprover, "Approver harus memiliki role Asisten dan aktif", "approved_by")
	}

	// Approve the record
	approvedRecord, err := s.repo.ApproveHarvestRecord(ctx, input.ID, input.ApprovedBy)
	if err != nil {
		return nil, fmt.Errorf("failed to approve harvest record: %w", err)
	}

	return approvedRecord, nil
}

// RejectHarvestRecord rejects a harvest record with reason
func (s *PanenService) RejectHarvestRecord(ctx context.Context, input asisten.RejectHarvestInput) (*models.HarvestRecord, error) {
	// Check if record exists and is not already rejected
	existingRecord, err := s.repo.GetHarvestRecordByID(ctx, input.ID)
	if err != nil {
		if err == gorm.ErrRecordNotFound {
			return nil, models.NewHarvestError(models.ErrHarvestNotFound, "Record panen tidak ditemukan", "id")
		}
		return nil, fmt.Errorf("failed to fetch harvest record: %w", err)
	}

	if existingRecord.Status == models.HarvestRejected {
		return nil, models.NewHarvestError(models.ErrHarvestAlreadyRejected, "Record sudah ditolak", "status")
	}

	// Reject the record
	rejectedRecord, err := s.repo.RejectHarvestRecord(ctx, input.ID, input.RejectedReason)
	if err != nil {
		return nil, fmt.Errorf("failed to reject harvest record: %w", err)
	}

	return rejectedRecord, nil
}

// DeleteHarvestRecord deletes a harvest record (soft delete)
func (s *PanenService) DeleteHarvestRecord(ctx context.Context, id string) (bool, error) {
	// Check if record can be modified (only pending records can be deleted)
	if err := s.repo.CanModifyHarvestRecord(ctx, id); err != nil {
		return false, err
	}

	// Delete the record
	if err := s.repo.DeleteHarvestRecord(ctx, id); err != nil {
		return false, fmt.Errorf("failed to delete harvest record: %w", err)
	}

	return true, nil
}

// GetHarvestRecordsByMandor retrieves harvest records by mandor ID
func (s *PanenService) GetHarvestRecordsByMandor(ctx context.Context, mandorID string) ([]*models.HarvestRecord, error) {
	return s.repo.GetHarvestRecordsByMandor(ctx, mandorID)
}

// GetHarvestRecordsByBlock retrieves harvest records by block ID
func (s *PanenService) GetHarvestRecordsByBlock(ctx context.Context, blockID string) ([]*models.HarvestRecord, error) {
	return s.repo.GetHarvestRecordsByBlock(ctx, blockID)
}

// GetHarvestStatistics calculates harvest statistics
func (s *PanenService) GetHarvestStatistics(ctx context.Context, filters *models.HarvestFilters) (*models.HarvestStatistics, error) {
	return s.repo.GetHarvestStatistics(ctx, filters)
}

// GetHarvestRecordsByMandorSince retrieves harvest records by mandor ID updated since a given time
// This is used for mobile sync to pull approval status updates from the server
func (s *PanenService) GetHarvestRecordsByMandorSince(ctx context.Context, mandorID string, since time.Time) ([]*mandor.HarvestRecord, error) {
	return s.repo.GetHarvestRecordsByMandorSince(ctx, mandorID, since)
}

// SaveHarvestRecord saves an existing harvest record (for conflict resolution updates)
func (s *PanenService) SaveHarvestRecord(ctx context.Context, record *models.HarvestRecord) error {
	return s.repo.SaveHarvestRecord(ctx, record)
}

// GetMandorDashboardStats returns aggregated statistics for a mandor's dashboard
func (s *PanenService) GetMandorDashboardStats(ctx context.Context, mandorID string) (*mandor.MandorDashboardStats, error) {
	today := time.Now().Truncate(24 * time.Hour)
	tomorrow := today.Add(24 * time.Hour)
	weekAgo := today.Add(-7 * 24 * time.Hour)

	// Query today's stats
	var todayStats struct {
		HarvestCount  int32   `gorm:"column:harvest_count"`
		TbsCount      int32   `gorm:"column:tbs_count"`
		TotalWeight   float64 `gorm:"column:total_weight"`
		PendingCount  int32   `gorm:"column:pending_count"`
		ApprovedCount int32   `gorm:"column:approved_count"`
		RejectedCount int32   `gorm:"column:rejected_count"`
		BlocksWorked  int32   `gorm:"column:blocks_worked"`
	}

	err := s.db.WithContext(ctx).Raw(`
		SELECT 
			COUNT(*) as harvest_count,
			COALESCE(SUM(jumlah_janjang), 0) as tbs_count,
			COALESCE(SUM(berat_tbs), 0) as total_weight,
			COALESCE(SUM(CASE WHEN status = 'PENDING' THEN 1 ELSE 0 END), 0) as pending_count,
			COALESCE(SUM(CASE WHEN status = 'APPROVED' AND approved_at >= ? THEN 1 ELSE 0 END), 0) as approved_count,
			COALESCE(SUM(CASE WHEN status = 'REJECTED' AND updated_at >= ? THEN 1 ELSE 0 END), 0) as rejected_count,
			COUNT(DISTINCT block_id) as blocks_worked
		FROM harvest_records
		WHERE mandor_id = ? AND tanggal >= ? AND tanggal < ? AND deleted_at IS NULL
	`, today, today, mandorID, today, tomorrow).Scan(&todayStats).Error
	if err != nil {
		return nil, fmt.Errorf("failed to get today's stats: %w", err)
	}

	// Query weekly stats
	var weeklyStats struct {
		TbsCount    int32   `gorm:"column:tbs_count"`
		TotalWeight float64 `gorm:"column:total_weight"`
	}

	err = s.db.WithContext(ctx).Raw(`
		SELECT 
			COALESCE(SUM(jumlah_janjang), 0) as tbs_count,
			COALESCE(SUM(berat_tbs), 0) as total_weight
		FROM harvest_records
		WHERE mandor_id = ? AND tanggal >= ? AND deleted_at IS NULL
	`, mandorID, weekAgo).Scan(&weeklyStats).Error
	if err != nil {
		return nil, fmt.Errorf("failed to get weekly stats: %w", err)
	}

	// Count active workers (unique employees from karyawan field today)
	// Note: karyawan is comma-separated names, so we estimate unique workers
	var activeWorkers int32 = 0
	var karyawanList []string
	s.db.WithContext(ctx).Raw(`
		SELECT DISTINCT karyawan FROM harvest_records
		WHERE mandor_id = ? AND tanggal >= ? AND tanggal < ? AND deleted_at IS NULL
	`, mandorID, today, tomorrow).Scan(&karyawanList)
	// Rough estimate: count unique comma-separated entries
	for _, k := range karyawanList {
		if k != "" {
			activeWorkers++
		}
	}

	return &mandor.MandorDashboardStats{
		TodayHarvestCount: todayStats.HarvestCount,
		TodayTbsCount:     todayStats.TbsCount,
		TodayWeight:       todayStats.TotalWeight,
		PendingCount:      todayStats.PendingCount,
		ApprovedToday:     todayStats.ApprovedCount,
		RejectedToday:     todayStats.RejectedCount,
		ActiveWorkers:     activeWorkers,
		BlocksWorkedToday: todayStats.BlocksWorked,
		WeeklyTbs:         weeklyStats.TbsCount,
		WeeklyWeight:      weeklyStats.TotalWeight,
	}, nil
}

// GetMandorActivities returns recent activities for a mandor
func (s *PanenService) GetMandorActivities(ctx context.Context, mandorID string, limit int) ([]*mandor.MandorActivity, error) {
	if limit <= 0 {
		limit = 20
	}
	if limit > 100 {
		limit = 100
	}

	var records []models.HarvestRecord
	err := s.db.WithContext(ctx).
		Where("mandor_id = ?", mandorID).
		Order("updated_at DESC").
		Limit(limit).
		Find(&records).Error
	if err != nil {
		return nil, fmt.Errorf("failed to get recent harvests: %w", err)
	}

	activities := make([]*mandor.MandorActivity, 0, len(records))
	for i, rec := range records {
		activityType := mandor.MandorActivityTypeHarvestCreated
		title := "Input Panen"
		description := fmt.Sprintf("Input %d janjang, %.1f kg", rec.JumlahJanjang, rec.BeratTbs)

		switch rec.Status {
		case models.HarvestApproved:
			activityType = mandor.MandorActivityTypeHarvestApproved
			title = "Panen Disetujui"
			description = fmt.Sprintf("Panen %d janjang disetujui", rec.JumlahJanjang)
		case models.HarvestRejected:
			activityType = mandor.MandorActivityTypeHarvestRejected
			title = "Panen Ditolak"
			if rec.RejectedReason != nil {
				description = *rec.RejectedReason
			} else {
				description = "Panen ditolak"
			}
		}

		// Get block name
		blockName := ""
		if rec.Block != nil {
			blockName = rec.Block.Name
		}

		activities = append(activities, &mandor.MandorActivity{
			ID:          fmt.Sprintf("activity-%d", i+1),
			Type:        activityType,
			Title:       title,
			Description: description,
			HarvestID:   &rec.ID,
			BlockName:   &blockName,
			Timestamp:   rec.UpdatedAt,
			Status:      string(rec.Status),
		})
	}

	return activities, nil
}

// GetMandorHistory returns paginated harvest history for a mandor
func (s *PanenService) GetMandorHistory(ctx context.Context, mandorID string, filter *mandor.MandorHistoryFilter) (*mandor.MandorHistoryResponse, error) {
	page := 1
	pageSize := 20

	if filter != nil {
		if filter.Page != nil && *filter.Page > 0 {
			page = int(*filter.Page)
		}
		if filter.PageSize != nil && *filter.PageSize > 0 && *filter.PageSize <= 100 {
			pageSize = int(*filter.PageSize)
		}
	}

	offset := (page - 1) * pageSize

	// Build query
	query := s.db.WithContext(ctx).Model(&models.HarvestRecord{}).Where("mandor_id = ?", mandorID)

	if filter != nil {
		if filter.Status != nil {
			query = query.Where("status = ?", string(*filter.Status))
		}
		if filter.DateFrom != nil {
			query = query.Where("tanggal >= ?", *filter.DateFrom)
		}
		if filter.DateTo != nil {
			query = query.Where("tanggal <= ?", *filter.DateTo)
		}
		if filter.BlockID != nil {
			query = query.Where("block_id = ?", *filter.BlockID)
		}
	}

	// Get total count
	var totalCount int64
	if err := query.Count(&totalCount).Error; err != nil {
		return nil, fmt.Errorf("failed to count history: %w", err)
	}

	// Get summary stats
	var summary struct {
		TotalHarvests int32   `gorm:"column:total_harvests"`
		TotalTbs      int32   `gorm:"column:total_tbs"`
		TotalWeight   float64 `gorm:"column:total_weight"`
		Approved      int32   `gorm:"column:approved"`
		Pending       int32   `gorm:"column:pending"`
		Rejected      int32   `gorm:"column:rejected"`
	}

	s.db.WithContext(ctx).Raw(`
		SELECT 
			COUNT(*) as total_harvests,
			COALESCE(SUM(jumlah_janjang), 0) as total_tbs,
			COALESCE(SUM(berat_tbs), 0) as total_weight,
			COALESCE(SUM(CASE WHEN status = 'APPROVED' THEN 1 ELSE 0 END), 0) as approved,
			COALESCE(SUM(CASE WHEN status = 'PENDING' THEN 1 ELSE 0 END), 0) as pending,
			COALESCE(SUM(CASE WHEN status = 'REJECTED' THEN 1 ELSE 0 END), 0) as rejected
		FROM harvest_records
		WHERE mandor_id = ? AND deleted_at IS NULL
	`, mandorID).Scan(&summary)

	// Get paginated records
	var records []models.HarvestRecord
	orderBy := "tanggal DESC"
	if filter != nil && filter.SortBy != nil {
		switch *filter.SortBy {
		case mandor.MandorHistorySortFieldHarvestDate:
			orderBy = "tanggal"
		case mandor.MandorHistorySortFieldCreatedAt:
			orderBy = "created_at"
		case mandor.MandorHistorySortFieldWeight:
			orderBy = "berat_tbs"
		case mandor.MandorHistorySortFieldTbsCount:
			orderBy = "jumlah_janjang"
		case mandor.MandorHistorySortFieldStatus:
			orderBy = "status"
		}
		if filter.SortDirection != nil && *filter.SortDirection == common.SortDirectionAsc {
			orderBy += " ASC"
		} else {
			orderBy += " DESC"
		}
	}

	err := query.
		Preload("Block").
		Preload("Block.Division").
		Preload("Block.Division.Estate").
		Preload("Mandor").
		Order(orderBy).
		Offset(offset).
		Limit(pageSize).
		Find(&records).Error
	if err != nil {
		return nil, fmt.Errorf("failed to get history: %w", err)
	}

	// Convert to GraphQL types
	items := make([]*mandor.MandorHarvestRecord, 0, len(records))
	for _, rec := range records {
		item := convertHarvestToMandorRecord(&rec)
		items = append(items, item)
	}

	hasMore := int64(offset+len(records)) < totalCount

	return &mandor.MandorHistoryResponse{
		Items:      items,
		TotalCount: int32(totalCount),
		HasMore:    hasMore,
		Summary: &mandor.MandorHistorySummary{
			TotalHarvests: summary.TotalHarvests,
			TotalTbs:      summary.TotalTbs,
			TotalWeight:   summary.TotalWeight,
			Approved:      summary.Approved,
			Pending:       summary.Pending,
			Rejected:      summary.Rejected,
		},
	}, nil
}

// convertHarvestToMandorRecord converts internal HarvestRecord to GraphQL MandorHarvestRecord
func convertHarvestToMandorRecord(rec *models.HarvestRecord) *mandor.MandorHarvestRecord {
	mandorName := ""
	if rec.Mandor != nil {
		mandorName = rec.Mandor.Name
	}

	blockName := ""
	divisionID := ""
	divisionName := ""
	estateID := ""
	estateName := ""

	if rec.Block != nil {
		blockName = rec.Block.Name
		if rec.Block.Division != nil {
			divisionID = rec.Block.Division.ID
			divisionName = rec.Block.Division.Name
			if rec.Block.Division.Estate != nil {
				estateID = rec.Block.Division.Estate.ID
				estateName = rec.Block.Division.Estate.Name
			}
		}
	}

	return &mandor.MandorHarvestRecord{
		ID:             rec.ID,
		LocalID:        rec.LocalID,
		Tanggal:        rec.Tanggal,
		MandorID:       rec.MandorID,
		MandorName:     mandorName,
		BlockID:        rec.BlockID,
		BlockName:      blockName,
		DivisionID:     divisionID,
		DivisionName:   divisionName,
		EstateID:       estateID,
		EstateName:     estateName,
		Karyawan:       rec.Karyawan,
		JumlahJanjang:  rec.JumlahJanjang,
		BeratTbs:       rec.BeratTbs,
		Status:         rec.Status,
		ApprovedBy:     rec.ApprovedBy,
		ApprovedAt:     rec.ApprovedAt,
		RejectedReason: rec.RejectedReason,
		CreatedAt:      rec.CreatedAt,
		UpdatedAt:      rec.UpdatedAt,
		SyncStatus:     common.SyncStatusSynced,
		ServerVersion:  1,
	}
}
