package services

import (
	"crypto/sha256"
	"encoding/json"
	"fmt"
	"strings"
	"time"

	"agrinovagraphql/server/internal/models"
	"agrinovagraphql/server/pkg/database"

	"gorm.io/gorm"
)

// SyncService handles mobile synchronization operations
type SyncService struct {
	config SyncConfig
}

// SyncConfig holds configuration for sync operations
type SyncConfig struct {
	DefaultBatchSize   int
	MaxBatchSize       int
	ConflictRetention  time.Duration // How long to keep conflict records
	AutoResolveSimple  bool          // Auto-resolve simple conflicts
	CompressionEnabled bool          // Enable data compression
}

// NewSyncService creates a new sync service
func NewSyncService(config SyncConfig) *SyncService {
	if config.DefaultBatchSize == 0 {
		config.DefaultBatchSize = 50
	}
	if config.MaxBatchSize == 0 {
		config.MaxBatchSize = 200
	}
	if config.ConflictRetention == 0 {
		config.ConflictRetention = 30 * 24 * time.Hour // 30 days
	}

	return &SyncService{
		config: config,
	}
}

// === CONFLICT DETECTION & RESOLUTION ===

// ConflictDetectionResult represents conflict analysis result
type ConflictDetectionResult struct {
	HasConflict       bool                    `json:"has_conflict"`
	ConflictType      models.ConflictType     `json:"conflict_type"`
	ConflictFields    []string                `json:"conflict_fields"`
	LocalData         json.RawMessage         `json:"local_data"`
	RemoteData        json.RawMessage         `json:"remote_data"`
	Severity          models.ConflictPriority `json:"severity"`
	AutoResolvable    bool                    `json:"auto_resolvable"`
	RecommendedAction string                  `json:"recommended_action"`
}

// DetectGuestLogConflict detects conflicts between local and server guest log data
func (s *SyncService) DetectGuestLogConflict(serverRecord, localRecord *models.GuestLog) (*ConflictDetectionResult, error) {
	if serverRecord == nil || localRecord == nil {
		return nil, fmt.Errorf("both server and local records required for conflict detection")
	}

	// Convert records to JSON for comparison
	serverJSON, err := json.Marshal(serverRecord)
	if err != nil {
		return nil, fmt.Errorf("failed to marshal server record: %w", err)
	}

	localJSON, err := json.Marshal(localRecord)
	if err != nil {
		return nil, fmt.Errorf("failed to marshal local record: %w", err)
	}

	// Basic hash comparison
	serverHash := sha256.Sum256(serverJSON)
	localHash := sha256.Sum256(localJSON)

	if serverHash == localHash {
		return &ConflictDetectionResult{HasConflict: false}, nil
	}

	// Detailed field comparison
	conflictFields := []string{}
	conflictType := models.ConflictDataMismatch
	severity := models.PriorityMedium
	autoResolvable := true

	// Check critical timestamp conflicts
	if serverRecord.UpdatedAt.After(localRecord.UpdatedAt.Add(5 * time.Minute)) {
		conflictType = models.ConflictTimestamp
		severity = models.PriorityHigh
		autoResolvable = false
		conflictFields = append(conflictFields, "updated_at")
	}

	// Check for data field conflicts
	if serverRecord.GuestName != localRecord.GuestName {
		conflictFields = append(conflictFields, "guest_name")
		severity = models.PriorityHigh
		autoResolvable = false
	}

	if serverRecord.VehiclePlate != localRecord.VehiclePlate {
		conflictFields = append(conflictFields, "vehicle_plate")
		severity = models.PriorityHigh
		autoResolvable = false
	}

	// Status conflicts
	if serverRecord.Status != localRecord.Status {
		conflictFields = append(conflictFields, "status")
		// Status conflicts might be auto-resolvable based on timestamps
		if localRecord.UpdatedAt.After(serverRecord.UpdatedAt) {
			autoResolvable = true
		}
	}

	// Entry/Exit time conflicts
	if !timesEqual(serverRecord.EntryTime, localRecord.EntryTime) {
		conflictFields = append(conflictFields, "entry_time")
	}

	if !timesEqual(serverRecord.ExitTime, localRecord.ExitTime) {
		conflictFields = append(conflictFields, "exit_time")
	}

	// Determine recommended action
	recommendedAction := "merge_latest"
	if severity == models.PriorityHigh {
		recommendedAction = "manual_review"
	} else if autoResolvable && localRecord.UpdatedAt.After(serverRecord.UpdatedAt) {
		recommendedAction = "use_local"
	} else if autoResolvable {
		recommendedAction = "use_server"
	}

	return &ConflictDetectionResult{
		HasConflict:       true,
		ConflictType:      conflictType,
		ConflictFields:    conflictFields,
		LocalData:         localJSON,
		RemoteData:        serverJSON,
		Severity:          severity,
		AutoResolvable:    autoResolvable,
		RecommendedAction: recommendedAction,
	}, nil
}

// ResolveGuestLogConflict resolves guest log conflicts based on strategy
func (s *SyncService) ResolveGuestLogConflict(tx *gorm.DB, conflict *ConflictDetectionResult) (bool, error) {
	if !conflict.HasConflict {
		return true, nil
	}

	// Parse records from JSON
	var serverRecord, localRecord models.GuestLog
	if err := json.Unmarshal(conflict.RemoteData, &serverRecord); err != nil {
		return false, fmt.Errorf("failed to parse server record: %w", err)
	}

	if err := json.Unmarshal(conflict.LocalData, &localRecord); err != nil {
		return false, fmt.Errorf("failed to parse local record: %w", err)
	}

	// Auto-resolve if possible
	if conflict.AutoResolvable && s.config.AutoResolveSimple {
		switch conflict.RecommendedAction {
		case "use_local":
			return s.applyLocalChanges(tx, &serverRecord, &localRecord)
		case "use_server":
			// Server record is already current, no action needed
			return true, nil
		case "merge_latest":
			return s.mergeRecords(tx, &serverRecord, &localRecord)
		}
	}

	// Create conflict record for manual resolution
	conflictRecord := models.SyncConflict{
		RecordID:           serverRecord.ID,
		RecordType:         "guest_logs",
		ConflictType:       conflict.ConflictType,
		LocalData:          conflict.LocalData,
		RemoteData:         conflict.RemoteData,
		ConflictFields:     conflict.ConflictFields,
		Status:             models.ConflictPending,
		ResolutionStrategy: models.ResolutionManual,
		CompanyID:          serverRecord.CompanyID,
		DeviceID:           localRecord.DeviceID,
		Priority:           conflict.Severity,
	}

	if err := tx.Create(&conflictRecord).Error; err != nil {
		return false, fmt.Errorf("failed to create conflict record: %w", err)
	}

	return false, nil // Not resolved, requires manual intervention
}

// === BATCH PROCESSING ===

// BatchSyncResult represents result of batch sync operation
type BatchSyncResult struct {
	TransactionID     string   `json:"transaction_id"`
	RecordsSynced     int      `json:"records_synced"`
	ConflictsDetected int      `json:"conflicts_detected"`
	Errors            []string `json:"errors"`
}

// ProcessPendingSync processes pending sync items for a device
func (s *SyncService) ProcessPendingSync(userID, deviceID string, batchSize int) (*BatchSyncResult, error) {
	if batchSize <= 0 || batchSize > s.config.MaxBatchSize {
		batchSize = s.config.DefaultBatchSize
	}

	tx := database.GetDB().Begin()
	defer func() {
		if r := recover(); r != nil {
			tx.Rollback()
		}
	}()

	// Get pending sync items
	var syncItems []models.SyncQueue
	err := tx.Where("user_id = ? AND device_id = ? AND status = ?",
		userID, deviceID, models.SyncQueuePending).
		Order("priority DESC, created_at ASC").
		Limit(batchSize).Find(&syncItems).Error

	if err != nil {
		tx.Rollback()
		return nil, fmt.Errorf("failed to fetch pending sync items: %w", err)
	}

	result := &BatchSyncResult{
		TransactionID: fmt.Sprintf("batch_%d", time.Now().UnixNano()),
		Errors:        []string{},
	}

	// Process each sync item
	for _, item := range syncItems {
		// Mark as processing
		item.Status = models.SyncQueueProcessing
		item.LastAttemptAt = &[]time.Time{time.Now()}[0]
		item.Attempts++

		if err := tx.Save(&item).Error; err != nil {
			result.Errors = append(result.Errors, fmt.Sprintf("Failed to update sync item %s: %v", item.ID, err))
			continue
		}

		// Process based on operation type
		success := false
		switch item.Operation {
		case models.SyncCreate:
			success = s.processSyncCreate(tx, &item, result)
		case models.SyncUpdate:
			success = s.processSyncUpdate(tx, &item, result)
		case models.SyncDelete:
			success = s.processSyncDelete(tx, &item, result)
		case models.SyncBatch:
			success = s.processSyncBatch(tx, &item, result)
		default:
			result.Errors = append(result.Errors, fmt.Sprintf("Unknown operation type: %s", item.Operation))
		}

		// Update item status
		if success {
			item.Status = models.SyncQueueCompleted
			item.ResultStatus = &[]models.SyncResultStatus{models.ResultSuccess}[0]
			now := time.Now()
			item.CompletedAt = &now
			result.RecordsSynced++
		} else {
			if item.Attempts >= item.MaxAttempts {
				item.Status = models.SyncQueueFailed
				item.ResultStatus = &[]models.SyncResultStatus{models.ResultFailed}[0]
			} else {
				item.Status = models.SyncQueuePending
				// Schedule next attempt with exponential backoff
				nextAttempt := time.Now().Add(time.Duration(item.RetryDelayBase*item.Attempts) * time.Millisecond)
				item.NextAttemptAt = &nextAttempt
			}
		}

		tx.Save(&item)
	}

	if err := tx.Commit().Error; err != nil {
		return nil, fmt.Errorf("failed to commit batch sync: %w", err)
	}

	return result, nil
}

// === PRIVATE HELPER METHODS ===

func (s *SyncService) processSyncCreate(tx *gorm.DB, item *models.SyncQueue, result *BatchSyncResult) bool {
	// Implementation for create operations
	// This would handle creating new records from sync queue
	return true
}

func (s *SyncService) processSyncUpdate(tx *gorm.DB, item *models.SyncQueue, result *BatchSyncResult) bool {
	// Implementation for update operations
	// This would handle updating existing records from sync queue
	return true
}

func (s *SyncService) processSyncDelete(tx *gorm.DB, item *models.SyncQueue, result *BatchSyncResult) bool {
	// Implementation for delete operations
	// This would handle soft-deleting records from sync queue
	return true
}

func (s *SyncService) processSyncBatch(tx *gorm.DB, item *models.SyncQueue, result *BatchSyncResult) bool {
	// Implementation for batch operations
	// This would handle multiple operations in a single transaction
	return true
}

func (s *SyncService) applyLocalChanges(tx *gorm.DB, serverRecord, localRecord *models.GuestLog) (bool, error) {
	// Update server record with local changes
	localRecord.ID = serverRecord.ID
	localRecord.UpdatedAt = time.Now()
	localRecord.SyncStatus = models.SyncCompleted
	now := time.Now()
	localRecord.SyncedAt = &now

	if err := tx.Save(localRecord).Error; err != nil {
		return false, fmt.Errorf("failed to apply local changes: %w", err)
	}

	return true, nil
}

func (s *SyncService) mergeRecords(tx *gorm.DB, serverRecord, localRecord *models.GuestLog) (bool, error) {
	// Merge strategy: use latest timestamp for each field
	merged := *serverRecord

	// Use local data for fields that are newer
	if localRecord.UpdatedAt.After(serverRecord.UpdatedAt) {
		// Merge non-critical fields from local record
		if localRecord.Notes != nil && (serverRecord.Notes == nil || *localRecord.Notes != "") {
			merged.Notes = localRecord.Notes
		}

		if localRecord.EstimatedDuration != nil {
			merged.EstimatedDuration = localRecord.EstimatedDuration
		}

		// Use latest exit time if present
		if localRecord.ExitTime != nil && (serverRecord.ExitTime == nil || localRecord.ExitTime.After(*serverRecord.ExitTime)) {
			merged.ExitTime = localRecord.ExitTime
			merged.Status = localRecord.Status
		}
	}

	merged.UpdatedAt = time.Now()
	merged.SyncStatus = models.SyncCompleted
	now := time.Now()
	merged.SyncedAt = &now

	if err := tx.Save(&merged).Error; err != nil {
		return false, fmt.Errorf("failed to merge records: %w", err)
	}

	return true, nil
}

// === SYNC OPTIMIZATION ===

// OptimizeSyncQueue removes old completed items and optimizes pending items
func (s *SyncService) OptimizeSyncQueue() error {
	db := database.GetDB()

	// Remove old completed sync queue items
	cutoff := time.Now().Add(-7 * 24 * time.Hour) // Keep 7 days of history

	result := db.Where("status = ? AND completed_at < ?", models.SyncQueueCompleted, cutoff).
		Delete(&models.SyncQueue{})

	if result.Error != nil {
		return fmt.Errorf("failed to cleanup old sync queue items: %w", result.Error)
	}

	// Remove old conflict records
	conflictCutoff := time.Now().Add(-s.config.ConflictRetention)
	result = db.Where("status = ? AND resolved_at < ?", models.ConflictResolved, conflictCutoff).
		Delete(&models.SyncConflict{})

	if result.Error != nil {
		return fmt.Errorf("failed to cleanup old conflicts: %w", result.Error)
	}

	return nil
}

// GetSyncPerformanceMetrics returns sync performance metrics
func (s *SyncService) GetSyncPerformanceMetrics(deviceID string, since time.Time) (*SyncPerformanceMetrics, error) {
	db := database.GetDB()

	var metrics SyncPerformanceMetrics

	// Get success rate
	var totalSyncs, successfulSyncs int64
	db.Model(&models.SyncTransaction{}).
		Where("device_id = ? AND started_at >= ?", deviceID, since).
		Count(&totalSyncs)

	db.Model(&models.SyncTransaction{}).
		Where("device_id = ? AND started_at >= ? AND status = ?", deviceID, since, models.SyncTransactionCompleted).
		Count(&successfulSyncs)

	if totalSyncs > 0 {
		metrics.SuccessRate = float64(successfulSyncs) / float64(totalSyncs) * 100
	}

	// Get average sync duration
	var avgDuration float64
	db.Model(&models.SyncTransaction{}).
		Where("device_id = ? AND started_at >= ? AND status = ?", deviceID, since, models.SyncTransactionCompleted).
		Select("AVG(EXTRACT(EPOCH FROM (completed_at - started_at)) * 1000)").
		Scan(&avgDuration)

	metrics.AvgSyncDurationMs = int64(avgDuration)

	// Get conflict statistics
	db.Model(&models.SyncConflict{}).
		Where("device_id = ? AND created_at >= ?", deviceID, since).
		Count(&metrics.TotalConflicts)

	db.Model(&models.SyncConflict{}).
		Where("device_id = ? AND created_at >= ? AND status = ?", deviceID, since, models.ConflictResolved).
		Count(&metrics.ResolvedConflicts)

	return &metrics, nil
}

// SyncPerformanceMetrics represents sync performance data
type SyncPerformanceMetrics struct {
	SuccessRate          float64 `json:"success_rate"`
	AvgSyncDurationMs    int64   `json:"avg_sync_duration_ms"`
	TotalConflicts       int64   `json:"total_conflicts"`
	ResolvedConflicts    int64   `json:"resolved_conflicts"`
	RecommendedBatchSize int     `json:"recommended_batch_size"`
}

// === UTILITY FUNCTIONS ===

func timesEqual(t1, t2 *time.Time) bool {
	if t1 == nil && t2 == nil {
		return true
	}
	if t1 == nil || t2 == nil {
		return false
	}
	// Allow 1 second tolerance for time comparison
	return t1.Sub(*t2).Abs() < time.Second
}

// CompressPayload compresses sync payload if enabled
func (s *SyncService) CompressPayload(data []byte) ([]byte, error) {
	if !s.config.CompressionEnabled {
		return data, nil
	}

	// Implementation would use gzip or other compression
	// For now, return as-is
	return data, nil
}

// DecompressPayload decompresses sync payload
func (s *SyncService) DecompressPayload(data []byte) ([]byte, error) {
	if !s.config.CompressionEnabled {
		return data, nil
	}

	// Implementation would decompress data
	// For now, return as-is
	return data, nil
}

// ValidatePayloadIntegrity validates payload hash for integrity
func (s *SyncService) ValidatePayloadIntegrity(data []byte, expectedHash string) bool {
	hash := fmt.Sprintf("%x", sha256.Sum256(data))
	return strings.EqualFold(hash, expectedHash)
}
