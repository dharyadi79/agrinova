package services

import (
	"context"
	"fmt"
	"strings"
	"time"

	"agrinovagraphql/server/internal/auth/models"
	"agrinovagraphql/server/internal/graphql/generated"
	masterServices "agrinovagraphql/server/internal/master/services"
	masterModels "agrinovagraphql/server/internal/master/models"

	"gorm.io/gorm"
)

// MobileAuthService handles mobile-specific authentication with offline capabilities
type MobileAuthService struct {
	db                     *gorm.DB
	jwtService            *JWTService
	userService           *UserService
	passwordService       *PasswordService
	deviceService         *DeviceService
	securityLoggingService *SecurityLoggingService
	masterService         masterServices.MasterService
}

// NewMobileAuthService creates a new mobile authentication service
func NewMobileAuthService(
	db *gorm.DB,
	jwtService *JWTService,
	userService *UserService,
	passwordService *PasswordService,
	deviceService *DeviceService,
	securityLoggingService *SecurityLoggingService,
	masterService masterServices.MasterService,
) *MobileAuthService {
	return &MobileAuthService{
		db:                     db,
		jwtService:            jwtService,
		userService:           userService,
		passwordService:       passwordService,
		deviceService:         deviceService,
		securityLoggingService: securityLoggingService,
		masterService:         masterService,
	}
}

// MobileLoginRequest represents mobile authentication request
type MobileLoginRequest struct {
	Identifier        string                      `json:"identifier"`
	Password          string                      `json:"password"`
	Platform          generated.PlatformType     `json:"platform"`
	DeviceID          *string                     `json:"device_id,omitempty"`
	DeviceFingerprint *string                     `json:"device_fingerprint,omitempty"`
	DeviceInfo        *generated.DeviceInfoInput `json:"device_info,omitempty"`
	RememberDevice    bool                        `json:"remember_device"`
	BiometricHash     *string                     `json:"biometric_hash,omitempty"`
}

// MobileAuthResponse represents mobile authentication response
type MobileAuthResponse struct {
	AccessToken      string                     `json:"access_token"`
	RefreshToken     string                     `json:"refresh_token"`
	OfflineToken     string                     `json:"offline_token"`
	TokenType        string                     `json:"token_type"`
	ExpiresIn        int32                      `json:"expires_in"`
	ExpiresAt        time.Time                  `json:"expires_at"`
	RefreshExpiresAt *time.Time                 `json:"refresh_expires_at,omitempty"`
	OfflineExpiresAt *time.Time                 `json:"offline_expires_at,omitempty"`
	User             *generated.User            `json:"user"`
	Assignments      *generated.UserAssignments `json:"assignments,omitempty"`
	DeviceBinding    *models.DeviceBinding      `json:"device_binding,omitempty"`
}

// Login performs mobile authentication with enhanced security
func (s *MobileAuthService) Login(ctx context.Context, req *MobileLoginRequest) (*MobileAuthResponse, error) {
	// Log authentication attempt
	platform := models.PlatformType(req.Platform)
	deviceID := req.DeviceID
	s.securityLoggingService.LogLoginAttempt(ctx, req.Identifier, s.getClientIP(ctx), s.getUserAgent(ctx), deviceID, &platform, false, nil)

	// Find user by identifier (username or email)
	user, err := s.findUserByIdentifier(req.Identifier)
	if err != nil {
		failureReason := "user_not_found"
		s.securityLoggingService.LogLoginAttempt(ctx, req.Identifier, s.getClientIP(ctx), s.getUserAgent(ctx), deviceID, &platform, false, &failureReason)
		return nil, fmt.Errorf("invalid credentials")
	}

	// Verify password
	if err := s.verifyPassword(user.ID, req.Password); err != nil {
		failureReason := "invalid_password"
		s.securityLoggingService.LogLoginAttempt(ctx, req.Identifier, s.getClientIP(ctx), s.getUserAgent(ctx), deviceID, &platform, false, &failureReason)
		return nil, fmt.Errorf("invalid credentials")
	}

	// Check if user is active
	if !user.IsActive {
		failureReason := "user_inactive"
		s.securityLoggingService.LogLoginAttempt(ctx, req.Identifier, s.getClientIP(ctx), s.getUserAgent(ctx), deviceID, &platform, false, &failureReason)
		return nil, fmt.Errorf("user account is inactive")
	}

	// Handle device binding for mobile authentication
	deviceBinding, err := s.handleDeviceBinding(user, req)
	if err != nil {
		failureReason := "device_binding_failed"
		s.securityLoggingService.LogLoginAttempt(ctx, req.Identifier, s.getClientIP(ctx), s.getUserAgent(ctx), deviceID, &platform, false, &failureReason)
		return nil, fmt.Errorf("device authentication failed: %w", err)
	}

	// Convert platform for JWT service
	modelsPlatform := s.convertPlatformToModels(req.Platform)

	// Generate JWT token set with 30-day offline capability
	tokenSet, err := s.jwtService.GenerateTokenSet(user, deviceBinding, modelsPlatform)
	if err != nil {
		failureReason := "token_generation_failed"
		s.securityLoggingService.LogLoginAttempt(ctx, req.Identifier, s.getClientIP(ctx), s.getUserAgent(ctx), deviceID, &platform, false, &failureReason)
		return nil, fmt.Errorf("failed to generate tokens: %w", err)
	}

	// Build user assignments based on role
	assignments, err := s.buildUserAssignments(ctx, user)
	if err != nil {
		// Don't fail auth for assignment errors, just log
		s.securityLoggingService.LogSuspiciousActivity(ctx, "assignment_build_failed", fmt.Sprintf("Failed to build assignments for user %s: %v", req.Identifier, err), "medium")
	}

	// Log successful authentication
	s.securityLoggingService.LogLoginAttempt(ctx, req.Identifier, s.getClientIP(ctx), s.getUserAgent(ctx), deviceID, &platform, true, nil)

	// Convert to GraphQL user format
	gqlUser := s.convertUserToGraphQL(user)

	return &MobileAuthResponse{
		AccessToken:      tokenSet.AccessToken,
		RefreshToken:     tokenSet.RefreshToken,
		OfflineToken:     tokenSet.OfflineToken,
		TokenType:        tokenSet.TokenType,
		ExpiresIn:        int32(tokenSet.ExpiresIn),
		ExpiresAt:        tokenSet.ExpiresAt,
		RefreshExpiresAt: tokenSet.RefreshExpiresAt,
		OfflineExpiresAt: tokenSet.OfflineExpiresAt,
		User:             gqlUser,
		Assignments:      assignments,
		DeviceBinding:    deviceBinding,
	}, nil
}

// SimplifiedMobileLogin provides basic mobile authentication without device binding
func (s *MobileAuthService) SimplifiedMobileLogin(ctx context.Context, input generated.MobileLoginInput) (*generated.AuthPayload, error) {
	// Log authentication attempt
	platform := models.PlatformType(input.Platform)
	s.securityLoggingService.LogLoginAttempt(ctx, input.Identifier, s.getClientIP(ctx), s.getUserAgent(ctx), nil, &platform, false, nil)

	// Find user by identifier
	user, err := s.findUserByIdentifier(input.Identifier)
	if err != nil {
		failureReason := "user_not_found"
		s.securityLoggingService.LogLoginAttempt(ctx, input.Identifier, s.getClientIP(ctx), s.getUserAgent(ctx), nil, &platform, false, &failureReason)
		return nil, fmt.Errorf("invalid credentials")
	}

	// Verify password
	if err := s.verifyPassword(user.ID, input.Password); err != nil {
		failureReason := "invalid_password"
		s.securityLoggingService.LogLoginAttempt(ctx, input.Identifier, s.getClientIP(ctx), s.getUserAgent(ctx), nil, &platform, false, &failureReason)
		return nil, fmt.Errorf("invalid credentials")
	}

	// Check if user is active
	if !user.IsActive {
		failureReason := "user_inactive"
		s.securityLoggingService.LogLoginAttempt(ctx, input.Identifier, s.getClientIP(ctx), s.getUserAgent(ctx), nil, &platform, false, &failureReason)
		return nil, fmt.Errorf("user account is inactive")
	}

	// Auto-generate device info for simplified flow
	deviceBinding := s.createAutoDeviceBinding(user, input.Platform)

	// Convert platform for JWT service
	modelsPlatform := s.convertPlatformToModels(input.Platform)

	// Generate token set
	tokenSet, err := s.jwtService.GenerateTokenSet(user, deviceBinding, modelsPlatform)
	if err != nil {
		failureReason := "token_generation_failed"
		s.securityLoggingService.LogLoginAttempt(ctx, input.Identifier, s.getClientIP(ctx), s.getUserAgent(ctx), nil, &platform, false, &failureReason)
		return nil, fmt.Errorf("failed to generate tokens: %w", err)
	}

	// Build assignments
	assignments, err := s.buildUserAssignments(ctx, user)
	if err != nil {
		s.securityLoggingService.LogSuspiciousActivity(ctx, "assignment_build_failed", fmt.Sprintf("Failed to build assignments for user %s: %v", input.Identifier, err), "medium")
	}

	// Log successful authentication
	s.securityLoggingService.LogLoginAttempt(ctx, input.Identifier, s.getClientIP(ctx), s.getUserAgent(ctx), nil, &platform, true, nil)

	// Convert to GraphQL format
	gqlUser := s.convertUserToGraphQL(user)

	return &generated.AuthPayload{
		AccessToken:      tokenSet.AccessToken,
		RefreshToken:     tokenSet.RefreshToken,
		OfflineToken:     &tokenSet.OfflineToken,
		TokenType:        tokenSet.TokenType,
		ExpiresIn:        int32(tokenSet.ExpiresIn),
		ExpiresAt:        tokenSet.ExpiresAt,
		RefreshExpiresAt: tokenSet.RefreshExpiresAt,
		OfflineExpiresAt: tokenSet.OfflineExpiresAt,
		User:             gqlUser,
		Assignments:      assignments,
	}, nil
}

// RefreshMobileToken refreshes mobile tokens
func (s *MobileAuthService) RefreshMobileToken(ctx context.Context, input generated.RefreshTokenInput) (*generated.AuthPayload, error) {
	deviceID := ""
	fingerprint := ""
	if input.DeviceID != nil {
		deviceID = *input.DeviceID
	}
	if input.DeviceFingerprint != nil {
		fingerprint = *input.DeviceFingerprint
	}

	// Use JWT service to refresh tokens
	tokenSet, err := s.jwtService.RefreshTokens(input.RefreshToken, deviceID, fingerprint)
	if err != nil {
		return nil, fmt.Errorf("mobile token refresh failed: %w", err)
	}

	// Get user from token claims
	claims, err := s.jwtService.ValidateRefreshToken(input.RefreshToken, deviceID)
	if err != nil {
		return nil, fmt.Errorf("invalid refresh token: %w", err)
	}

	// Get user details
	var user generated.User
	if err := s.db.Preload("Company").First(&user, "id = ?", claims.UserID).Error; err != nil {
		return nil, fmt.Errorf("failed to get user: %w", err)
	}

	// Build assignments
	assignments, _ := s.buildUserAssignments(ctx, &user)

	return &generated.AuthPayload{
		AccessToken:      tokenSet.AccessToken,
		RefreshToken:     tokenSet.RefreshToken,
		OfflineToken:     &tokenSet.OfflineToken,
		TokenType:        tokenSet.TokenType,
		ExpiresIn:        int32(tokenSet.ExpiresIn),
		ExpiresAt:        tokenSet.ExpiresAt,
		RefreshExpiresAt: tokenSet.RefreshExpiresAt,
		OfflineExpiresAt: tokenSet.OfflineExpiresAt,
		User:             s.convertUserToGraphQL(&user),
		Assignments:      assignments,
	}, nil
}

// ValidateOfflineAccess validates offline token for mobile apps
func (s *MobileAuthService) ValidateOfflineAccess(ctx context.Context, offlineToken, deviceID, fingerprint string) (*generated.User, error) {
	claims, err := s.jwtService.ValidateOfflineToken(offlineToken, deviceID, fingerprint)
	if err != nil {
		return nil, fmt.Errorf("offline token validation failed: %w", err)
	}

	var user generated.User
	if err := s.db.Preload("Company").First(&user, "id = ?", claims.UserID).Error; err != nil {
		return nil, fmt.Errorf("user not found: %w", err)
	}

	return s.convertUserToGraphQL(&user), nil
}

// Private helper methods

func (s *MobileAuthService) findUserByIdentifier(identifier string) (*generated.User, error) {
	var user generated.User
	var query *gorm.DB

	if strings.Contains(identifier, "@") {
		query = s.db.Where("email = ?", identifier)
	} else {
		query = s.db.Where("username = ?", identifier)
	}

	if err := query.Preload("Company").First(&user).Error; err != nil {
		if err == gorm.ErrRecordNotFound {
			return nil, fmt.Errorf("user not found")
		}
		return nil, fmt.Errorf("database error: %w", err)
	}

	return &user, nil
}

func (s *MobileAuthService) verifyPassword(userID, password string) error {
	var userWithPassword struct {
		ID           string `gorm:"column:id"`
		PasswordHash string `gorm:"column:password"`
	}

	if err := s.db.Table("users").Select("id, password").Where("id = ?", userID).First(&userWithPassword).Error; err != nil {
		return fmt.Errorf("failed to retrieve password hash: %w", err)
	}

	isValid, err := s.passwordService.VerifyPassword(password, userWithPassword.PasswordHash)
	if err != nil || !isValid {
		return fmt.Errorf("password verification failed")
	}

	return nil
}

func (s *MobileAuthService) handleDeviceBinding(user *generated.User, req *MobileLoginRequest) (*models.DeviceBinding, error) {
	// If no device info provided, create auto-generated binding
	if req.DeviceID == nil || req.DeviceFingerprint == nil {
		return s.createAutoDeviceBinding(user, req.Platform), nil
	}

	// Create device registration request
	deviceReq := &DeviceRegistrationRequest{
		DeviceID:          *req.DeviceID,
		DeviceFingerprint: *req.DeviceFingerprint,
		Platform:          s.convertPlatformToModels(req.Platform),
		RememberDevice:    req.RememberDevice,
	}

	if req.DeviceInfo != nil {
		deviceReq.DeviceInfo = models.DeviceInfo{
			Model:      req.DeviceInfo.Model,
			OSVersion:  mobileStringValue(&req.DeviceInfo.OsVersion),
			AppVersion: mobileStringValue(&req.DeviceInfo.AppVersion),
			DeviceName: mobileStringValue(req.DeviceInfo.DeviceName),
		}
	}

	if req.BiometricHash != nil {
		deviceReq.BiometricHash = req.BiometricHash
	}

	// Register or update device
	deviceResult, err := s.deviceService.RegisterOrUpdateDevice(user.ID, deviceReq)
	if err != nil {
		return nil, fmt.Errorf("device registration failed: %w", err)
	}

	// Auto-authorize for mobile platforms if device is remember
	if req.RememberDevice && deviceResult.DeviceBinding != nil {
		deviceResult.DeviceBinding.IsAuthorized = true
		deviceResult.DeviceBinding.IsTrusted = true
	}

	return deviceResult.DeviceBinding, nil
}

func (s *MobileAuthService) createAutoDeviceBinding(user *generated.User, platform generated.PlatformType) *models.DeviceBinding {
	deviceID := fmt.Sprintf("auto-%s-%s-%d", platform, user.ID[:8], time.Now().Unix())
	fingerprint := fmt.Sprintf("mobile-%s-%s", platform, user.Username)

	return &models.DeviceBinding{
		UserID:            user.ID,
		DeviceID:          deviceID,
		DeviceFingerprint: fingerprint,
		Platform:          s.convertPlatformToModels(platform),
		IsAuthorized:      true,
		IsTrusted:         true,
		LastSeenAt:        time.Now(),
		CreatedAt:         time.Now(),
		UpdatedAt:         time.Now(),
		DeviceInfo: models.DeviceInfo{
			Model:      fmt.Sprintf("Mobile-%s", platform),
			OSVersion:  "auto",
			AppVersion: "mobile-auto",
			DeviceName: fmt.Sprintf("%s Mobile Device", user.Nama),
		},
	}
}

func (s *MobileAuthService) buildUserAssignments(ctx context.Context, user *generated.User) (*generated.UserAssignments, error) {
	assignments := &generated.UserAssignments{
		Companies: []*generated.Company{},
		Estates:   []*generated.Estate{},
		Divisions: []*generated.Division{},
	}

	// Add user's company if available
	if user.Company != nil {
		assignments.Companies = []*generated.Company{user.Company}
	}

	// Role-based assignment loading
	switch user.Role {
	case generated.UserRoleSatpam:
		// SATPAM only needs company assignments for gate check operations
		return assignments, nil

	case generated.UserRoleMandor:
		// MANDOR needs company → estate → division hierarchy for harvest operations
		if userAssignments, err := s.masterService.GetUserAssignments(ctx, user.ID); err == nil {
			assignments.Estates = s.convertEstatesToGraphQL(userAssignments.Estates)
			assignments.Divisions = s.convertDivisionsToGraphQL(userAssignments.Divisions)
		}

	case generated.UserRoleAsisten:
		// ASISTEN needs division assignments for approval operations
		if userAssignments, err := s.masterService.GetUserAssignments(ctx, user.ID); err == nil {
			assignments.Estates = s.convertEstatesToGraphQL(userAssignments.Estates)
			assignments.Divisions = s.convertDivisionsToGraphQL(userAssignments.Divisions)
		}

	case generated.UserRoleManager:
		// MANAGER needs estate assignments for multi-estate monitoring
		if userAssignments, err := s.masterService.GetUserAssignments(ctx, user.ID); err == nil {
			assignments.Estates = s.convertEstatesToGraphQL(userAssignments.Estates)
		}

	case generated.UserRoleAreaManager:
		// AREA MANAGER needs multi-company assignments
		if userAssignments, err := s.masterService.GetUserAssignments(ctx, user.ID); err == nil {
			assignments.Companies = s.convertGeneratedCompaniesToPointers(userAssignments.Companies)
			assignments.Estates = s.convertEstatesToGraphQL(userAssignments.Estates)
		}

	case generated.UserRoleSuperAdmin:
		// SUPER ADMIN gets all system data
		if companies, err := s.masterService.GetCompanies(ctx, nil, user.ID); err == nil {
			assignments.Companies = s.convertCompaniesToGraphQL(companies)
		}
		if userAssignments, err := s.masterService.GetUserAssignments(ctx, user.ID); err == nil {
			assignments.Estates = s.convertEstatesToGraphQL(userAssignments.Estates)
			assignments.Divisions = s.convertDivisionsToGraphQL(userAssignments.Divisions)
		}

	case generated.UserRoleCompanyAdmin:
		// COMPANY ADMIN gets full company hierarchy
		if userAssignments, err := s.masterService.GetUserAssignments(ctx, user.ID); err == nil {
			assignments.Estates = s.convertEstatesToGraphQL(userAssignments.Estates)
			assignments.Divisions = s.convertDivisionsToGraphQL(userAssignments.Divisions)
		}
	}

	return assignments, nil
}

func (s *MobileAuthService) convertUserToGraphQL(user *generated.User) *generated.User {
	var email, noTelpon *string
	if user.Email != nil && *user.Email != "" {
		email = user.Email
	}
	if user.NoTelpon != nil && *user.NoTelpon != "" {
		noTelpon = user.NoTelpon
	}

	return &generated.User{
		ID:        user.ID,
		Username:  user.Username,
		Nama:      user.Nama,
		Email:     email,
		NoTelpon:  noTelpon,
		Role:      user.Role,
		CompanyID: user.CompanyID,
		Company:   user.Company,
		IsActive:  user.IsActive,
		CreatedAt: user.CreatedAt,
		UpdatedAt: user.UpdatedAt,
	}
}

func (s *MobileAuthService) convertPlatformToModels(platform generated.PlatformType) models.PlatformType {
	switch platform {
	case generated.PlatformTypeAndroid:
		return models.PlatformAndroid
	case generated.PlatformTypeIos:
		return models.PlatformIOS
	default:
		return models.PlatformWeb
	}
}

// Helper conversion methods (reusing from auth_service.go)
func (s *MobileAuthService) convertCompaniesToGraphQL(companies []*masterModels.Company) []*generated.Company {
	result := make([]*generated.Company, 0, len(companies))
	for _, company := range companies {
		if company != nil {
			result = append(result, &generated.Company{
				ID:   company.ID,
				Nama: company.Nama,
				// Add other fields as needed
			})
		}
	}
	return result
}

func (s *MobileAuthService) convertEstatesToGraphQL(estates []generated.Estate) []*generated.Estate {
	result := make([]*generated.Estate, len(estates))
	for i, estate := range estates {
		result[i] = &estate
	}
	return result
}

func (s *MobileAuthService) convertDivisionsToGraphQL(divisions []generated.Division) []*generated.Division {
	result := make([]*generated.Division, len(divisions))
	for i, division := range divisions {
		result[i] = &division
	}
	return result
}

func (s *MobileAuthService) convertGeneratedCompaniesToPointers(companies []generated.Company) []*generated.Company {
	result := make([]*generated.Company, len(companies))
	for i, company := range companies {
		result[i] = &company
	}
	return result
}

// Helper methods for context extraction
func (s *MobileAuthService) getClientIP(ctx context.Context) string {
	if ip := ctx.Value("client_ip"); ip != nil {
		return ip.(string)
	}
	return "unknown"
}

func (s *MobileAuthService) getUserAgent(ctx context.Context) string {
	if ua := ctx.Value("user_agent"); ua != nil {
		return ua.(string)
	}
	return "unknown"
}

// Helper function to safely get string value from pointer (reuse from auth_service.go)
func mobileStringValue(s *string) string {
	if s == nil {
		return ""
	}
	return *s
}