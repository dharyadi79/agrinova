package services

import (
	"crypto/hmac"
	"crypto/rand"
	"crypto/sha256"
	"encoding/base64"
	"encoding/hex"
	"errors"
	"fmt"
	"net"
	"net/http"
	"strings"
	"time"

	"agrinovagraphql/server/internal/auth/models"
	"agrinovagraphql/server/internal/graphql/generated"
	"agrinovagraphql/server/pkg/database"

	"gorm.io/gorm"
)

var (
	ErrInvalidSession  = errors.New("invalid session")
	ErrSessionExpired  = errors.New("session expired")
	ErrCSRFMismatch    = errors.New("CSRF token mismatch")
	ErrSessionNotFound = errors.New("session not found")
)

// CookieConfig holds configuration for cookie service
type CookieConfig struct {
	Domain            string
	SecureCookies     bool
	SameSiteStrict    bool
	CSRFSecret        []byte
	SessionDuration   time.Duration
	CSRFTokenDuration time.Duration
}

// SessionResult represents session creation result
type SessionResult struct {
	Session   *models.UserSession `json:"session"`
	CSRFToken string                    `json:"csrf_token"`
	SessionID string                    `json:"session_id"`
	ExpiresAt time.Time                 `json:"expires_at"`
}

// CookieService handles web cookie-based authentication
type CookieService struct {
	db         *gorm.DB
	jwtService *JWTService
	config     CookieConfig

	// Cookie names
	sessionCookieName string
	csrfCookieName    string
}

// NewCookieService creates a new cookie service
func NewCookieService(jwtService *JWTService, config CookieConfig) *CookieService {
	return &CookieService{
		db:                database.GetDB(),
		jwtService:        jwtService,
		config:            config,
		sessionCookieName: "auth-session",
		csrfCookieName:    "csrf-token",
	}
}

// CreateSession creates a new web session with cookies
func (c *CookieService) CreateSession(w http.ResponseWriter, user *generated.User, deviceID string, r *http.Request) (*SessionResult, error) {
	now := time.Now()
	expiresAt := now.Add(c.config.SessionDuration)

	// Generate session token using JWT service
	sessionToken, _, err := c.jwtService.GenerateSessionToken(user, deviceID, models.PlatformWeb)
	if err != nil {
		return nil, fmt.Errorf("failed to generate session token: %w", err)
	}

	// Create device info from request
	deviceInfo := &models.DeviceInfo{
		DeviceName: "Web Browser",
		Model:      "Browser",
		Brand:      c.extractBrowser(r.Header.Get("User-Agent")),
	}

	// Create session record
	session := &models.UserSession{
		UserID:        user.ID,
		DeviceID:      &deviceID,
		SessionToken:  sessionToken,
		Platform:      models.PlatformWeb,
		DeviceInfo:    deviceInfo,
		IPAddress:     c.getClientIP(r),
		UserAgent:     r.Header.Get("User-Agent"),
		LastActivity:  now,
		ExpiresAt:     expiresAt,
		IsActive:      true,
		LoginMethod:   models.LoginPassword,
		SecurityFlags: models.SecurityFlags{},
	}

	if err := c.db.Create(session).Error; err != nil {
		return nil, fmt.Errorf("failed to create session: %w", err)
	}

	// Generate CSRF token
	csrfToken, err := c.generateCSRFToken(session.ID, user.ID)
	if err != nil {
		return nil, fmt.Errorf("failed to generate CSRF token: %w", err)
	}

	// Set secure cookies
	c.setSessionCookie(w, sessionToken, expiresAt)
	c.setCSRFCookie(w, csrfToken)

	return &SessionResult{
		Session:   session,
		CSRFToken: csrfToken,
		SessionID: session.ID,
		ExpiresAt: expiresAt,
	}, nil
}

// ValidateSession validates a session from cookie
func (c *CookieService) ValidateSession(r *http.Request) (*generated.User, *models.UserSession, error) {
	// Get session cookie
	sessionCookie, err := r.Cookie(c.sessionCookieName)
	if err != nil {
		return nil, nil, ErrSessionNotFound
	}

	// Validate session token
	claims, err := c.jwtService.ValidateSessionToken(sessionCookie.Value)
	if err != nil {
		return nil, nil, fmt.Errorf("invalid session token: %w", err)
	}

	// Find session in database
	var session models.UserSession
	if err := c.db.Where("session_token = ? AND is_active = ?",
		sessionCookie.Value, true).First(&session).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, nil, ErrSessionNotFound
		}
		return nil, nil, fmt.Errorf("database error: %w", err)
	}

	// Check if session is expired
	if session.IsExpired() {
		c.deactivateSession(session.ID)
		return nil, nil, ErrSessionExpired
	}

	// Get user
	var user generated.User
	if err := c.db.First(&user, "id = ?", claims.UserID).Error; err != nil {
		return nil, nil, fmt.Errorf("user not found: %w", err)
	}

	// Update last activity
	go func() {
		c.db.Model(&session).Update("last_activity", time.Now())
	}()

	return &user, &session, nil
}

// ValidateCSRF validates CSRF token for state-changing operations
func (c *CookieService) ValidateCSRF(r *http.Request, sessionID, userID string) error {
	// Get CSRF token from header or form
	csrfToken := r.Header.Get("X-CSRF-Token")
	if csrfToken == "" {
		csrfToken = r.FormValue("csrf_token")
	}
	if csrfToken == "" {
		// Try cookie as fallback
		if cookie, err := r.Cookie(c.csrfCookieName); err == nil {
			csrfToken = cookie.Value
		}
	}

	if csrfToken == "" {
		return ErrCSRFMismatch
	}

	// Validate CSRF token
	if !c.validateCSRFToken(csrfToken, sessionID, userID) {
		return ErrCSRFMismatch
	}

	return nil
}

// RefreshSession refreshes an existing session
func (c *CookieService) RefreshSession(w http.ResponseWriter, r *http.Request) (*SessionResult, error) {
	user, session, err := c.ValidateSession(r)
	if err != nil {
		return nil, err
	}

	// Check if session needs refresh (less than 1 hour remaining)
	timeUntilExpiry := time.Until(session.ExpiresAt)
	if timeUntilExpiry > time.Hour {
		// Session doesn't need refresh yet
		csrfToken, _ := c.generateCSRFToken(session.ID, user.ID)
		return &SessionResult{
			Session:   session,
			CSRFToken: csrfToken,
			SessionID: session.ID,
			ExpiresAt: session.ExpiresAt,
		}, nil
	}

	// Generate new session token
	newSessionToken, newExpiresAt, err := c.jwtService.GenerateSessionToken(user, *session.DeviceID, models.PlatformWeb)
	if err != nil {
		return nil, fmt.Errorf("failed to generate new session token: %w", err)
	}

	// Update session
	session.SessionToken = newSessionToken
	session.ExpiresAt = newExpiresAt
	session.LastActivity = time.Now()

	if err := c.db.Save(session).Error; err != nil {
		return nil, fmt.Errorf("failed to update session: %w", err)
	}

	// Generate new CSRF token
	csrfToken, err := c.generateCSRFToken(session.ID, user.ID)
	if err != nil {
		return nil, fmt.Errorf("failed to generate CSRF token: %w", err)
	}

	// Update cookies
	c.setSessionCookie(w, newSessionToken, newExpiresAt)
	c.setCSRFCookie(w, csrfToken)

	return &SessionResult{
		Session:   session,
		CSRFToken: csrfToken,
		SessionID: session.ID,
		ExpiresAt: newExpiresAt,
	}, nil
}

// RevokeSession revokes a session
func (c *CookieService) RevokeSession(w http.ResponseWriter, sessionID string) error {
	// Deactivate session
	if err := c.deactivateSession(sessionID); err != nil {
		return fmt.Errorf("failed to deactivate session: %w", err)
	}

	// Clear cookies
	c.clearAuthCookies(w)

	return nil
}

// RevokeAllUserSessions revokes all sessions for a user
func (c *CookieService) RevokeAllUserSessions(w http.ResponseWriter, userID string) error {
	now := time.Now()

	// Deactivate all user sessions
	err := c.db.Model(&models.UserSession{}).
		Where("user_id = ? AND is_active = ?", userID, true).
		Updates(map[string]interface{}{
			"is_active":  false,
			"updated_at": now,
		}).Error

	if err != nil {
		return fmt.Errorf("failed to deactivate sessions: %w", err)
	}

	// Clear cookies
	c.clearAuthCookies(w)

	return nil
}

// GetCSRFToken generates a new CSRF token for the session
func (c *CookieService) GetCSRFToken(sessionID, userID string) (string, error) {
	return c.generateCSRFToken(sessionID, userID)
}

// Private methods

func (c *CookieService) setSessionCookie(w http.ResponseWriter, sessionToken string, expiresAt time.Time) {
	cookie := &http.Cookie{
		Name:     c.sessionCookieName,
		Value:    sessionToken,
		Path:     "/",
		Domain:   c.config.Domain,
		Expires:  expiresAt,
		MaxAge:   int(time.Until(expiresAt).Seconds()),
		Secure:   c.config.SecureCookies,
		HttpOnly: true,
		SameSite: c.getSameSite(),
	}
	http.SetCookie(w, cookie)
}

func (c *CookieService) setCSRFCookie(w http.ResponseWriter, csrfToken string) {
	cookie := &http.Cookie{
		Name:     c.csrfCookieName,
		Value:    csrfToken,
		Path:     "/",
		Domain:   c.config.Domain,
		Expires:  time.Now().Add(c.config.CSRFTokenDuration),
		MaxAge:   int(c.config.CSRFTokenDuration.Seconds()),
		Secure:   c.config.SecureCookies,
		HttpOnly: false, // CSRF token needs to be readable by JS
		SameSite: c.getSameSite(),
	}
	http.SetCookie(w, cookie)
}

func (c *CookieService) clearAuthCookies(w http.ResponseWriter) {
	// Clear session cookie
	sessionCookie := &http.Cookie{
		Name:     c.sessionCookieName,
		Value:    "",
		Path:     "/",
		Domain:   c.config.Domain,
		Expires:  time.Unix(0, 0),
		MaxAge:   -1,
		Secure:   c.config.SecureCookies,
		HttpOnly: true,
		SameSite: c.getSameSite(),
	}
	http.SetCookie(w, sessionCookie)

	// Clear CSRF cookie
	csrfCookie := &http.Cookie{
		Name:     c.csrfCookieName,
		Value:    "",
		Path:     "/",
		Domain:   c.config.Domain,
		Expires:  time.Unix(0, 0),
		MaxAge:   -1,
		Secure:   c.config.SecureCookies,
		HttpOnly: false,
		SameSite: c.getSameSite(),
	}
	http.SetCookie(w, csrfCookie)
}

func (c *CookieService) getSameSite() http.SameSite {
	if c.config.SameSiteStrict {
		return http.SameSiteStrictMode
	}
	return http.SameSiteLaxMode
}

func (c *CookieService) generateCSRFToken(sessionID, userID string) (string, error) {
	// Create CSRF token payload
	timestamp := time.Now().Unix()
	payload := fmt.Sprintf("%s:%s:%d", sessionID, userID, timestamp)

	// Sign with HMAC
	h := hmac.New(sha256.New, c.config.CSRFSecret)
	h.Write([]byte(payload))
	signature := hex.EncodeToString(h.Sum(nil))

	// Encode as base64
	token := base64.URLEncoding.EncodeToString([]byte(payload + ":" + signature))
	return token, nil
}

func (c *CookieService) validateCSRFToken(token, sessionID, userID string) bool {
	// Decode token
	decoded, err := base64.URLEncoding.DecodeString(token)
	if err != nil {
		return false
	}

	parts := strings.Split(string(decoded), ":")
	if len(parts) != 4 {
		return false
	}

	tokenSessionID, tokenUserID, timestampStr, signature := parts[0], parts[1], parts[2], parts[3]

	// Validate session and user IDs
	if tokenSessionID != sessionID || tokenUserID != userID {
		return false
	}

	// Check timestamp (token valid for configured duration)
	timestamp, err := time.Parse("1136239445", timestampStr)
	if err != nil {
		return false
	}

	if time.Since(timestamp) > c.config.CSRFTokenDuration {
		return false
	}

	// Validate signature
	payload := fmt.Sprintf("%s:%s:%s", tokenSessionID, tokenUserID, timestampStr)
	h := hmac.New(sha256.New, c.config.CSRFSecret)
	h.Write([]byte(payload))
	expectedSignature := hex.EncodeToString(h.Sum(nil))

	return hmac.Equal([]byte(signature), []byte(expectedSignature))
}

func (c *CookieService) deactivateSession(sessionID string) error {
	now := time.Now()
	return c.db.Model(&models.UserSession{}).
		Where("id = ?", sessionID).
		Updates(map[string]interface{}{
			"is_active":  false,
			"updated_at": now,
		}).Error
}

func (c *CookieService) getClientIP(r *http.Request) string {
	// Check X-Forwarded-For header
	xff := r.Header.Get("X-Forwarded-For")
	if xff != "" {
		// Take the first IP if multiple are present
		if idx := strings.Index(xff, ","); idx != -1 {
			return strings.TrimSpace(xff[:idx])
		}
		return strings.TrimSpace(xff)
	}

	// Check X-Real-IP header
	if realIP := r.Header.Get("X-Real-IP"); realIP != "" {
		return realIP
	}

	// Fall back to RemoteAddr
	if strings.Contains(r.RemoteAddr, ":") {
		host, _, err := net.SplitHostPort(r.RemoteAddr)
		if err == nil {
			return host
		}
	}

	return r.RemoteAddr
}

func (c *CookieService) extractBrowser(userAgent string) string {
	userAgent = strings.ToLower(userAgent)

	if strings.Contains(userAgent, "chrome") {
		return "Chrome"
	}
	if strings.Contains(userAgent, "firefox") {
		return "Firefox"
	}
	if strings.Contains(userAgent, "safari") && !strings.Contains(userAgent, "chrome") {
		return "Safari"
	}
	if strings.Contains(userAgent, "edge") {
		return "Edge"
	}
	if strings.Contains(userAgent, "opera") {
		return "Opera"
	}

	return "Unknown"
}

// GenerateSecureRandomString generates a cryptographically secure random string
func (c *CookieService) GenerateSecureRandomString(length int) (string, error) {
	bytes := make([]byte, length)
	_, err := rand.Read(bytes)
	if err != nil {
		return "", err
	}
	return base64.URLEncoding.EncodeToString(bytes)[:length], nil
}
