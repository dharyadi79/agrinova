package services

import (
	"crypto/hmac"
	"crypto/rand"
	"crypto/sha256"
	"encoding/base64"
	"encoding/hex"
	"errors"
	"fmt"
	"time"

	"agrinovagraphql/server/internal/auth/models"
	"agrinovagraphql/server/internal/graphql/generated"
	"agrinovagraphql/server/pkg/database"

	"github.com/golang-jwt/jwt/v5"
	"gorm.io/gorm"
)

var (
	ErrInvalidToken     = errors.New("invalid token")
	ErrExpiredToken     = errors.New("token has expired")
	ErrRevokedToken     = errors.New("token has been revoked")
	ErrInvalidDevice    = errors.New("invalid device")
	ErrDeviceNotTrusted = errors.New("device not trusted")
	ErrTokenNotFound    = errors.New("token not found")
)

// JWTClaims represents JWT token claims
type JWTClaims struct {
	UserID      string                    `json:"user_id"`
	Username    string                    `json:"username"`
	Role        generated.UserRole      `json:"role"`
	CompanyID   string                    `json:"company_id"`
	DeviceID    string                    `json:"device_id"`
	Platform    models.PlatformType     `json:"platform"`
	TokenType   models.TokenType        `json:"token_type"`
	Fingerprint string                    `json:"fingerprint"`
	Permissions []string                  `json:"permissions,omitempty"`
	IsOffline   bool                      `json:"is_offline,omitempty"`
	jwt.RegisteredClaims
}

// JWTService handles JWT token operations
type JWTService struct {
	db                 *gorm.DB
	accessTokenSecret  []byte
	refreshTokenSecret []byte
	offlineTokenSecret []byte
	issuer             string
	// Token durations
	accessTokenDuration  time.Duration // 15 minutes
	refreshTokenDuration time.Duration // 7 days
	offlineTokenDuration time.Duration // 30 days
	// Web session durations
	webSessionDuration time.Duration // 24 hours
}

// JWTConfig holds configuration for JWT service
type JWTConfig struct {
	AccessTokenSecret    string
	RefreshTokenSecret   string
	OfflineTokenSecret   string
	Issuer               string
	AccessTokenDuration  time.Duration
	RefreshTokenDuration time.Duration
	OfflineTokenDuration time.Duration
	WebSessionDuration   time.Duration
}

// NewJWTService creates a new JWT service
func NewJWTService(config JWTConfig) *JWTService {
	return &JWTService{
		db:                   database.GetDB(),
		accessTokenSecret:    []byte(config.AccessTokenSecret),
		refreshTokenSecret:   []byte(config.RefreshTokenSecret),
		offlineTokenSecret:   []byte(config.OfflineTokenSecret),
		issuer:               config.Issuer,
		accessTokenDuration:  config.AccessTokenDuration,
		refreshTokenDuration: config.RefreshTokenDuration,
		offlineTokenDuration: config.OfflineTokenDuration,
		webSessionDuration:   config.WebSessionDuration,
	}
}

// TokenSet represents a set of tokens
type TokenSet struct {
	AccessToken      string     `json:"access_token"`
	RefreshToken     string     `json:"refresh_token,omitempty"`
	OfflineToken     string     `json:"offline_token,omitempty"`
	TokenType        string     `json:"token_type"`
	ExpiresIn        int64      `json:"expires_in"`
	ExpiresAt        time.Time  `json:"expires_at"`
	RefreshExpiresAt *time.Time `json:"refresh_expires_at,omitempty"`
	OfflineExpiresAt *time.Time `json:"offline_expires_at,omitempty"`
}

// JWTTokenSet is an alias for TokenSet to match expected type name in handlers
type JWTTokenSet = TokenSet

// GenerateTokenSet generates a complete set of tokens for mobile authentication
func (j *JWTService) GenerateTokenSet(user *generated.User, deviceBinding *models.DeviceBinding, platform models.PlatformType) (*TokenSet, error) {
	now := time.Now()

	// Generate access token
	accessClaims := &JWTClaims{
		UserID:      user.ID,
		Username:    user.Username,
		Role:        user.Role,
		CompanyID:   user.CompanyID,
		DeviceID:    deviceBinding.DeviceID,
		Platform:    platform,
		TokenType:   models.TokenTypeJWT,
		Fingerprint: deviceBinding.DeviceFingerprint,
		Permissions: j.getUserPermissions(user.Role),
		RegisteredClaims: jwt.RegisteredClaims{
			Issuer:    j.issuer,
			Subject:   user.ID,
			Audience:  jwt.ClaimStrings{string(platform)},
			ExpiresAt: jwt.NewNumericDate(now.Add(j.accessTokenDuration)),
			NotBefore: jwt.NewNumericDate(now),
			IssuedAt:  jwt.NewNumericDate(now),
			ID:        j.generateJTI(),
		},
	}

	accessToken, err := jwt.NewWithClaims(jwt.SigningMethodHS256, accessClaims).SignedString(j.accessTokenSecret)
	if err != nil {
		return nil, fmt.Errorf("failed to generate access token: %w", err)
	}

	// Generate refresh token
	refreshExpiresAt := now.Add(j.refreshTokenDuration)
	refreshClaims := &JWTClaims{
		UserID:      user.ID,
		Username:    user.Username,
		DeviceID:    deviceBinding.DeviceID,
		Platform:    platform,
		TokenType:   models.TokenTypeRefresh,
		Fingerprint: deviceBinding.DeviceFingerprint,
		RegisteredClaims: jwt.RegisteredClaims{
			Issuer:    j.issuer,
			Subject:   user.ID,
			Audience:  jwt.ClaimStrings{string(platform)},
			ExpiresAt: jwt.NewNumericDate(refreshExpiresAt),
			NotBefore: jwt.NewNumericDate(now),
			IssuedAt:  jwt.NewNumericDate(now),
			ID:        j.generateJTI(),
		},
	}

	refreshToken, err := jwt.NewWithClaims(jwt.SigningMethodHS256, refreshClaims).SignedString(j.refreshTokenSecret)
	if err != nil {
		return nil, fmt.Errorf("failed to generate refresh token: %w", err)
	}

	// Generate offline token for mobile
	offlineExpiresAt := now.Add(j.offlineTokenDuration)
	offlineClaims := &JWTClaims{
		UserID:      user.ID,
		Username:    user.Username,
		Role:        user.Role,
		CompanyID:   user.CompanyID,
		DeviceID:    deviceBinding.DeviceID,
		Platform:    platform,
		TokenType:   models.TokenTypeOffline,
		Fingerprint: deviceBinding.DeviceFingerprint,
		Permissions: j.getUserPermissions(user.Role),
		IsOffline:   true,
		RegisteredClaims: jwt.RegisteredClaims{
			Issuer:    j.issuer,
			Subject:   user.ID,
			Audience:  jwt.ClaimStrings{string(platform)},
			ExpiresAt: jwt.NewNumericDate(offlineExpiresAt),
			NotBefore: jwt.NewNumericDate(now),
			IssuedAt:  jwt.NewNumericDate(now),
			ID:        j.generateJTI(),
		},
	}

	offlineToken, err := jwt.NewWithClaims(jwt.SigningMethodHS256, offlineClaims).SignedString(j.offlineTokenSecret)
	if err != nil {
		return nil, fmt.Errorf("failed to generate offline token: %w", err)
	}

	// Store token hashes in database
	jwtToken := &models.JWTToken{
		UserID:           user.ID,
		DeviceID:         deviceBinding.DeviceID,
		TokenType:        models.TokenTypeJWT,
		TokenHash:        j.hashToken(accessToken),
		RefreshHash:      stringPtr(j.hashToken(refreshToken)),
		OfflineHash:      stringPtr(j.hashToken(offlineToken)),
		ExpiresAt:        now.Add(j.accessTokenDuration),
		RefreshExpiresAt: &refreshExpiresAt,
		OfflineExpiresAt: &offlineExpiresAt,
	}

	if err := j.db.Create(jwtToken).Error; err != nil {
		return nil, fmt.Errorf("failed to store token: %w", err)
	}

	return &TokenSet{
		AccessToken:      accessToken,
		RefreshToken:     refreshToken,
		OfflineToken:     offlineToken,
		TokenType:        "Bearer",
		ExpiresIn:        int64(j.accessTokenDuration.Seconds()),
		ExpiresAt:        now.Add(j.accessTokenDuration),
		RefreshExpiresAt: &refreshExpiresAt,
		OfflineExpiresAt: &offlineExpiresAt,
	}, nil
}

// ValidateAccessToken validates an access token
func (j *JWTService) ValidateAccessToken(tokenString string) (*JWTClaims, error) {
	claims := &JWTClaims{}

	token, err := jwt.ParseWithClaims(tokenString, claims, func(token *jwt.Token) (interface{}, error) {
		if _, ok := token.Method.(*jwt.SigningMethodHMAC); !ok {
			return nil, fmt.Errorf("unexpected signing method: %v", token.Header["alg"])
		}
		return j.accessTokenSecret, nil
	})

	if err != nil {
		return nil, fmt.Errorf("token parse error: %w", err)
	}

	if !token.Valid {
		return nil, ErrInvalidToken
	}

	// Check if token is revoked
	tokenHash := j.hashToken(tokenString)
	var jwtToken models.JWTToken
	if err := j.db.Where("token_hash = ? AND is_revoked = ?", tokenHash, false).First(&jwtToken).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, ErrTokenNotFound
		}
		return nil, fmt.Errorf("database error: %w", err)
	}

	if jwtToken.IsRevoked {
		return nil, ErrRevokedToken
	}

	// Update last used time
	go func() {
		now := time.Now()
		j.db.Model(&jwtToken).Update("last_used_at", &now)
	}()

	return claims, nil
}

// ValidateRefreshToken validates a refresh token
func (j *JWTService) ValidateRefreshToken(tokenString string, deviceID string) (*JWTClaims, error) {
	claims := &JWTClaims{}

	token, err := jwt.ParseWithClaims(tokenString, claims, func(token *jwt.Token) (interface{}, error) {
		if _, ok := token.Method.(*jwt.SigningMethodHMAC); !ok {
			return nil, fmt.Errorf("unexpected signing method: %v", token.Header["alg"])
		}
		return j.refreshTokenSecret, nil
	})

	if err != nil {
		return nil, fmt.Errorf("token parse error: %w", err)
	}

	if !token.Valid {
		return nil, ErrInvalidToken
	}

	// Validate device ID matches
	if claims.DeviceID != deviceID {
		return nil, ErrInvalidDevice
	}

	// Check if refresh token is revoked
	tokenHash := j.hashToken(tokenString)
	var jwtToken models.JWTToken
	if err := j.db.Where("refresh_hash = ? AND is_revoked = ? AND device_id = ?",
		tokenHash, false, deviceID).First(&jwtToken).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, ErrTokenNotFound
		}
		return nil, fmt.Errorf("database error: %w", err)
	}

	if jwtToken.IsRevoked {
		return nil, ErrRevokedToken
	}

	return claims, nil
}

// ValidateOfflineToken validates an offline token
func (j *JWTService) ValidateOfflineToken(tokenString string, deviceID string, fingerprint string) (*JWTClaims, error) {
	claims := &JWTClaims{}

	token, err := jwt.ParseWithClaims(tokenString, claims, func(token *jwt.Token) (interface{}, error) {
		if _, ok := token.Method.(*jwt.SigningMethodHMAC); !ok {
			return nil, fmt.Errorf("unexpected signing method: %v", token.Header["alg"])
		}
		return j.offlineTokenSecret, nil
	})

	if err != nil {
		return nil, fmt.Errorf("token parse error: %w", err)
	}

	if !token.Valid {
		return nil, ErrInvalidToken
	}

	// Validate device ID and fingerprint match
	if claims.DeviceID != deviceID || claims.Fingerprint != fingerprint {
		return nil, ErrInvalidDevice
	}

	// Check if offline token is revoked
	tokenHash := j.hashToken(tokenString)
	var jwtToken models.JWTToken
	if err := j.db.Where("offline_hash = ? AND is_revoked = ? AND device_id = ?",
		tokenHash, false, deviceID).First(&jwtToken).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, ErrTokenNotFound
		}
		return nil, fmt.Errorf("database error: %w", err)
	}

	if jwtToken.IsRevoked {
		return nil, ErrRevokedToken
	}

	return claims, nil
}

// RefreshTokens generates new access and refresh tokens using a valid refresh token
func (j *JWTService) RefreshTokens(refreshToken string, deviceID string, fingerprint string) (*TokenSet, error) {
	// Validate refresh token
	claims, err := j.ValidateRefreshToken(refreshToken, deviceID)
	if err != nil {
		return nil, fmt.Errorf("refresh token validation failed: %w", err)
	}

	// Get user and device binding
	var user generated.User
	if err := j.db.First(&user, "id = ?", claims.UserID).Error; err != nil {
		return nil, fmt.Errorf("user not found: %w", err)
	}

	var deviceBinding models.DeviceBinding
	if err := j.db.Where("user_id = ? AND device_id = ? AND device_fingerprint = ?",
		claims.UserID, deviceID, fingerprint).First(&deviceBinding).Error; err != nil {
		return nil, fmt.Errorf("device binding not found: %w", err)
	}

	if !deviceBinding.CanRefresh() {
		return nil, ErrDeviceNotTrusted
	}

	// Revoke old tokens
	j.revokeTokensByRefreshHash(j.hashToken(refreshToken))

	// Generate new token set
	return j.GenerateTokenSet(&user, &deviceBinding, claims.Platform)
}

// RevokeToken revokes a token by its hash
func (j *JWTService) RevokeToken(tokenString string) error {
	tokenHash := j.hashToken(tokenString)
	now := time.Now()

	return j.db.Model(&models.JWTToken{}).
		Where("token_hash = ? OR refresh_hash = ? OR offline_hash = ?", tokenHash, tokenHash, tokenHash).
		Updates(map[string]interface{}{
			"is_revoked": true,
			"revoked_at": &now,
		}).Error
}

// RevokeAllUserTokens revokes all tokens for a user
func (j *JWTService) RevokeAllUserTokens(userID string) error {
	now := time.Now()

	return j.db.Model(&models.JWTToken{}).
		Where("user_id = ? AND is_revoked = ?", userID, false).
		Updates(map[string]interface{}{
			"is_revoked": true,
			"revoked_at": &now,
		}).Error
}

// RevokeDeviceTokens revokes all tokens for a specific device
func (j *JWTService) RevokeDeviceTokens(userID string, deviceID string) error {
	now := time.Now()

	return j.db.Model(&models.JWTToken{}).
		Where("user_id = ? AND device_id = ? AND is_revoked = ?", userID, deviceID, false).
		Updates(map[string]interface{}{
			"is_revoked": true,
			"revoked_at": &now,
		}).Error
}

// GenerateSessionToken generates a session token for web authentication
func (j *JWTService) GenerateSessionToken(user *generated.User, deviceID string, platform models.PlatformType) (string, time.Time, error) {
	now := time.Now()
	expiresAt := now.Add(j.webSessionDuration)

	claims := &JWTClaims{
		UserID:      user.ID,
		Username:    user.Username,
		Role:        user.Role,
		CompanyID:   user.CompanyID,
		DeviceID:    deviceID,
		Platform:    platform,
		TokenType:   models.TokenTypeBearer,
		Permissions: j.getUserPermissions(user.Role),
		RegisteredClaims: jwt.RegisteredClaims{
			Issuer:    j.issuer,
			Subject:   user.ID,
			Audience:  jwt.ClaimStrings{string(platform)},
			ExpiresAt: jwt.NewNumericDate(expiresAt),
			NotBefore: jwt.NewNumericDate(now),
			IssuedAt:  jwt.NewNumericDate(now),
			ID:        j.generateJTI(),
		},
	}

	token, err := jwt.NewWithClaims(jwt.SigningMethodHS256, claims).SignedString(j.accessTokenSecret)
	if err != nil {
		return "", time.Time{}, fmt.Errorf("failed to generate session token: %w", err)
	}

	return token, expiresAt, nil
}

// ValidateSessionToken validates a web session token
func (j *JWTService) ValidateSessionToken(tokenString string) (*JWTClaims, error) {
	return j.ValidateAccessToken(tokenString) // Same validation logic
}

// Private helper methods

func (j *JWTService) generateJTI() string {
	bytes := make([]byte, 16)
	rand.Read(bytes)
	return base64.URLEncoding.EncodeToString(bytes)
}

func (j *JWTService) hashToken(token string) string {
	h := hmac.New(sha256.New, j.accessTokenSecret)
	h.Write([]byte(token))
	return hex.EncodeToString(h.Sum(nil))
}

func (j *JWTService) revokeTokensByRefreshHash(refreshHash string) {
	now := time.Now()
	j.db.Model(&models.JWTToken{}).
		Where("refresh_hash = ?", refreshHash).
		Updates(map[string]interface{}{
			"is_revoked": true,
			"revoked_at": &now,
		})
}

func (j *JWTService) getUserPermissions(role generated.UserRole) []string {
	permissions := make([]string, 0)

	switch role {
	case generated.UserRoleSuperAdmin:
		permissions = []string{"*"} // All permissions
	case generated.UserRoleCompanyAdmin:
		permissions = []string{
			"company:read", "company:write", "users:read", "users:write",
			"estates:read", "estates:write", "harvest:read", "reports:read",
		}
	case generated.UserRoleAreaManager:
		permissions = []string{
			"company:read", "estates:read", "harvest:read", "reports:read",
			"gatecheck:read", "monitoring:read",
		}
	case generated.UserRoleManager:
		permissions = []string{
			"estates:read", "harvest:read", "reports:read",
			"gatecheck:read", "monitoring:read",
		}
	case generated.UserRoleAsisten:
		permissions = []string{
			"harvest:read", "harvest:approve", "harvest:reject",
			"estates:read", "reports:read",
		}
	case generated.UserRoleMandor:
		permissions = []string{
			"harvest:create", "harvest:read", "estates:read",
		}
	case generated.UserRoleSatpam:
		permissions = []string{
			"gatecheck:create", "gatecheck:read", "gatecheck:approve",
			"estates:read",
		}
	}

	return permissions
}

// Helper function to create string pointer
func stringPtr(s string) *string {
	return &s
}
