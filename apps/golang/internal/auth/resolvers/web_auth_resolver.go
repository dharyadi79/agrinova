package resolvers

import (
	"context"
	"fmt"
	"net/http"

	authServices "agrinovagraphql/server/internal/auth/services"
	"agrinovagraphql/server/internal/graphql/generated"
)

// WebAuthResolver handles web-specific GraphQL authentication operations
type WebAuthResolver struct {
	webAuthService         *authServices.WebAuthService
	authService           *authServices.AuthService
	cookieService         *authServices.CookieService
	passwordService       *authServices.PasswordService
	userService           *authServices.UserService
	securityLoggingService *authServices.SecurityLoggingService
}

// NewWebAuthResolver creates a new web auth resolver
func NewWebAuthResolver(
	webAuthService *authServices.WebAuthService,
	authService *authServices.AuthService,
	cookieService *authServices.CookieService,
	passwordService *authServices.PasswordService,
	userService *authServices.UserService,
	securityLoggingService *authServices.SecurityLoggingService,
) *WebAuthResolver {
	return &WebAuthResolver{
		webAuthService:         webAuthService,
		authService:           authService,
		cookieService:         cookieService,
		passwordService:       passwordService,
		userService:           userService,
		securityLoggingService: securityLoggingService,
	}
}

// WebLogin handles web authentication with cookie-based session management
func (r *WebAuthResolver) WebLogin(ctx context.Context, input generated.WebLoginInput) (*generated.WebLoginPayload, error) {
	// Extract HTTP context
	httpCtx := ctx.Value("http")
	if httpCtx == nil {
		return nil, fmt.Errorf("HTTP context not found")
	}

	httpContext, ok := httpCtx.(map[string]interface{})
	if !ok {
		return nil, fmt.Errorf("invalid HTTP context type")
	}

	// Extract ResponseWriter and Request
	w, ok := httpContext["response"].(http.ResponseWriter)
	if !ok {
		return nil, fmt.Errorf("ResponseWriter not found in context")
	}

	req, ok := httpContext["request"].(*http.Request)
	if !ok {
		return nil, fmt.Errorf("Request not found in context")
	}

	// Validate input
	if input.Identifier == "" {
		return &generated.WebLoginPayload{
			Success: false,
			Message: "Username or email is required",
		}, nil
	}

	if input.Password == "" {
		return &generated.WebLoginPayload{
			Success: false,
			Message: "Password is required",
		}, nil
	}

	// Validate identifier format
	_, err := r.webAuthService.ValidateIdentifier(input.Identifier)
	if err != nil {
		return &generated.WebLoginPayload{
			Success: false,
			Message: "Invalid username or email format",
		}, nil
	}

	// Perform web login with cookie management
	result, err := r.webAuthService.WebLogin(ctx, input, w, req)
	if err != nil {
		// Log security event for failed login
		go func() {
			r.securityLoggingService.LogSecurityEvent(ctx, authServices.EventLoginFailure, authServices.SeverityError, map[string]interface{}{
				"identifier": input.Identifier,
				"error":      err.Error(),
				"ip_address": r.getClientIP(req),
				"user_agent": req.Header.Get("User-Agent"),
			})
		}()
		
		return nil, fmt.Errorf("authentication failed: %w", err)
	}

	// Log successful login
	if result.Success {
		go func() {
			r.securityLoggingService.LogSecurityEvent(ctx, authServices.EventLoginSuccess, authServices.SeverityInfo, map[string]interface{}{
				"user_id":    result.User.ID,
				"username":   result.User.Username,
				"role":       result.User.Role,
				"session_id": result.SessionID,
				"ip_address": r.getClientIP(req),
				"user_agent": req.Header.Get("User-Agent"),
			})
		}()
	}

	return result, nil
}

// Me returns current authenticated user from session
func (r *WebAuthResolver) Me(ctx context.Context) (*generated.User, error) {
	// Extract HTTP context
	httpCtx := ctx.Value("http")
	if httpCtx == nil {
		return nil, fmt.Errorf("HTTP context not found")
	}

	httpContext, ok := httpCtx.(map[string]interface{})
	if !ok {
		return nil, fmt.Errorf("invalid HTTP context type")
	}

	req, ok := httpContext["request"].(*http.Request)
	if !ok {
		return nil, fmt.Errorf("Request not found in context")
	}

	// Validate web session
	user, _, err := r.webAuthService.ValidateWebSession(ctx, req)
	if err != nil {
		return nil, fmt.Errorf("session validation failed: %w", err)
	}

	return user, nil
}

// CurrentUser returns current user with full company context
func (r *WebAuthResolver) CurrentUser(ctx context.Context) (*generated.WebLoginPayload, error) {
	// Extract HTTP context
	httpCtx := ctx.Value("http")
	if httpCtx == nil {
		return nil, fmt.Errorf("HTTP context not found")
	}

	httpContext, ok := httpCtx.(map[string]interface{})
	if !ok {
		return nil, fmt.Errorf("invalid HTTP context type")
	}

	req, ok := httpContext["request"].(*http.Request)
	if !ok {
		return nil, fmt.Errorf("Request not found in context")
	}

	// Get current user with company context
	result, err := r.webAuthService.GetCurrentUser(ctx, req)
	if err != nil {
		return nil, fmt.Errorf("failed to get current user: %w", err)
	}

	return result, nil
}

// WebLogout handles web logout with cookie clearing
func (r *WebAuthResolver) WebLogout(ctx context.Context) (bool, error) {
	// Extract HTTP context
	httpCtx := ctx.Value("http")
	if httpCtx == nil {
		return false, fmt.Errorf("HTTP context not found")
	}

	httpContext, ok := httpCtx.(map[string]interface{})
	if !ok {
		return false, fmt.Errorf("invalid HTTP context type")
	}

	w, ok := httpContext["response"].(http.ResponseWriter)
	if !ok {
		return false, fmt.Errorf("ResponseWriter not found in context")
	}

	req, ok := httpContext["request"].(*http.Request)
	if !ok {
		return false, fmt.Errorf("Request not found in context")
	}

	// Get current user for logging before logout
	currentUser, _, _ := r.webAuthService.ValidateWebSession(ctx, req)

	// Perform web logout
	success, err := r.webAuthService.WebLogout(ctx, w, req)
	if err != nil {
		return false, fmt.Errorf("logout failed: %w", err)
	}

	// Log logout event
	if currentUser != nil {
		go func() {
			r.securityLoggingService.LogSecurityEvent(ctx, authServices.EventLogout, authServices.SeverityInfo, map[string]interface{}{
				"user_id":    currentUser.ID,
				"username":   currentUser.Username,
				"ip_address": r.getClientIP(req),
				"user_agent": req.Header.Get("User-Agent"),
			})
		}()
	}

	return success, nil
}

// RefreshWebSession refreshes current web session
func (r *WebAuthResolver) RefreshWebSession(ctx context.Context) (*generated.WebLoginPayload, error) {
	// Extract HTTP context
	httpCtx := ctx.Value("http")
	if httpCtx == nil {
		return nil, fmt.Errorf("HTTP context not found")
	}

	httpContext, ok := httpCtx.(map[string]interface{})
	if !ok {
		return nil, fmt.Errorf("invalid HTTP context type")
	}

	w, ok := httpContext["response"].(http.ResponseWriter)
	if !ok {
		return nil, fmt.Errorf("ResponseWriter not found in context")
	}

	req, ok := httpContext["request"].(*http.Request)
	if !ok {
		return nil, fmt.Errorf("Request not found in context")
	}

	// Refresh web session
	result, err := r.webAuthService.RefreshWebSession(ctx, w, req)
	if err != nil {
		return nil, fmt.Errorf("session refresh failed: %w", err)
	}

	// Log session refresh
	go func() {
		r.securityLoggingService.LogSecurityEvent(ctx, authServices.EventTokenRefresh, authServices.SeverityInfo, map[string]interface{}{
			"user_id":    result.User.ID,
			"session_id": result.SessionID,
			"ip_address": r.getClientIP(req),
			"user_agent": req.Header.Get("User-Agent"),
		})
	}()

	return result, nil
}

// WebChangePassword handles password change for web users
func (r *WebAuthResolver) WebChangePassword(ctx context.Context, input generated.ChangePasswordInput) (bool, error) {
	// Extract HTTP context
	httpCtx := ctx.Value("http")
	if httpCtx == nil {
		return false, fmt.Errorf("HTTP context not found")
	}

	httpContext, ok := httpCtx.(map[string]interface{})
	if !ok {
		return false, fmt.Errorf("invalid HTTP context type")
	}

	req, ok := httpContext["request"].(*http.Request)
	if !ok {
		return false, fmt.Errorf("Request not found in context")
	}

	// Validate current session
	user, _, err := r.webAuthService.ValidateWebSession(ctx, req)
	if err != nil {
		return false, fmt.Errorf("session validation failed: %w", err)
	}

	// Use existing auth service for password change
	success, err := r.authService.ChangePassword(ctx, user.ID, input)
	if err != nil {
		return false, fmt.Errorf("password change failed: %w", err)
	}

	// Log password change
	go func() {
		r.securityLoggingService.LogSecurityEvent(ctx, authServices.EventPasswordChange, authServices.SeverityInfo, map[string]interface{}{
			"user_id":              user.ID,
			"logout_other_devices": input.LogoutOtherDevices != nil && *input.LogoutOtherDevices,
			"ip_address":          r.getClientIP(req),
			"user_agent":          req.Header.Get("User-Agent"),
		})
	}()

	return success, nil
}

// ValidateCSRF validates CSRF token for state-changing operations
func (r *WebAuthResolver) ValidateCSRF(ctx context.Context) error {
	// Extract HTTP context
	httpCtx := ctx.Value("http")
	if httpCtx == nil {
		return fmt.Errorf("HTTP context not found")
	}

	httpContext, ok := httpCtx.(map[string]interface{})
	if !ok {
		return fmt.Errorf("invalid HTTP context type")
	}

	req, ok := httpContext["request"].(*http.Request)
	if !ok {
		return fmt.Errorf("Request not found in context")
	}

	// Get current session
	user, session, err := r.webAuthService.ValidateWebSession(ctx, req)
	if err != nil {
		return fmt.Errorf("session validation failed: %w", err)
	}

	// Validate CSRF token
	if err := r.cookieService.ValidateCSRF(req, session.ID, user.ID); err != nil {
		return fmt.Errorf("CSRF validation failed: %w", err)
	}

	return nil
}

// Helper methods

// getClientIP extracts client IP from request
func (r *WebAuthResolver) getClientIP(req *http.Request) string {
	// Check X-Forwarded-For header
	if xff := req.Header.Get("X-Forwarded-For"); xff != "" {
		return xff
	}
	
	// Check X-Real-IP header
	if realIP := req.Header.Get("X-Real-IP"); realIP != "" {
		return realIP
	}
	
	// Fall back to RemoteAddr
	return req.RemoteAddr
}

// validateWebContext ensures proper web context is available
func (r *WebAuthResolver) validateWebContext(ctx context.Context) (http.ResponseWriter, *http.Request, error) {
	httpCtx := ctx.Value("http")
	if httpCtx == nil {
		return nil, nil, fmt.Errorf("HTTP context not found")
	}

	httpContext, ok := httpCtx.(map[string]interface{})
	if !ok {
		return nil, nil, fmt.Errorf("invalid HTTP context type")
	}

	w, ok := httpContext["response"].(http.ResponseWriter)
	if !ok {
		return nil, nil, fmt.Errorf("ResponseWriter not found in context")
	}

	req, ok := httpContext["request"].(*http.Request)
	if !ok {
		return nil, nil, fmt.Errorf("Request not found in context")
	}

	return w, req, nil
}