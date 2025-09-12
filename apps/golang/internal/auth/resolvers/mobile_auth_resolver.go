package resolvers

import (
	"context"
	"fmt"
	"time"

	authServices "agrinovagraphql/server/internal/auth/services"
	"agrinovagraphql/server/internal/graphql/generated"
)

// MobileAuthResolver handles mobile-specific authentication GraphQL operations
type MobileAuthResolver struct {
	mobileAuthService      *authServices.MobileAuthService
	jwtService            *authServices.JWTService
	securityLoggingService *authServices.SecurityLoggingService
	rateLimitService      *authServices.RateLimitService
}

// NewMobileAuthResolver creates a new mobile auth resolver
func NewMobileAuthResolver(
	mobileAuthService *authServices.MobileAuthService,
	jwtService *authServices.JWTService,
	securityLoggingService *authServices.SecurityLoggingService,
	rateLimitService *authServices.RateLimitService,
) *MobileAuthResolver {
	return &MobileAuthResolver{
		mobileAuthService:      mobileAuthService,
		jwtService:            jwtService,
		securityLoggingService: securityLoggingService,
		rateLimitService:      rateLimitService,
	}
}

// MobileLogin handles simplified mobile authentication with auto role detection
func (r *MobileAuthResolver) MobileLogin(ctx context.Context, input generated.MobileLoginInput) (*generated.AuthPayload, error) {
	// Perform mobile authentication (handles its own security logging)
	authPayload, err := r.mobileAuthService.SimplifiedMobileLogin(ctx, input)
	if err != nil {
		return nil, err
	}

	return authPayload, nil
}


// MobileRefreshToken handles mobile token refresh
func (r *MobileAuthResolver) MobileRefreshToken(ctx context.Context, input generated.RefreshTokenInput) (*generated.AuthPayload, error) {
	// Perform token refresh (handles its own security logging)
	authPayload, err := r.mobileAuthService.RefreshMobileToken(ctx, input)
	if err != nil {
		return nil, fmt.Errorf("mobile token refresh failed: %w", err)
	}

	return authPayload, nil
}

// ValidateMobileOfflineAccess validates offline token for mobile applications
func (r *MobileAuthResolver) ValidateMobileOfflineAccess(ctx context.Context, offlineToken, deviceID, fingerprint string) (*generated.User, error) {
	// Validate offline token (handles its own security logging)
	user, err := r.mobileAuthService.ValidateOfflineAccess(ctx, offlineToken, deviceID, fingerprint)
	if err != nil {
		return nil, fmt.Errorf("offline access validation failed: %w", err)
	}

	return user, nil
}

// MobileLogout handles mobile logout with token revocation
func (r *MobileAuthResolver) MobileLogout(ctx context.Context, deviceID string) (bool, error) {
	// Extract user ID from context
	userID := r.getUserIDFromContext(ctx)
	if userID == "" {
		return false, fmt.Errorf("authentication required")
	}

	// Revoke device tokens
	if err := r.jwtService.RevokeDeviceTokens(userID, deviceID); err != nil {
		return false, fmt.Errorf("failed to logout mobile device: %w", err)
	}

	return true, nil
}

// MobileLogoutAllDevices handles logout from all mobile devices
func (r *MobileAuthResolver) MobileLogoutAllDevices(ctx context.Context) (bool, error) {
	// Extract user ID from context
	userID := r.getUserIDFromContext(ctx)
	if userID == "" {
		return false, fmt.Errorf("authentication required")
	}

	// Revoke all user tokens
	if err := r.jwtService.RevokeAllUserTokens(userID); err != nil {
		return false, fmt.Errorf("failed to logout all mobile devices: %w", err)
	}

	return true, nil
}

// GetMobileUserProfile returns mobile-optimized user profile
func (r *MobileAuthResolver) GetMobileUserProfile(ctx context.Context) (*generated.User, error) {
	// Extract user ID from context (JWT-based authentication)
	userID := r.getUserIDFromContext(ctx)
	if userID == "" {
		return nil, fmt.Errorf("mobile authentication required")
	}

	// Validate current JWT token
	token := r.getTokenFromContext(ctx)
	if token == "" {
		return nil, fmt.Errorf("mobile token required")
	}

	// Validate token
	claims, err := r.jwtService.ValidateAccessToken(token)
	if err != nil {
		return nil, fmt.Errorf("invalid mobile token: %w", err)
	}

	// Get user by offline validation (preferred for mobile)
	user, err := r.mobileAuthService.ValidateOfflineAccess(ctx, token, claims.DeviceID, claims.Fingerprint)
	if err != nil {
		// Fallback to regular user lookup if offline validation fails
		return nil, fmt.Errorf("failed to get mobile user profile: %w", err)
	}

	return user, nil
}

// CheckMobileAuthStatus checks authentication status for mobile app
func (r *MobileAuthResolver) CheckMobileAuthStatus(ctx context.Context) (*MobileAuthStatus, error) {
	token := r.getTokenFromContext(ctx)
	if token == "" {
		return &MobileAuthStatus{
			IsAuthenticated: false,
			TokenValid:      false,
			RequiresRefresh: true,
		}, nil
	}

	// Validate token
	claims, err := r.jwtService.ValidateAccessToken(token)
	if err != nil {
		return &MobileAuthStatus{
			IsAuthenticated: false,
			TokenValid:      false,
			RequiresRefresh: true,
			Error:           err.Error(),
		}, nil
	}

	// Check if token is close to expiry (refresh needed in next 5 minutes)
	requiresRefresh := claims.ExpiresAt.Time.Before(time.Now().Add(5 * time.Minute))

	return &MobileAuthStatus{
		IsAuthenticated: true,
		TokenValid:      true,
		RequiresRefresh: requiresRefresh,
		UserID:          claims.UserID,
		DeviceID:        claims.DeviceID,
		Platform:        string(claims.Platform),
		ExpiresAt:       &claims.ExpiresAt.Time,
	}, nil
}

// MobileAuthStatus represents the authentication status for mobile apps
type MobileAuthStatus struct {
	IsAuthenticated bool       `json:"is_authenticated"`
	TokenValid      bool       `json:"token_valid"`
	RequiresRefresh bool       `json:"requires_refresh"`
	UserID          string     `json:"user_id,omitempty"`
	DeviceID        string     `json:"device_id,omitempty"`
	Platform        string     `json:"platform,omitempty"`
	ExpiresAt       *time.Time `json:"expires_at,omitempty"`
	Error           string     `json:"error,omitempty"`
}

// Private helper methods

func (r *MobileAuthResolver) getClientIP(ctx context.Context) string {
	// Extract client IP from context (set by middleware)
	if ip := ctx.Value("client_ip"); ip != nil {
		return ip.(string)
	}
	return "unknown"
}

func (r *MobileAuthResolver) getUserIDFromContext(ctx context.Context) string {
	// Extract user ID from JWT context
	if userID := ctx.Value("user_id"); userID != nil {
		return userID.(string)
	}
	return ""
}

func (r *MobileAuthResolver) getTokenFromContext(ctx context.Context) string {
	// Extract token from context
	if token := ctx.Value("auth_token"); token != nil {
		return token.(string)
	}
	return ""
}