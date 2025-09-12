package services

import (
	"context"
	"fmt"
	"time"

	"github.com/google/uuid"
	"gorm.io/gorm"

	"agrinovagraphql/server/internal/panen/models"
	panenRepos "agrinovagraphql/server/internal/panen/repositories"
	"agrinovagraphql/server/internal/graphql/generated"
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
func (s *PanenService) CreateHarvestRecord(ctx context.Context, input generated.CreateHarvestRecordInput) (*models.HarvestRecord, error) {
	// Create harvest record
	record := &models.HarvestRecord{
		ID:            uuid.New().String(),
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
func (s *PanenService) GetHarvestRecordsByStatus(ctx context.Context, status generated.HarvestStatus) ([]*models.HarvestRecord, error) {
	var modelStatus models.HarvestStatus
	switch status {
	case generated.HarvestStatusPending:
		modelStatus = models.HarvestPending
	case generated.HarvestStatusApproved:
		modelStatus = models.HarvestApproved
	case generated.HarvestStatusRejected:
		modelStatus = models.HarvestRejected
	default:
		return nil, models.NewHarvestError("INVALID_STATUS", "Status tidak valid", "status")
	}

	return s.repo.GetHarvestRecordsByStatus(ctx, modelStatus)
}

// UpdateHarvestRecord updates an existing harvest record
func (s *PanenService) UpdateHarvestRecord(ctx context.Context, input generated.UpdateHarvestRecordInput) (*models.HarvestRecord, error) {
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
func (s *PanenService) ApproveHarvestRecord(ctx context.Context, input generated.ApproveHarvestInput) (*models.HarvestRecord, error) {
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
	var approver generated.User
	err = s.db.WithContext(ctx).Where("id = ? AND role = ? AND is_active = true",
		input.ApprovedBy, generated.UserRoleAsisten).First(&approver).Error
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
func (s *PanenService) RejectHarvestRecord(ctx context.Context, input generated.RejectHarvestInput) (*models.HarvestRecord, error) {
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