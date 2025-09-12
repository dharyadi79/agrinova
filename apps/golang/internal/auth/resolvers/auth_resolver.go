package resolvers

import (
	"context"
	"fmt"
	
	authServices "agrinovagraphql/server/internal/auth/services"
	"agrinovagraphql/server/internal/graphql/generated"
)

// AuthResolver handles authentication GraphQL operations
type AuthResolver struct {
	authService            *authServices.AuthService
	webAuthResolver        *WebAuthResolver
	jwtService            *authServices.JWTService
	cookieService         *authServices.CookieService
	userService           *authServices.UserService
	passwordService       *authServices.PasswordService
	deviceService         *authServices.DeviceService
	platformService       *authServices.PlatformDetectionService
	rateLimitService      *authServices.RateLimitService
	securityLoggingService *authServices.SecurityLoggingService
}

// NewAuthResolver creates a new auth resolver
func NewAuthResolver(
	authService *authServices.AuthService,
	webAuthResolver *WebAuthResolver,
	jwtService *authServices.JWTService,
	cookieService *authServices.CookieService,
	userService *authServices.UserService,
	passwordService *authServices.PasswordService,
	deviceService *authServices.DeviceService,
	platformService *authServices.PlatformDetectionService,
	rateLimitService *authServices.RateLimitService,
	securityLoggingService *authServices.SecurityLoggingService,
) *AuthResolver {
	return &AuthResolver{
		authService:            authService,
		webAuthResolver:        webAuthResolver,
		jwtService:            jwtService,
		cookieService:         cookieService,
		userService:           userService,
		passwordService:       passwordService,
		deviceService:         deviceService,
		platformService:       platformService,
		rateLimitService:      rateLimitService,
		securityLoggingService: securityLoggingService,
	}
}

// WebLogin handles web authentication with cookie-based session management
func (r *AuthResolver) WebLogin(ctx context.Context, input generated.WebLoginInput) (*generated.WebLoginPayload, error) {
	return r.webAuthResolver.WebLogin(ctx, input)
}


// MobileLogin handles simplified mobile authentication with auto role detection
func (r *AuthResolver) MobileLogin(ctx context.Context, input generated.MobileLoginInput) (*generated.AuthPayload, error) {
	return r.authService.MobileLogin(ctx, input)
}

// RefreshToken handles token refresh using standard AuthPayload
func (r *AuthResolver) RefreshToken(ctx context.Context, input generated.RefreshTokenInput) (*generated.AuthPayload, error) {
	return r.authService.RefreshToken(ctx, input)
}


// Logout handles user logout
func (r *AuthResolver) Logout(ctx context.Context) (bool, error) {
	// Extract token from context
	token := ctx.Value("auth_token")
	if token == nil {
		return false, fmt.Errorf("no token found")
	}
	return r.authService.Logout(ctx, token.(string))
}

// LogoutAllDevices handles logout from all devices
func (r *AuthResolver) LogoutAllDevices(ctx context.Context) (bool, error) {
	// Extract user ID from context
	userID := ctx.Value("user_id")
	if userID == nil {
		return false, fmt.Errorf("authentication required")
	}
	return r.authService.LogoutAllDevices(ctx, userID.(string))
}

// ChangePassword handles password change
func (r *AuthResolver) ChangePassword(ctx context.Context, input generated.ChangePasswordInput) (bool, error) {
	// Extract user ID from context
	userID := ctx.Value("user_id")
	if userID == nil {
		return false, fmt.Errorf("authentication required")
	}
	return r.authService.ChangePassword(ctx, userID.(string), input)
}

// BindDevice handles device binding
func (r *AuthResolver) BindDevice(ctx context.Context, input generated.DeviceBindInput) (*generated.DeviceResponse, error) {
	// Extract user ID from context
	userID := ctx.Value("user_id")
	if userID == nil {
		return nil, fmt.Errorf("authentication required")
	}
	return r.authService.BindDevice(ctx, userID.(string), input)
}

// UnbindDevice handles device unbinding
func (r *AuthResolver) UnbindDevice(ctx context.Context, deviceID string) (bool, error) {
	// Extract user ID from context
	userID := ctx.Value("user_id")
	if userID == nil {
		return false, fmt.Errorf("authentication required")
	}
	return r.authService.UnbindDevice(ctx, userID.(string), deviceID)
}

// Me returns current authenticated user
func (r *AuthResolver) Me(ctx context.Context) (*generated.User, error) {
	// Try web authentication first (cookie-based)
	user, err := r.webAuthResolver.Me(ctx)
	if err == nil {
		return user, nil
	}

	// Fall back to JWT authentication
	userID := ctx.Value("user_id")
	if userID == nil {
		return nil, fmt.Errorf("authentication required")
	}
	return r.authService.GetMe(ctx, userID.(string))
}

// CurrentUser returns current user with full company context
func (r *AuthResolver) CurrentUser(ctx context.Context) (*generated.WebLoginPayload, error) {
	return r.webAuthResolver.CurrentUser(ctx)
}

// MyDevices returns current user's devices
func (r *AuthResolver) MyDevices(ctx context.Context) ([]*generated.Device, error) {
	// Extract user ID from context
	userID := ctx.Value("user_id")
	if userID == nil {
		return nil, fmt.Errorf("authentication required")
	}
	return r.authService.GetMyDevices(ctx, userID.(string))
}

// Users returns all users (admin only)
func (r *AuthResolver) Users(ctx context.Context) ([]*generated.User, error) {
	// TODO: Implement get all users logic
	panic("not implemented")
}

// User returns a specific user by ID
func (r *AuthResolver) User(ctx context.Context, id string) (*generated.User, error) {
	// TODO: Implement get user by ID logic
	panic("not implemented")
}

// CreateUser creates a new user
func (r *AuthResolver) CreateUser(ctx context.Context, input generated.CreateUserInput) (*generated.User, error) {
	return r.authService.CreateUser(ctx, input)
}

// UpdateUser updates an existing user
func (r *AuthResolver) UpdateUser(ctx context.Context, input generated.UpdateUserInput) (*generated.User, error) {
	// TODO: Implement update user logic
	panic("not implemented")
}

// DeleteUser deletes a user
func (r *AuthResolver) DeleteUser(ctx context.Context, id string) (bool, error) {
	// TODO: Implement delete user logic
	panic("not implemented")
}