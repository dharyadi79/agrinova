package middleware

import (
	"context"
	"net/http"
	"time"

	"agrinovagraphql/server/internal/auth/models"
	"agrinovagraphql/server/internal/auth/services"
	"agrinovagraphql/server/internal/graphql/generated"
	"agrinovagraphql/server/pkg/logger"

	"github.com/gin-gonic/gin"
)

// WebAuthMiddleware handles cookie-based authentication for web requests
type WebAuthMiddleware struct {
	webAuthService *services.WebAuthService
	cookieService  *services.CookieService
	logger         *logger.Logger
}

// NewWebAuthMiddleware creates a new web authentication middleware
func NewWebAuthMiddleware(
	webAuthService *services.WebAuthService,
	cookieService *services.CookieService,
	logger *logger.Logger,
) *WebAuthMiddleware {
	return &WebAuthMiddleware{
		webAuthService: webAuthService,
		cookieService:  cookieService,
		logger:         logger,
	}
}

// WebSessionMiddleware validates web sessions from cookies and adds user/session to context
func (m *WebAuthMiddleware) WebSessionMiddleware() gin.HandlerFunc {
	return func(c *gin.Context) {
		// Skip middleware for certain paths
		if m.shouldSkipAuth(c.Request.URL.Path) {
			c.Next()
			return
		}

		// Try to validate web session
		user, session, err := m.webAuthService.ValidateWebSession(c.Request.Context(), c.Request)
		if err != nil {
			// Log authentication attempt
			m.logger.Info("Web session validation failed",
				"path", c.Request.URL.Path,
				"ip", c.ClientIP(),
				"user_agent", c.Request.Header.Get("User-Agent"),
				"error", err.Error(),
			)

			// Don't block request, just continue without user context
			c.Next()
			return
		}

		// Add user and session to context
		ctx := context.WithValue(c.Request.Context(), "user", user)
		ctx = context.WithValue(ctx, "session", session)
		ctx = context.WithValue(ctx, "user_id", user.ID)

		// Update request context
		c.Request = c.Request.WithContext(ctx)

		// Log successful authentication
		m.logger.Info("Web session validated",
			"user_id", user.ID,
			"username", user.Username,
			"role", user.Role,
			"session_id", session.ID,
			"path", c.Request.URL.Path,
			"ip", c.ClientIP(),
		)

		c.Next()
	}
}

// GraphQLContextMiddleware adds HTTP context to GraphQL context
func (m *WebAuthMiddleware) GraphQLContextMiddleware() gin.HandlerFunc {
	return func(c *gin.Context) {
		// Create HTTP context map
		httpContext := map[string]interface{}{
			"request":  c.Request,
			"response": c.Writer,
			"gin":      c,
		}

		// Add HTTP context to request context
		ctx := context.WithValue(c.Request.Context(), "http", httpContext)
		c.Request = c.Request.WithContext(ctx)

		c.Next()
	}
}

// RequireWebAuth middleware requires valid web authentication
func (m *WebAuthMiddleware) RequireWebAuth() gin.HandlerFunc {
	return func(c *gin.Context) {
		user := c.Request.Context().Value("user")
		if user == nil {
			c.JSON(http.StatusUnauthorized, gin.H{
				"error":   "authentication_required",
				"message": "Valid web session required",
			})
			c.Abort()
			return
		}

		c.Next()
	}
}

// RequireRole middleware requires specific user role
func (m *WebAuthMiddleware) RequireRole(allowedRoles ...string) gin.HandlerFunc {
	return func(c *gin.Context) {
		user := c.Request.Context().Value("user")
		if user == nil {
			c.JSON(http.StatusUnauthorized, gin.H{
				"error":   "authentication_required",
				"message": "Authentication required",
			})
			c.Abort()
			return
		}

		// Check user role
		if gqlUser, ok := user.(*generated.User); ok {
			userRole := string(gqlUser.Role)
			for _, allowedRole := range allowedRoles {
				if userRole == allowedRole {
					c.Next()
					return
				}
			}
		}

		c.JSON(http.StatusForbidden, gin.H{
			"error":   "insufficient_permissions",
			"message": "Role not authorized for this operation",
		})
		c.Abort()
	}
}

// CSRFProtection middleware validates CSRF tokens for state-changing operations
func (m *WebAuthMiddleware) CSRFProtection() gin.HandlerFunc {
	return func(c *gin.Context) {
		// Only protect state-changing operations
		if c.Request.Method == "GET" || c.Request.Method == "HEAD" || c.Request.Method == "OPTIONS" {
			c.Next()
			return
		}

		// Skip for certain paths
		if m.shouldSkipCSRF(c.Request.URL.Path) {
			c.Next()
			return
		}

		// Get user and session from context
		user := c.Request.Context().Value("user")
		session := c.Request.Context().Value("session")

		if user == nil || session == nil {
			c.JSON(http.StatusUnauthorized, gin.H{
				"error":   "authentication_required",
				"message": "Authentication required for CSRF validation",
			})
			c.Abort()
			return
		}

		// Validate CSRF token
		if err := m.cookieService.ValidateCSRF(c.Request, session.(*models.UserSession).ID, user.(*generated.User).ID); err != nil {
			m.logger.Warn("CSRF validation failed",
				"user_id", user.(*generated.User).ID,
				"session_id", session.(*models.UserSession).ID,
				"path", c.Request.URL.Path,
				"ip", c.ClientIP(),
				"error", err.Error(),
			)

			c.JSON(http.StatusForbidden, gin.H{
				"error":   "csrf_validation_failed",
				"message": "Invalid CSRF token",
			})
			c.Abort()
			return
		}

		c.Next()
	}
}

// RefreshSessionMiddleware automatically refreshes sessions that are close to expiry
func (m *WebAuthMiddleware) RefreshSessionMiddleware() gin.HandlerFunc {
	return func(c *gin.Context) {
		session := c.Request.Context().Value("session")
		if session == nil {
			c.Next()
			return
		}

		userSession := session.(*models.UserSession)
		
		// Check if session needs refresh (less than 1 hour remaining)
		timeUntilExpiry := time.Until(userSession.ExpiresAt)
		if timeUntilExpiry <= time.Hour && timeUntilExpiry > 0 {
			// Try to refresh session in background
			go func() {
				_, err := m.cookieService.RefreshSession(c.Writer, c.Request)
				if err != nil {
					m.logger.Warn("Background session refresh failed",
						"session_id", userSession.ID,
						"user_id", userSession.UserID,
						"error", err.Error(),
					)
				} else {
					m.logger.Info("Session refreshed automatically",
						"session_id", userSession.ID,
						"user_id", userSession.UserID,
					)
				}
			}()
		}

		c.Next()
	}
}

// CORSMiddleware handles CORS for web authentication
func (m *WebAuthMiddleware) CORSMiddleware() gin.HandlerFunc {
	return func(c *gin.Context) {
		origin := c.Request.Header.Get("Origin")
		
		// Allow requests from frontend domains
		allowedOrigins := []string{
			"http://localhost:3000",
			"https://localhost:3000",
			"http://127.0.0.1:3000",
			"https://127.0.0.1:3000",
		}

		for _, allowedOrigin := range allowedOrigins {
			if origin == allowedOrigin {
				c.Header("Access-Control-Allow-Origin", origin)
				break
			}
		}

		c.Header("Access-Control-Allow-Credentials", "true")
		c.Header("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS")
		c.Header("Access-Control-Allow-Headers", "Content-Type, Authorization, X-CSRF-Token, X-Requested-With")
		c.Header("Access-Control-Expose-Headers", "Set-Cookie")

		if c.Request.Method == "OPTIONS" {
			c.AbortWithStatus(http.StatusNoContent)
			return
		}

		c.Next()
	}
}

// Private helper methods

// shouldSkipAuth determines if authentication should be skipped for a path
func (m *WebAuthMiddleware) shouldSkipAuth(path string) bool {
	skipPaths := []string{
		"/graphql",     // GraphQL handles its own auth
		"/playground",  // GraphQL playground
		"/health",      // Health check
		"/metrics",     // Metrics endpoint
	}

	for _, skipPath := range skipPaths {
		if path == skipPath {
			return true
		}
	}

	return false
}

// shouldSkipCSRF determines if CSRF protection should be skipped for a path
func (m *WebAuthMiddleware) shouldSkipCSRF(path string) bool {
	skipPaths := []string{
		"/health",      // Health check
		"/metrics",     // Metrics endpoint
		"/auth/login",  // Login doesn't need CSRF
	}

	for _, skipPath := range skipPaths {
		if path == skipPath {
			return true
		}
	}

	return false
}