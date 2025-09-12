package services

import (
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"strconv"
	"strings"
	"time"

	authServices "agrinovagraphql/server/internal/auth/services"
	"agrinovagraphql/server/internal/gatecheck/models"
	"agrinovagraphql/server/internal/graphql/generated"
	"agrinovagraphql/server/pkg/database"

	"github.com/golang-jwt/jwt/v5"
	"gorm.io/gorm"
)

// QRTokenService handles QR token generation, validation, and tracking
type QRTokenService struct {
	jwtService *authServices.JWTService
	config     QRTokenConfig
}

// QRTokenConfig holds configuration for QR token operations
type QRTokenConfig struct {
	Secret             string        // Secret for QR token signing
	DefaultTTL         time.Duration // Default token TTL (default: 1 hour)
	MaxUsage           int           // Maximum usage count per token (default: 1)
	CleanupInterval    time.Duration // How often to cleanup expired tokens
	CrossDeviceEnabled bool          // Allow cross-device scanning
}

// DefaultQRTokenConfig returns default configuration
func DefaultQRTokenConfig() QRTokenConfig {
	return QRTokenConfig{
		Secret:             "agrinova-qr-token-secret-key",
		DefaultTTL:         1 * time.Hour,
		MaxUsage:           1,
		CleanupInterval:    24 * time.Hour,
		CrossDeviceEnabled: true,
	}
}

// NewQRTokenService creates a new QR token service
func NewQRTokenService(jwtService *authServices.JWTService, config QRTokenConfig) *QRTokenService {
	return &QRTokenService{
		jwtService: jwtService,
		config:     config,
	}
}

// QRTokenClaims represents JWT claims for QR tokens
type QRTokenClaims struct {
	jwt.RegisteredClaims
	GuestLogID       string            `json:"guest_log_id"`
	GenerationIntent models.GateIntent `json:"generation_intent"`
	AllowedScan      models.GateIntent `json:"allowed_scan"`
	DeviceID         string            `json:"device_id"`
	CompanyID        string            `json:"company_id"`
	UserID           string            `json:"user_id"`
	MaxUsage         int               `json:"max_usage"`
	TokenType        string            `json:"token_type"` // "QR_GATE_CHECK"
}

// GenerateQRTokenRequest represents QR token generation request
type GenerateQRTokenRequest struct {
	GuestLogID       string            `json:"guest_log_id" binding:"required"`
	GenerationIntent models.GateIntent `json:"generation_intent" binding:"required"`
	DeviceID         string            `json:"device_id" binding:"required"`
	TTL              *time.Duration    `json:"ttl,omitempty"`
	MaxUsage         *int              `json:"max_usage,omitempty"`
	CompanyID        string            `json:"company_id" binding:"required"`
}

// QRTokenResponse represents QR token generation response
type QRTokenResponse struct {
	Success     bool              `json:"success"`
	Message     string            `json:"message"`
	Token       string            `json:"token"`
	QRData      string            `json:"qr_data"`
	TokenID     string            `json:"token_id"`
	ExpiresAt   time.Time         `json:"expires_at"`
	GeneratedAt time.Time         `json:"generated_at"`
	Intent      models.GateIntent `json:"intent"`
	AllowedScan models.GateIntent `json:"allowed_scan"`
	MaxUsage    int               `json:"max_usage"`
}

// ValidateQRTokenRequest represents QR token validation request
type ValidateQRTokenRequest struct {
	Token     string `json:"token" binding:"required"`
	DeviceID  string `json:"device_id" binding:"required"`
	ScannerID string `json:"scanner_id" binding:"required"`
}

// QRTokenValidationResponse represents QR token validation response
type QRTokenValidationResponse struct {
	Valid            bool                    `json:"valid"`
	Message          string                  `json:"message"`
	GuestLogID       *string                 `json:"guest_log_id,omitempty"`
	Intent           *models.GateIntent      `json:"intent,omitempty"`
	RemainingUsage   *int                    `json:"remaining_usage,omitempty"`
	ExpiresAt        *time.Time              `json:"expires_at,omitempty"`
	CanUse           bool                    `json:"can_use"`
	ValidationMethod models.ValidationMethod `json:"validation_method"`
	TokenID          *string                 `json:"token_id,omitempty"`
}

// GenerateQRToken creates a new QR token for gate checking
func (qts *QRTokenService) GenerateQRToken(userID string, req GenerateQRTokenRequest) (*QRTokenResponse, error) {
	// Validate guest log exists
	var guestLog models.GuestLog
	if err := database.GetDB().Where("id = ? AND company_id = ?",
		req.GuestLogID, req.CompanyID).First(&guestLog).Error; err != nil {
		return nil, fmt.Errorf("guest log not found: %w", err)
	}

	// Determine TTL and max usage
	ttl := qts.config.DefaultTTL
	if req.TTL != nil {
		ttl = *req.TTL
	}

	maxUsage := qts.config.MaxUsage
	if req.MaxUsage != nil {
		maxUsage = *req.MaxUsage
	}

	// Generate unique token ID (JTI)
	jti, err := qts.generateTokenID()
	if err != nil {
		return nil, fmt.Errorf("failed to generate token ID: %w", err)
	}

	now := time.Now()
	expiresAt := now.Add(ttl)

	// Determine allowed scan intent (opposite of generation intent)
	var allowedScan models.GateIntent
	switch req.GenerationIntent {
	case models.GateEntry:
		allowedScan = models.GateExit
	case models.GateExit:
		allowedScan = models.GateEntry
	default:
		return nil, fmt.Errorf("invalid generation intent: %s", req.GenerationIntent)
	}

	// Create JWT claims
	claims := QRTokenClaims{
		RegisteredClaims: jwt.RegisteredClaims{
			ID:        jti,
			Subject:   req.GuestLogID,
			Issuer:    "agrinova-qr-service",
			IssuedAt:  jwt.NewNumericDate(now),
			ExpiresAt: jwt.NewNumericDate(expiresAt),
		},
		GuestLogID:       req.GuestLogID,
		GenerationIntent: req.GenerationIntent,
		AllowedScan:      allowedScan,
		DeviceID:         req.DeviceID,
		CompanyID:        req.CompanyID,
		UserID:           userID,
		MaxUsage:         maxUsage,
		TokenType:        "QR_GATE_CHECK",
	}

	// Sign JWT token
	token := jwt.NewWithClaims(jwt.SigningMethodHS256, claims)
	tokenString, err := token.SignedString([]byte(qts.config.Secret))
	if err != nil {
		return nil, fmt.Errorf("failed to sign QR token: %w", err)
	}

	// Create database record
	qrToken := models.GuestQRToken{
		GuestLogID:        &req.GuestLogID,
		JTI:               jti,
		GenerationIntent:  req.GenerationIntent,
		AllowedScan:       allowedScan,
		GeneratedDevice:   &req.DeviceID,
		MaxUsage:          maxUsage,
		CurrentUsage:      0,
		Status:            models.QRTokenActive,
		ExpiresAt:         expiresAt,
		GeneratedAt:       now,
		DeviceFingerprint: nil, // Could add device fingerprinting here
		ValidationMethod:  models.ValidationQRScan,
		SyncStatus:        models.SyncPending,
	}

	// Save to database
	if err := database.GetDB().Create(&qrToken).Error; err != nil {
		return nil, fmt.Errorf("failed to save QR token: %w", err)
	}

	// Create QR data (compact format for mobile)
	qrData := fmt.Sprintf("AGR:%s:%s:%s:%d",
		jti, req.GenerationIntent, allowedScan, expiresAt.Unix())

	return &QRTokenResponse{
		Success:     true,
		Message:     "QR token generated successfully",
		Token:       tokenString,
		QRData:      qrData,
		TokenID:     jti,
		ExpiresAt:   expiresAt,
		GeneratedAt: now,
		Intent:      req.GenerationIntent,
		AllowedScan: allowedScan,
		MaxUsage:    maxUsage,
	}, nil
}

// ValidateQRToken validates and tracks QR token usage
func (qts *QRTokenService) ValidateQRToken(req ValidateQRTokenRequest) (*QRTokenValidationResponse, error) {
	// Parse and validate JWT token
	claims := &QRTokenClaims{}
	token, err := jwt.ParseWithClaims(req.Token, claims, func(token *jwt.Token) (interface{}, error) {
		if _, ok := token.Method.(*jwt.SigningMethodHMAC); !ok {
			return nil, fmt.Errorf("unexpected signing method: %v", token.Header["alg"])
		}
		return []byte(qts.config.Secret), nil
	})

	if err != nil || !token.Valid {
		return &QRTokenValidationResponse{
			Valid:            false,
			Message:          "Invalid or expired token",
			CanUse:           false,
			ValidationMethod: models.ValidationQRScan,
		}, nil
	}

	// Check token type
	if claims.TokenType != "QR_GATE_CHECK" {
		return &QRTokenValidationResponse{
			Valid:            false,
			Message:          "Invalid token type",
			CanUse:           false,
			ValidationMethod: models.ValidationQRScan,
		}, nil
	}

	// Find token in database
	var qrToken models.GuestQRToken
	if err := database.GetDB().Where("jti = ?", claims.ID).First(&qrToken).Error; err != nil {
		if err == gorm.ErrRecordNotFound {
			return &QRTokenValidationResponse{
				Valid:            false,
				Message:          "Token not found",
				CanUse:           false,
				ValidationMethod: models.ValidationQRScan,
			}, nil
		}
		return nil, fmt.Errorf("database error: %w", err)
	}

	// Check token status
	if qrToken.Status != models.QRTokenActive {
		return &QRTokenValidationResponse{
			Valid:            false,
			Message:          fmt.Sprintf("Token is %s", qrToken.Status),
			CanUse:           false,
			ValidationMethod: models.ValidationQRScan,
		}, nil
	}

	// Check expiration
	if time.Now().After(qrToken.ExpiresAt) {
		// Mark as expired
		qrToken.Status = models.QRTokenExpired
		database.GetDB().Save(&qrToken)

		return &QRTokenValidationResponse{
			Valid:            false,
			Message:          "Token has expired",
			CanUse:           false,
			ValidationMethod: models.ValidationQRScan,
		}, nil
	}

	// Check usage count
	if qrToken.CurrentUsage >= qrToken.MaxUsage {
		return &QRTokenValidationResponse{
			Valid:            true,
			Message:          "Token usage limit exceeded",
			GuestLogID:       qrToken.GuestLogID,
			Intent:           &qrToken.AllowedScan,
			RemainingUsage:   &[]int{0}[0],
			ExpiresAt:        &qrToken.ExpiresAt,
			CanUse:           false,
			ValidationMethod: models.ValidationQRScan,
			TokenID:          &qrToken.JTI,
		}, nil
	}

	// Cross-device validation
	if !qts.config.CrossDeviceEnabled && qrToken.GeneratedDevice != nil {
		if *qrToken.GeneratedDevice == req.DeviceID {
			return &QRTokenValidationResponse{
				Valid:            false,
				Message:          "Cannot scan QR code on same device that generated it",
				CanUse:           false,
				ValidationMethod: models.ValidationQRScan,
			}, nil
		}
	}

	remainingUsage := qrToken.MaxUsage - qrToken.CurrentUsage

	return &QRTokenValidationResponse{
		Valid:            true,
		Message:          "Token is valid and ready to use",
		GuestLogID:       qrToken.GuestLogID,
		Intent:           &qrToken.AllowedScan,
		RemainingUsage:   &remainingUsage,
		ExpiresAt:        &qrToken.ExpiresAt,
		CanUse:           true,
		ValidationMethod: models.ValidationQRScan,
		TokenID:          &qrToken.JTI,
	}, nil
}

// UseQRToken marks a QR token as used and tracks the usage
func (qts *QRTokenService) UseQRToken(tokenID, scannerID, deviceID string) error {
	tx := database.GetDB().Begin()
	defer func() {
		if r := recover(); r != nil {
			tx.Rollback()
		}
	}()

	// Find and lock token
	var qrToken models.GuestQRToken
	if err := tx.Set("gorm:query_option", "FOR UPDATE").
		Where("jti = ?", tokenID).First(&qrToken).Error; err != nil {
		tx.Rollback()
		return fmt.Errorf("token not found: %w", err)
	}

	// Validate token can be used
	if qrToken.Status != models.QRTokenActive {
		tx.Rollback()
		return fmt.Errorf("token is not active: %s", qrToken.Status)
	}

	if qrToken.CurrentUsage >= qrToken.MaxUsage {
		tx.Rollback()
		return fmt.Errorf("token usage limit exceeded")
	}

	if time.Now().After(qrToken.ExpiresAt) {
		tx.Rollback()
		return fmt.Errorf("token has expired")
	}

	// Record usage
	now := time.Now()
	qrToken.CurrentUsage++
	qrToken.ScannedDevice = &deviceID

	// Set first usage time
	if qrToken.FirstUsedAt == nil {
		qrToken.FirstUsedAt = &now
	}
	qrToken.LastUsedAt = &now

	// Mark as used if max usage reached
	if qrToken.CurrentUsage >= qrToken.MaxUsage {
		qrToken.Status = models.QRTokenUsed
	}

	// Update usage history
	usageRecord := map[string]interface{}{
		"timestamp":   now.Unix(),
		"scanner_id":  scannerID,
		"device_id":   deviceID,
		"usage_count": qrToken.CurrentUsage,
	}

	var usageHistory []map[string]interface{}
	if qrToken.UsageHistory != nil {
		json.Unmarshal([]byte(*qrToken.UsageHistory), &usageHistory)
	}
	usageHistory = append(usageHistory, usageRecord)

	historyJSON, _ := json.Marshal(usageHistory)
	historyStr := string(historyJSON)
	qrToken.UsageHistory = &historyStr

	// Set sync status to pending for mobile sync
	qrToken.SyncStatus = models.SyncPending

	// Save token
	if err := tx.Save(&qrToken).Error; err != nil {
		tx.Rollback()
		return fmt.Errorf("failed to update token usage: %w", err)
	}

	// Update related guest log status if needed
	var guestLog models.GuestLog
	if err := tx.Where("id = ?", qrToken.GuestLogID).First(&guestLog).Error; err == nil {
		// Update guest log based on intent
		switch qrToken.AllowedScan {
		case models.GateEntry:
			if guestLog.EntryTime == nil {
				guestLog.EntryTime = &now
				guestLog.Status = models.GuestInside
			}
		case models.GateExit:
			if guestLog.ExitTime == nil {
				guestLog.ExitTime = &now
				guestLog.Status = models.GuestExited
				// Calculate actual duration
				if guestLog.EntryTime != nil {
					duration := int(now.Sub(*guestLog.EntryTime).Minutes())
					guestLog.ActualDuration = &duration
				}
			}
		}

		guestLog.SyncStatus = models.SyncPending
		tx.Save(&guestLog)
	}

	// Commit transaction
	if err := tx.Commit().Error; err != nil {
		return fmt.Errorf("failed to commit token usage: %w", err)
	}

	return nil
}

// GetQRTokenStatus gets the current status of a QR token
func (qts *QRTokenService) GetQRTokenStatus(tokenID string) (*models.GuestQRToken, error) {
	var qrToken models.GuestQRToken
	if err := database.GetDB().Preload("GuestLog").
		Where("jti = ?", tokenID).First(&qrToken).Error; err != nil {
		return nil, fmt.Errorf("token not found: %w", err)
	}
	return &qrToken, nil
}

// CleanupExpiredTokens removes expired QR tokens
func (qts *QRTokenService) CleanupExpiredTokens() error {
	now := time.Now()

	// Mark expired active tokens
	result := database.GetDB().Model(&models.GuestQRToken{}).
		Where("status = ? AND expires_at < ?", models.QRTokenActive, now).
		Update("status", models.QRTokenExpired)

	if result.Error != nil {
		return fmt.Errorf("failed to mark expired tokens: %w", result.Error)
	}

	// Delete very old expired tokens (older than 30 days)
	cleanupCutoff := now.Add(-30 * 24 * time.Hour)
	result = database.GetDB().Where("status IN (?, ?) AND expires_at < ?",
		models.QRTokenExpired, models.QRTokenUsed, cleanupCutoff).
		Delete(&models.GuestQRToken{})

	if result.Error != nil {
		return fmt.Errorf("failed to cleanup old tokens: %w", result.Error)
	}

	return nil
}

// GetTokensForSync gets QR tokens that need to be synced
func (qts *QRTokenService) GetTokensForSync(deviceID string, limit int) ([]models.GuestQRToken, error) {
	var tokens []models.GuestQRToken

	query := database.GetDB().Where("sync_status = ?", models.SyncPending)
	if deviceID != "" {
		query = query.Where("generated_device = ? OR scanned_device = ?", deviceID, deviceID)
	}

	if err := query.Limit(limit).Find(&tokens).Error; err != nil {
		return nil, fmt.Errorf("failed to fetch tokens for sync: %w", err)
	}

	return tokens, nil
}

// === UTILITY FUNCTIONS ===

func (qts *QRTokenService) generateTokenID() (string, error) {
	// Generate 16-byte random ID
	bytes := make([]byte, 16)
	if _, err := rand.Read(bytes); err != nil {
		return "", fmt.Errorf("failed to generate random bytes: %w", err)
	}

	// Convert to hex string
	return hex.EncodeToString(bytes), nil
}

// ParseQRData parses compact QR data format
func (qts *QRTokenService) ParseQRData(qrData string) (*QRTokenInfo, error) {
	// Format: "AGR:tokenID:intent:allowedScan:expiresUnix"
	parts := strings.Split(qrData, ":")
	if len(parts) != 5 || parts[0] != "AGR" {
		return nil, fmt.Errorf("invalid QR data format")
	}

	tokenID := parts[1]
	intent := models.GateIntent(parts[2])
	allowedScan := models.GateIntent(parts[3])
	expiresUnix, err := strconv.ParseInt(parts[4], 10, 64)
	if err != nil {
		return nil, fmt.Errorf("invalid expiration timestamp: %w", err)
	}

	return &QRTokenInfo{
		TokenID:     tokenID,
		Intent:      intent,
		AllowedScan: allowedScan,
		ExpiresAt:   time.Unix(expiresUnix, 0),
	}, nil
}

// QRTokenInfo represents parsed QR token information
type QRTokenInfo struct {
	TokenID     string            `json:"token_id"`
	Intent      models.GateIntent `json:"intent"`
	AllowedScan models.GateIntent `json:"allowed_scan"`
	ExpiresAt   time.Time         `json:"expires_at"`
}

// === INTEGRATION WITH GATECHECK SERVICE ===

// QRTokenGenerationInput represents input for QR token generation
type QRTokenGenerationInput struct {
	Intent        models.GateIntent `json:"intent"`
	GuestLogID    *string           `json:"guest_log_id"`
	UserID        string            `json:"user_id"`
	DeviceID      string            `json:"device_id"`
	ExpiryMinutes int               `json:"expiry_minutes"`
	Metadata      *string           `json:"metadata"`
}

// QRTokenUsageInput represents input for QR token usage
type QRTokenUsageInput struct {
	Intent    models.GateIntent `json:"intent"`
	UserID    string            `json:"user_id"`
	DeviceID  string            `json:"device_id"`
	Latitude  *float64          `json:"latitude"`
	Longitude *float64          `json:"longitude"`
	Context   *string           `json:"context"`
}

// GenerateToken creates a QR token for the gatecheck service
func (qts *QRTokenService) GenerateToken(input QRTokenGenerationInput) (*models.QRToken, error) {
	// Get user and company information
	var user generated.User
	if err := database.GetDB().First(&user, "id = ?", input.UserID).Error; err != nil {
		return nil, fmt.Errorf("user not found: %w", err)
	}

	// Generate unique token ID (JTI)
	jti, err := qts.generateTokenID()
	if err != nil {
		return nil, fmt.Errorf("failed to generate token ID: %w", err)
	}

	now := time.Now()
	ttl := time.Duration(input.ExpiryMinutes) * time.Minute
	expiresAt := now.Add(ttl)

	// Determine allowed scan intent (opposite of generation intent)
	var allowedAction models.GateIntent
	switch input.Intent {
	case models.GateEntry:
		allowedAction = models.GateExit
	case models.GateExit:
		allowedAction = models.GateEntry
	default:
		return nil, fmt.Errorf("invalid generation intent: %s", input.Intent)
	}

	// Create JWT claims
	claims := QRTokenClaims{
		RegisteredClaims: jwt.RegisteredClaims{
			ID:        jti,
			Subject:   stringPtrValue(input.GuestLogID),
			Issuer:    "agrinova-qr-service",
			IssuedAt:  jwt.NewNumericDate(now),
			ExpiresAt: jwt.NewNumericDate(expiresAt),
		},
		GuestLogID:       stringPtrValue(input.GuestLogID),
		GenerationIntent: input.Intent,
		AllowedScan:      allowedAction,
		DeviceID:         input.DeviceID,
		CompanyID:        user.CompanyID,
		UserID:           input.UserID,
		MaxUsage:         1, // Single-use by default
		TokenType:        "QR_GATE_CHECK",
	}

	// Sign JWT token
	token := jwt.NewWithClaims(jwt.SigningMethodHS256, claims)
	tokenString, err := token.SignedString([]byte(qts.config.Secret))
	if err != nil {
		return nil, fmt.Errorf("failed to sign QR token: %w", err)
	}

	// Create token hash for integrity
	tokenHash := fmt.Sprintf("%x", sha256.Sum256([]byte(tokenString)))[:64]

	// Create database record
	qrToken := models.QRToken{
		TokenID:          jti,
		GeneratedBy:      input.UserID,
		CompanyID:        user.CompanyID,
		Intent:           input.Intent,
		AllowedAction:    allowedAction,
		UsageCount:       0,
		MaxUsage:         1,
		JWTToken:         tokenString,
		TokenHash:        tokenHash,
		ExpiresAt:        expiresAt,
		IsUsed:           false,
		GenerationDevice: input.DeviceID,
	}

	// Save to database
	if err := database.GetDB().Create(&qrToken).Error; err != nil {
		return nil, fmt.Errorf("failed to save QR token: %w", err)
	}

	return &qrToken, nil
}

// UseToken validates and uses a QR token
func (qts *QRTokenService) UseToken(tokenString string, input QRTokenUsageInput) (*QRTokenUsage, error) {
	// Parse and validate JWT token
	claims := &QRTokenClaims{}
	token, err := jwt.ParseWithClaims(tokenString, claims, func(token *jwt.Token) (interface{}, error) {
		if _, ok := token.Method.(*jwt.SigningMethodHMAC); !ok {
			return nil, fmt.Errorf("unexpected signing method: %v", token.Header["alg"])
		}
		return []byte(qts.config.Secret), nil
	})

	if err != nil || !token.Valid {
		return &QRTokenUsage{
			Success: false,
			Message: "Invalid or expired token",
			Error:   stringPtr("Token validation failed"),
			UsedAt:  time.Now(),
		}, nil
	}

	// Validate intent matches allowed scan
	if input.Intent != claims.AllowedScan {
		return &QRTokenUsage{
			Success: false,
			Message: fmt.Sprintf("Invalid intent: expected %s, got %s", claims.AllowedScan, input.Intent),
			Error:   stringPtr("Intent mismatch"),
			UsedAt:  time.Now(),
		}, nil
	}

	// Start database transaction
	tx := database.GetDB().Begin()
	defer func() {
		if r := recover(); r != nil {
			tx.Rollback()
		}
	}()

	// Find and lock token
	var qrToken models.QRToken
	if err := tx.Set("gorm:query_option", "FOR UPDATE").
		Where("token_id = ?", claims.ID).First(&qrToken).Error; err != nil {
		tx.Rollback()
		if err == gorm.ErrRecordNotFound {
			return &QRTokenUsage{
				Success: false,
				Message: "Token not found",
				Error:   stringPtr("Token not found in database"),
				UsedAt:  time.Now(),
			}, nil
		}
		return nil, fmt.Errorf("database error: %w", err)
	}

	// Validate token can be used
	if qrToken.IsUsed {
		tx.Rollback()
		return &QRTokenUsage{
			Success: false,
			Token:   &qrToken,
			Message: "Token already used",
			Error:   stringPtr("Token has been used"),
			UsedAt:  time.Now(),
		}, nil
	}

	if time.Now().After(qrToken.ExpiresAt) {
		tx.Rollback()
		return &QRTokenUsage{
			Success: false,
			Token:   &qrToken,
			Message: "Token has expired",
			Error:   stringPtr("Token expired"),
			UsedAt:  time.Now(),
		}, nil
	}

	if qrToken.UsageCount >= qrToken.MaxUsage {
		tx.Rollback()
		return &QRTokenUsage{
			Success: false,
			Token:   &qrToken,
			Message: "Token usage limit exceeded",
			Error:   stringPtr("Maximum usage count reached"),
			UsedAt:  time.Now(),
		}, nil
	}

	// Cross-device validation (ensure different device)
	if qts.config.CrossDeviceEnabled {
		if qrToken.GenerationDevice == input.DeviceID {
			tx.Rollback()
			return &QRTokenUsage{
				Success: false,
				Token:   &qrToken,
				Message: "Cannot scan QR on same device that generated it",
				Error:   stringPtr("Same device usage not allowed"),
				UsedAt:  time.Now(),
			}, nil
		}
	}

	// Mark token as used
	now := time.Now()
	qrToken.MarkUsed(input.UserID, input.DeviceID)

	// Save token updates
	if err := tx.Save(&qrToken).Error; err != nil {
		tx.Rollback()
		return nil, fmt.Errorf("failed to update token: %w", err)
	}

	// Get associated guest log if exists
	var guestLog *models.GuestLog
	if claims.GuestLogID != "" {
		var gl models.GuestLog
		if err := tx.Where("id = ?", claims.GuestLogID).First(&gl).Error; err == nil {
			guestLog = &gl

			// Update guest log based on intent
			switch input.Intent {
			case models.GateEntry:
				if guestLog.EntryTime == nil {
					guestLog.EntryTime = &now
					guestLog.Status = models.GuestInside
				}
			case models.GateExit:
				if guestLog.ExitTime == nil {
					guestLog.ExitTime = &now
					guestLog.Status = models.GuestExited
					// Calculate actual duration
					if guestLog.EntryTime != nil {
						duration := int(now.Sub(*guestLog.EntryTime).Minutes())
						guestLog.ActualDuration = &duration
					}
				}
			}

			// Mark for sync
			guestLog.SyncStatus = models.SyncPending
			if err := tx.Save(guestLog).Error; err != nil {
				tx.Rollback()
				return nil, fmt.Errorf("failed to update guest log: %w", err)
			}
		}
	}

	// Commit transaction
	if err := tx.Commit().Error; err != nil {
		return nil, fmt.Errorf("failed to commit token usage: %w", err)
	}

	return &QRTokenUsage{
		Success:  true,
		Token:    &qrToken,
		GuestLog: guestLog,
		Message:  "Token used successfully",
		UsedAt:   now,
	}, nil
}

// ValidateToken validates a QR token without using it
func (qts *QRTokenService) ValidateToken(tokenString string, intent models.GateIntent) (*QRTokenValidation, error) {
	// Parse and validate JWT token
	claims := &QRTokenClaims{}
	token, err := jwt.ParseWithClaims(tokenString, claims, func(token *jwt.Token) (interface{}, error) {
		if _, ok := token.Method.(*jwt.SigningMethodHMAC); !ok {
			return nil, fmt.Errorf("unexpected signing method: %v", token.Header["alg"])
		}
		return []byte(qts.config.Secret), nil
	})

	if err != nil || !token.Valid {
		return &QRTokenValidation{
			IsValid:           false,
			Message:           "Invalid or expired JWT token",
			AllowedOperations: []models.GateIntent{},
		}, nil
	}

	// Find token in database
	var qrToken models.QRToken
	if err := database.GetDB().Where("token_id = ?", claims.ID).First(&qrToken).Error; err != nil {
		if err == gorm.ErrRecordNotFound {
			return &QRTokenValidation{
				IsValid:           false,
				Message:           "Token not found in database",
				AllowedOperations: []models.GateIntent{},
			}, nil
		}
		return nil, fmt.Errorf("database error: %w", err)
	}

	// Validate token status
	if qrToken.IsUsed {
		return &QRTokenValidation{
			IsValid:           false,
			Token:             &qrToken,
			Message:           "Token has already been used",
			AllowedOperations: []models.GateIntent{},
		}, nil
	}

	if time.Now().After(qrToken.ExpiresAt) {
		return &QRTokenValidation{
			IsValid:           false,
			Token:             &qrToken,
			Message:           "Token has expired",
			AllowedOperations: []models.GateIntent{},
		}, nil
	}

	if qrToken.UsageCount >= qrToken.MaxUsage {
		return &QRTokenValidation{
			IsValid:           false,
			Token:             &qrToken,
			Message:           "Token usage limit exceeded",
			AllowedOperations: []models.GateIntent{},
		}, nil
	}

	// Check if provided intent matches allowed operation
	if intent != qrToken.AllowedAction {
		return &QRTokenValidation{
			IsValid:           false,
			Token:             &qrToken,
			Message:           fmt.Sprintf("Intent mismatch: expected %s, got %s", qrToken.AllowedAction, intent),
			AllowedOperations: []models.GateIntent{qrToken.AllowedAction},
		}, nil
	}

	return &QRTokenValidation{
		IsValid:           true,
		Token:             &qrToken,
		Message:           "Token is valid and ready to use",
		AllowedOperations: []models.GateIntent{qrToken.AllowedAction},
	}, nil
}

// QRTokenUsage represents the result of using a QR token
type QRTokenUsage struct {
	Success  bool             `json:"success"`
	Token    *models.QRToken  `json:"token,omitempty"`
	GuestLog *models.GuestLog `json:"guest_log,omitempty"`
	Message  string           `json:"message"`
	Error    *string          `json:"error,omitempty"`
	UsedAt   time.Time        `json:"used_at"`
}

// QRTokenValidation represents QR token validation result
type QRTokenValidation struct {
	IsValid           bool                `json:"is_valid"`
	Token             *models.QRToken     `json:"token,omitempty"`
	Message           string              `json:"message"`
	AllowedOperations []models.GateIntent `json:"allowed_operations"`
}

// Helper functions
func stringPtr(s string) *string {
	return &s
}

func stringPtrValue(s *string) string {
	if s == nil {
		return ""
	}
	return *s
}
