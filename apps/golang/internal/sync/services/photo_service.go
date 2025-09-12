package services

import (
	"bytes"
	"crypto/sha256"
	"encoding/base64"
	"fmt"
	"image"
	"image/jpeg"
	"os"
	"path/filepath"
	"time"

	"agrinovagraphql/server/internal/models"
	"agrinovagraphql/server/pkg/database"

	"gorm.io/gorm"
)

// PhotoService handles photo upload, compression, and management
type PhotoService struct {
	config PhotoServiceConfig
}

// PhotoServiceConfig holds configuration for photo operations
type PhotoServiceConfig struct {
	StoragePath        string   // Base path for photo storage
	MaxFileSize        int64    // Maximum file size in bytes (default: 10MB)
	AllowedTypes       []string // Allowed MIME types
	CompressionEnabled bool     // Enable compression
	CompressionQuality int      // JPEG compression quality (1-100)
	MaxWidth           int      // Maximum width for compression
	MaxHeight          int      // Maximum height for compression
	ThumbnailEnabled   bool     // Generate thumbnails
	ThumbnailSize      int      // Thumbnail size (square)
	BatchUploadEnabled bool     // Enable batch uploads
	MaxBatchSize       int      // Maximum files per batch
}

// DefaultPhotoServiceConfig returns default configuration
func DefaultPhotoServiceConfig() PhotoServiceConfig {
	return PhotoServiceConfig{
		StoragePath:        "./storage/photos",
		MaxFileSize:        10 * 1024 * 1024, // 10MB
		AllowedTypes:       []string{"image/jpeg", "image/jpg", "image/png"},
		CompressionEnabled: true,
		CompressionQuality: 85,
		MaxWidth:           1920,
		MaxHeight:          1080,
		ThumbnailEnabled:   true,
		ThumbnailSize:      150,
		BatchUploadEnabled: true,
		MaxBatchSize:       20,
	}
}

// NewPhotoService creates a new photo service
func NewPhotoService(config PhotoServiceConfig) *PhotoService {
	// Ensure storage directory exists
	os.MkdirAll(config.StoragePath, 0755)
	os.MkdirAll(filepath.Join(config.StoragePath, "thumbnails"), 0755)

	return &PhotoService{
		config: config,
	}
}

// PhotoUploadRequest represents a photo upload request
type PhotoUploadRequest struct {
	PhotoID       string               `json:"photo_id" binding:"required"`
	RecordType    models.RecordType    `json:"record_type" binding:"required"`
	RecordID      string               `json:"record_id" binding:"required"`
	PhotoType     models.PhotoType     `json:"photo_type" binding:"required"`
	PhotoData     string               `json:"photo_data" binding:"required"` // Base64 encoded
	FileName      string               `json:"file_name" binding:"required"`
	FileSize      int64                `json:"file_size" binding:"required"`
	MimeType      string               `json:"mime_type" binding:"required"`
	Quality       *models.PhotoQuality `json:"quality,omitempty"`
	Description   *string              `json:"description,omitempty"`
	Latitude      *float64             `json:"latitude,omitempty"`
	Longitude     *float64             `json:"longitude,omitempty"`
	TakenAt       time.Time            `json:"taken_at"`
	DeviceID      string               `json:"device_id" binding:"required"`
	CompressPhoto bool                 `json:"compress_photo"`
}

// PhotoUploadResponse represents photo upload response
type PhotoUploadResponse struct {
	Success          bool     `json:"success"`
	Message          string   `json:"message"`
	PhotoID          string   `json:"photo_id"`
	FilePath         string   `json:"file_path"`
	CloudPath        *string  `json:"cloud_path,omitempty"`
	ThumbnailPath    *string  `json:"thumbnail_path,omitempty"`
	FileSize         int64    `json:"file_size"`
	CompressedSize   *int64   `json:"compressed_size,omitempty"`
	CompressionRatio *float64 `json:"compression_ratio,omitempty"`
	FileHash         string   `json:"file_hash"`
	ProcessingTime   int64    `json:"processing_time_ms"`
}

// BatchPhotoUploadRequest represents batch photo upload
type BatchPhotoUploadRequest struct {
	BatchID       string               `json:"batch_id" binding:"required"`
	DeviceID      string               `json:"device_id" binding:"required"`
	Photos        []PhotoUploadRequest `json:"photos" binding:"required"`
	CompressBatch bool                 `json:"compress_batch"`
	Priority      models.SyncPriority  `json:"priority,omitempty"`
}

// BatchPhotoUploadResponse represents batch upload response
type BatchPhotoUploadResponse struct {
	Success         bool                  `json:"success"`
	Message         string                `json:"message"`
	BatchID         string                `json:"batch_id"`
	PhotosProcessed int                   `json:"photos_processed"`
	PhotosSucceeded int                   `json:"photos_succeeded"`
	PhotosFailed    int                   `json:"photos_failed"`
	TotalSize       int64                 `json:"total_size"`
	CompressedSize  int64                 `json:"compressed_size"`
	ProcessingTime  int64                 `json:"processing_time_ms"`
	Results         []PhotoUploadResponse `json:"results"`
	Errors          []string              `json:"errors,omitempty"`
}

// UploadPhoto handles single photo upload with compression
func (ps *PhotoService) UploadPhoto(userID string, req PhotoUploadRequest) (*PhotoUploadResponse, error) {
	startTime := time.Now()

	// Validate request
	if err := ps.validatePhotoRequest(req); err != nil {
		return nil, fmt.Errorf("validation failed: %w", err)
	}

	// Decode base64 photo data
	photoData, err := base64.StdEncoding.DecodeString(req.PhotoData)
	if err != nil {
		return nil, fmt.Errorf("failed to decode photo data: %w", err)
	}

	originalSize := int64(len(photoData))

	// Generate file hash for integrity
	hash := sha256.Sum256(photoData)
	fileHash := fmt.Sprintf("%x", hash)

	// Check if photo already exists (deduplication)
	var existingPhoto models.GateCheckPhoto
	if err := database.GetDB().Where("file_hash = ?", fileHash).First(&existingPhoto).Error; err == nil {
		// Photo already exists, return existing info
		return &PhotoUploadResponse{
			Success:        true,
			Message:        "Photo already exists (deduplicated)",
			PhotoID:        existingPhoto.PhotoID,
			FilePath:       existingPhoto.FilePath,
			CloudPath:      existingPhoto.CloudPath,
			ThumbnailPath:  existingPhoto.ThumbnailPath,
			FileSize:       existingPhoto.FileSize,
			FileHash:       existingPhoto.FileHash,
			ProcessingTime: time.Since(startTime).Milliseconds(),
		}, nil
	}

	// Process photo (compression if enabled)
	processedData := photoData
	var compressedSize *int64
	var compressionRatio *float64

	if req.CompressPhoto && ps.config.CompressionEnabled {
		compressed, err := ps.compressPhoto(photoData, req.MimeType)
		if err != nil {
			// Log error but continue with original
			fmt.Printf("Photo compression failed: %v\n", err)
		} else {
			processedData = compressed
			compSize := int64(len(compressed))
			compressedSize = &compSize
			ratio := float64(compSize) / float64(originalSize)
			compressionRatio = &ratio
		}
	}

	// Generate unique file path
	ext := ps.getFileExtension(req.MimeType)
	relativePath := ps.generateFilePath(userID, req.PhotoID, ext)
	fullPath := filepath.Join(ps.config.StoragePath, relativePath)

	// Ensure directory exists
	if err := os.MkdirAll(filepath.Dir(fullPath), 0755); err != nil {
		return nil, fmt.Errorf("failed to create directory: %w", err)
	}

	// Write file
	if err := os.WriteFile(fullPath, processedData, 0644); err != nil {
		return nil, fmt.Errorf("failed to write photo file: %w", err)
	}

	// Generate thumbnail if enabled
	var thumbnailPath *string
	if ps.config.ThumbnailEnabled {
		thumbPath, err := ps.generateThumbnail(processedData, req.MimeType, userID, req.PhotoID)
		if err != nil {
			// Log error but continue
			fmt.Printf("Thumbnail generation failed: %v\n", err)
		} else {
			thumbnailPath = &thumbPath
		}
	}

	// Create database record
	photo := models.GateCheckPhoto{
		PhotoID:            req.PhotoID,
		RelatedRecordType:  req.RecordType,
		RelatedRecordID:    req.RecordID,
		FilePath:           relativePath,
		FileName:           req.FileName,
		OriginalFileName:   &req.FileName,
		FileSize:           int64(len(processedData)),
		FileExtension:      ext,
		MimeType:           req.MimeType,
		PhotoType:          req.PhotoType,
		PhotoQuality:       *req.Quality,
		CompressionApplied: req.CompressPhoto && ps.config.CompressionEnabled,
		OriginalFileSize:   &originalSize,
		Latitude:           req.Latitude,
		Longitude:          req.Longitude,
		TakenAt:            req.TakenAt,
		Metadata:           nil, // Could extract EXIF data here
		Description:        req.Description,
		CreatedBy:          userID,
		DeviceID:           req.DeviceID,
		LocalPath:          relativePath,
		ThumbnailPath:      thumbnailPath,
		IsCompressed:       compressedSize != nil,
		CompressionRatio:   compressionRatio,
		FileHash:           fileHash,
		SyncStatus:         models.SyncCompleted,
	}

	now := time.Now()
	photo.SyncedAt = &now

	if err := database.GetDB().Create(&photo).Error; err != nil {
		// Clean up uploaded file
		os.Remove(fullPath)
		if thumbnailPath != nil {
			os.Remove(filepath.Join(ps.config.StoragePath, *thumbnailPath))
		}
		return nil, fmt.Errorf("failed to save photo record: %w", err)
	}

	finalSize := int64(len(processedData))
	if compressedSize != nil {
		finalSize = *compressedSize
	}

	return &PhotoUploadResponse{
		Success:          true,
		Message:          "Photo uploaded successfully",
		PhotoID:          req.PhotoID,
		FilePath:         relativePath,
		ThumbnailPath:    thumbnailPath,
		FileSize:         finalSize,
		CompressedSize:   compressedSize,
		CompressionRatio: compressionRatio,
		FileHash:         fileHash,
		ProcessingTime:   time.Since(startTime).Milliseconds(),
	}, nil
}

// UploadPhotoBatch handles batch photo upload
func (ps *PhotoService) UploadPhotoBatch(userID string, req BatchPhotoUploadRequest) (*BatchPhotoUploadResponse, error) {
	startTime := time.Now()

	// Validate batch size
	if len(req.Photos) > ps.config.MaxBatchSize {
		return nil, fmt.Errorf("batch size exceeds maximum allowed (%d)", ps.config.MaxBatchSize)
	}

	response := &BatchPhotoUploadResponse{
		BatchID:         req.BatchID,
		PhotosProcessed: 0,
		PhotosSucceeded: 0,
		PhotosFailed:    0,
		TotalSize:       0,
		CompressedSize:  0,
		Results:         make([]PhotoUploadResponse, 0, len(req.Photos)),
		Errors:          []string{},
	}

	// Start transaction for batch
	tx := database.GetDB().Begin()
	defer func() {
		if r := recover(); r != nil {
			tx.Rollback()
		}
	}()

	// Process each photo in batch
	for i, photoReq := range req.Photos {
		response.PhotosProcessed++

		// Override compression setting if batch compression is enabled
		if req.CompressBatch {
			photoReq.CompressPhoto = true
		}

		// Upload photo
		result, err := ps.uploadPhotoInTransaction(tx, userID, photoReq, req.BatchID)
		if err != nil {
			response.PhotosFailed++
			response.Errors = append(response.Errors,
				fmt.Sprintf("Photo %d (%s): %v", i+1, photoReq.PhotoID, err))

			// Add failed result
			response.Results = append(response.Results, PhotoUploadResponse{
				Success: false,
				Message: err.Error(),
				PhotoID: photoReq.PhotoID,
			})
			continue
		}

		response.PhotosSucceeded++
		response.TotalSize += result.FileSize
		if result.CompressedSize != nil {
			response.CompressedSize += *result.CompressedSize
		} else {
			response.CompressedSize += result.FileSize
		}

		response.Results = append(response.Results, *result)
	}

	// Commit transaction if any photos succeeded
	if response.PhotosSucceeded > 0 {
		if err := tx.Commit().Error; err != nil {
			return nil, fmt.Errorf("failed to commit batch upload: %w", err)
		}
	} else {
		tx.Rollback()
	}

	response.Success = response.PhotosSucceeded > 0
	response.ProcessingTime = time.Since(startTime).Milliseconds()

	if response.PhotosSucceeded == len(req.Photos) {
		response.Message = "All photos uploaded successfully"
	} else {
		response.Message = fmt.Sprintf("%d of %d photos uploaded successfully",
			response.PhotosSucceeded, len(req.Photos))
	}

	return response, nil
}

// === PRIVATE HELPER METHODS ===

func (ps *PhotoService) validatePhotoRequest(req PhotoUploadRequest) error {
	// Check file size
	if req.FileSize > ps.config.MaxFileSize {
		return fmt.Errorf("file size (%d bytes) exceeds maximum allowed (%d bytes)",
			req.FileSize, ps.config.MaxFileSize)
	}

	// Check MIME type
	allowed := false
	for _, allowedType := range ps.config.AllowedTypes {
		if req.MimeType == allowedType {
			allowed = true
			break
		}
	}
	if !allowed {
		return fmt.Errorf("MIME type %s not allowed", req.MimeType)
	}

	// Validate photo data
	if req.PhotoData == "" {
		return fmt.Errorf("photo data is required")
	}

	return nil
}

func (ps *PhotoService) compressPhoto(data []byte, mimeType string) ([]byte, error) {
	// Decode image
	img, _, err := image.Decode(bytes.NewReader(data))
	if err != nil {
		return nil, fmt.Errorf("failed to decode image: %w", err)
	}

	// Check if resizing is needed
	bounds := img.Bounds()
	width := bounds.Max.X
	height := bounds.Max.Y

	// Resize if necessary
	if width > ps.config.MaxWidth || height > ps.config.MaxHeight {
		// Simple scaling (in production, use a proper image processing library)
		scale := 1.0
		if width > ps.config.MaxWidth {
			scale = float64(ps.config.MaxWidth) / float64(width)
		}
		if height > ps.config.MaxHeight {
			heightScale := float64(ps.config.MaxHeight) / float64(height)
			if heightScale < scale {
				scale = heightScale
			}
		}

		// For simplicity, we'll just compress without resizing
		// In production, implement proper resizing
	}

	// Compress based on format
	var buf bytes.Buffer
	switch mimeType {
	case "image/jpeg", "image/jpg":
		err = jpeg.Encode(&buf, img, &jpeg.Options{
			Quality: ps.config.CompressionQuality,
		})
	case "image/png":
		// PNG doesn't support quality, so we'll convert to JPEG for compression
		err = jpeg.Encode(&buf, img, &jpeg.Options{
			Quality: ps.config.CompressionQuality,
		})
	default:
		return data, nil // No compression for other formats
	}

	if err != nil {
		return nil, fmt.Errorf("failed to compress image: %w", err)
	}

	return buf.Bytes(), nil
}

func (ps *PhotoService) generateThumbnail(data []byte, mimeType, userID, photoID string) (string, error) {
	// Decode image
	img, _, err := image.Decode(bytes.NewReader(data))
	if err != nil {
		return "", fmt.Errorf("failed to decode image for thumbnail: %w", err)
	}

	// For simplicity, we'll just create a small version
	// In production, implement proper thumbnail generation with aspect ratio preservation

	ext := ps.getFileExtension(mimeType)
	relativePath := ps.generateThumbnailPath(userID, photoID, ext)
	fullPath := filepath.Join(ps.config.StoragePath, relativePath)

	// Ensure directory exists
	if err := os.MkdirAll(filepath.Dir(fullPath), 0755); err != nil {
		return "", fmt.Errorf("failed to create thumbnail directory: %w", err)
	}

	// Create thumbnail file
	var buf bytes.Buffer
	err = jpeg.Encode(&buf, img, &jpeg.Options{Quality: 75})
	if err != nil {
		return "", fmt.Errorf("failed to encode thumbnail: %w", err)
	}

	if err := os.WriteFile(fullPath, buf.Bytes(), 0644); err != nil {
		return "", fmt.Errorf("failed to write thumbnail file: %w", err)
	}

	return relativePath, nil
}

func (ps *PhotoService) uploadPhotoInTransaction(tx *gorm.DB, userID string, req PhotoUploadRequest, batchID string) (*PhotoUploadResponse, error) {
	// This is a simplified version that works within a transaction
	// In production, you'd want to handle file operations separately from DB transactions
	result, err := ps.UploadPhoto(userID, req)
	if err != nil {
		return nil, err
	}

	// Update photo with batch ID
	if err := tx.Model(&models.GateCheckPhoto{}).
		Where("photo_id = ?", req.PhotoID).
		Update("upload_batch_id", batchID).Error; err != nil {
		return nil, fmt.Errorf("failed to update photo batch ID: %w", err)
	}

	return result, nil
}

func (ps *PhotoService) generateFilePath(userID, photoID, ext string) string {
	// Generate organized file path: userID/year/month/photoID.ext
	now := time.Now()
	return filepath.Join(
		userID,
		fmt.Sprintf("%d", now.Year()),
		fmt.Sprintf("%02d", now.Month()),
		fmt.Sprintf("%s%s", photoID, ext),
	)
}

func (ps *PhotoService) generateThumbnailPath(userID, photoID, ext string) string {
	// Generate thumbnail path
	now := time.Now()
	return filepath.Join(
		"thumbnails",
		userID,
		fmt.Sprintf("%d", now.Year()),
		fmt.Sprintf("%02d", now.Month()),
		fmt.Sprintf("thumb_%s%s", photoID, ext),
	)
}

func (ps *PhotoService) getFileExtension(mimeType string) string {
	switch mimeType {
	case "image/jpeg", "image/jpg":
		return ".jpg"
	case "image/png":
		return ".png"
	default:
		return ".jpg" // Default to JPEG
	}
}

// === PHOTO MANAGEMENT ===

// GetPhoto retrieves photo information
func (ps *PhotoService) GetPhoto(photoID string) (*models.GateCheckPhoto, error) {
	var photo models.GateCheckPhoto
	if err := database.GetDB().Where("photo_id = ?", photoID).First(&photo).Error; err != nil {
		return nil, fmt.Errorf("photo not found: %w", err)
	}
	return &photo, nil
}

// DeletePhoto removes photo and its files
func (ps *PhotoService) DeletePhoto(photoID string) error {
	var photo models.GateCheckPhoto
	if err := database.GetDB().Where("photo_id = ?", photoID).First(&photo).Error; err != nil {
		return fmt.Errorf("photo not found: %w", err)
	}

	// Delete files
	fullPath := filepath.Join(ps.config.StoragePath, photo.FilePath)
	if err := os.Remove(fullPath); err != nil && !os.IsNotExist(err) {
		return fmt.Errorf("failed to delete photo file: %w", err)
	}

	if photo.ThumbnailPath != nil {
		thumbPath := filepath.Join(ps.config.StoragePath, *photo.ThumbnailPath)
		if err := os.Remove(thumbPath); err != nil && !os.IsNotExist(err) {
			// Log warning but don't fail
			fmt.Printf("Warning: failed to delete thumbnail: %v\n", err)
		}
	}

	// Delete database record
	if err := database.GetDB().Delete(&photo).Error; err != nil {
		return fmt.Errorf("failed to delete photo record: %w", err)
	}

	return nil
}

// GetPhotosByRecord retrieves all photos for a specific record
func (ps *PhotoService) GetPhotosByRecord(recordType models.RecordType, recordID string) ([]models.GateCheckPhoto, error) {
	var photos []models.GateCheckPhoto
	if err := database.GetDB().Where("related_record_type = ? AND related_record_id = ?",
		recordType, recordID).Find(&photos).Error; err != nil {
		return nil, fmt.Errorf("failed to fetch photos: %w", err)
	}
	return photos, nil
}
