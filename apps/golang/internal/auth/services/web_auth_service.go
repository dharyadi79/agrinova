package services

import (
	"context"
	"fmt"
	"net/http"
	"strings"
	"time"

	"agrinovagraphql/server/internal/auth/models"
	"agrinovagraphql/server/internal/graphql/generated"
	masterModels "agrinovagraphql/server/internal/master/models"
	masterServices "agrinovagraphql/server/internal/master/services"

	"gorm.io/gorm"
)

// WebAuthService handles web-specific authentication with cookie management
type WebAuthService struct {
	db              *gorm.DB
	cookieService   *CookieService
	passwordService *PasswordService
	userService     *UserService
	masterService   masterServices.MasterService
}

// NewWebAuthService creates a new web authentication service
func NewWebAuthService(
	db *gorm.DB,
	cookieService *CookieService,
	passwordService *PasswordService,
	userService *UserService,
	masterService masterServices.MasterService,
) *WebAuthService {
	return &WebAuthService{
		db:              db,
		cookieService:   cookieService,
		passwordService: passwordService,
		userService:     userService,
		masterService:   masterService,
	}
}

// WebLogin handles web authentication with cookie-based session management
func (s *WebAuthService) WebLogin(ctx context.Context, input generated.WebLoginInput, w http.ResponseWriter, r *http.Request) (*generated.WebLoginPayload, error) {
	// Find user by identifier (username or email)
	var user generated.User
	query := s.db.Where("username = ? OR email = ?", input.Identifier, input.Identifier)
	if err := query.Preload("Company").First(&user).Error; err != nil {
		if err == gorm.ErrRecordNotFound {
			return &generated.WebLoginPayload{
				Success:   false,
				User:      nil,
				Companies: []*generated.Company{},
				SessionID: nil,
				Message:   "Invalid credentials",
			}, nil
		}
		return nil, fmt.Errorf("database error: %w", err)
	}

	// Get stored password hash from users table
	var userWithPassword struct {
		ID           string `gorm:"column:id"`
		PasswordHash string `gorm:"column:password"`
	}
	if err := s.db.Table("users").Select("id, password").Where("id = ?", user.ID).First(&userWithPassword).Error; err != nil {
		return nil, fmt.Errorf("failed to retrieve password hash: %w", err)
	}

	// Verify password
	isValid, err := s.passwordService.VerifyPassword(input.Password, userWithPassword.PasswordHash)
	if err != nil || !isValid {
		return &generated.WebLoginPayload{
			Success:   false,
			User:      nil,
			Companies: []*generated.Company{},
			SessionID: nil,
			Message:   "Invalid credentials",
		}, nil
	}

	// Check if user is active
	if !user.IsActive {
		return &generated.WebLoginPayload{
			Success:   false,
			User:      nil,
			Companies: []*generated.Company{},
			SessionID: nil,
			Message:   "User account is inactive",
		}, nil
	}

	// Check if user has web access
	if !s.hasWebAccess(user.Role) {
		return &generated.WebLoginPayload{
			Success:   false,
			User:      nil,
			Companies: []*generated.Company{},
			SessionID: nil,
			Message:   "Web access not authorized for this role",
		}, nil
	}

	// Generate device ID for web session
	deviceID := fmt.Sprintf("web-%s-%d", user.ID[:8], time.Now().Unix())

	// Create cookie-based session
	sessionResult, err := s.cookieService.CreateSession(w, &user, deviceID, r)
	if err != nil {
		return nil, fmt.Errorf("failed to create session: %w", err)
	}

	// Get user companies based on role
	companies, err := s.getUserCompanies(ctx, &user)
	if err != nil {
		return nil, fmt.Errorf("failed to get user companies: %w", err)
	}

	// Get user assignments for roles that need them
	var assignments *generated.UserAssignments
	if s.needsAssignments(user.Role) {
		userAssignments, err := s.masterService.GetUserAssignments(ctx, user.ID)
		if err == nil {
			assignments = s.convertToGraphQLAssignments(userAssignments)
		}
	}

	return &generated.WebLoginPayload{
		Success:     true,
		User:        s.convertUserToGraphQL(&user),
		Companies:   companies,
		Assignments: assignments,
		SessionID:   &sessionResult.SessionID,
		Message:     "Login successful",
	}, nil
}

// ValidateWebSession validates a web session from cookies
func (s *WebAuthService) ValidateWebSession(ctx context.Context, r *http.Request) (*generated.User, *models.UserSession, error) {
	user, session, err := s.cookieService.ValidateSession(r)
	if err != nil {
		return nil, nil, err
	}

	// Convert user to GraphQL format
	gqlUser := s.convertUserToGraphQL(user)

	return gqlUser, session, nil
}

// GetCurrentUser returns current user with full company context
func (s *WebAuthService) GetCurrentUser(ctx context.Context, r *http.Request) (*generated.WebLoginPayload, error) {
	user, session, err := s.ValidateWebSession(ctx, r)
	if err != nil {
		return nil, fmt.Errorf("session validation failed: %w", err)
	}

	// Get user companies based on role
	companies, err := s.getUserCompanies(ctx, user)
	if err != nil {
		return nil, fmt.Errorf("failed to get user companies: %w", err)
	}

	// Get user assignments for roles that need them
	var assignments *generated.UserAssignments
	if s.needsAssignments(user.Role) {
		userAssignments, err := s.masterService.GetUserAssignments(ctx, user.ID)
		if err == nil {
			assignments = s.convertToGraphQLAssignments(userAssignments)
		}
	}

	return &generated.WebLoginPayload{
		Success:     true,
		User:        user,
		Companies:   companies,
		Assignments: assignments,
		SessionID:   &session.ID,
		Message:     "Current user retrieved successfully",
	}, nil
}

// WebLogout handles web logout with cookie clearing
func (s *WebAuthService) WebLogout(ctx context.Context, w http.ResponseWriter, r *http.Request) (bool, error) {
	// Validate current session to get session ID
	_, session, err := s.ValidateWebSession(ctx, r)
	if err != nil {
		// Even if session is invalid, still clear cookies
		s.cookieService.clearAuthCookies(w)
		return true, nil
	}

	// Revoke session and clear cookies
	if err := s.cookieService.RevokeSession(w, session.ID); err != nil {
		return false, fmt.Errorf("failed to revoke session: %w", err)
	}

	return true, nil
}

// RefreshWebSession refreshes an existing web session
func (s *WebAuthService) RefreshWebSession(ctx context.Context, w http.ResponseWriter, r *http.Request) (*generated.WebLoginPayload, error) {
	// Refresh session using cookie service
	sessionResult, err := s.cookieService.RefreshSession(w, r)
	if err != nil {
		return nil, fmt.Errorf("failed to refresh session: %w", err)
	}

	// Get user from session
	var user generated.User
	if err := s.db.Preload("Company").First(&user, "id = ?", sessionResult.Session.UserID).Error; err != nil {
		return nil, fmt.Errorf("failed to get user: %w", err)
	}

	// Get user companies
	companies, err := s.getUserCompanies(ctx, &user)
	if err != nil {
		return nil, fmt.Errorf("failed to get user companies: %w", err)
	}

	// Get user assignments for roles that need them
	var assignments *generated.UserAssignments
	if s.needsAssignments(user.Role) {
		userAssignments, err := s.masterService.GetUserAssignments(ctx, user.ID)
		if err == nil {
			assignments = s.convertToGraphQLAssignments(userAssignments)
		}
	}

	return &generated.WebLoginPayload{
		Success:     true,
		User:        s.convertUserToGraphQL(&user),
		Companies:   companies,
		Assignments: assignments,
		SessionID:   &sessionResult.SessionID,
		Message:     "Session refreshed successfully",
	}, nil
}

// Private helper methods

// hasWebAccess checks if the user role has web dashboard access
func (s *WebAuthService) hasWebAccess(role generated.UserRole) bool {
	switch role {
	case generated.UserRoleSuperAdmin,
		generated.UserRoleCompanyAdmin,
		generated.UserRoleAreaManager,
		generated.UserRoleManager,
		generated.UserRoleAsisten,
		generated.UserRoleMandor,
		generated.UserRoleSatpam:
		return true
	default:
		return false
	}
}

// getUserCompanies gets companies accessible to user based on role and assignments
func (s *WebAuthService) getUserCompanies(ctx context.Context, user *generated.User) ([]*generated.Company, error) {
	var companies []*generated.Company

	switch user.Role {
	case generated.UserRoleSuperAdmin:
		// Super admin has access to all companies
		if allCompanies, err := s.masterService.GetCompanies(ctx, nil, user.ID); err == nil {
			companies = s.convertMasterCompaniesToGraphQL(allCompanies)
		}

	case generated.UserRoleAreaManager:
		// Area manager has access to assigned companies
		if userAssignments, err := s.masterService.GetUserAssignments(ctx, user.ID); err == nil {
			companies = s.convertGeneratedCompaniesToPointers(userAssignments.Companies)
		}

	case generated.UserRoleCompanyAdmin,
		generated.UserRoleManager,
		generated.UserRoleAsisten,
		generated.UserRoleMandor,
		generated.UserRoleSatpam:
		// These roles have access to their own company
		if user.Company != nil {
			companies = []*generated.Company{user.Company}
		}

	default:
		// Default to user's own company
		if user.Company != nil {
			companies = []*generated.Company{user.Company}
		}
	}

	return companies, nil
}

// convertUserToGraphQL converts user to GraphQL format
func (s *WebAuthService) convertUserToGraphQL(user *generated.User) *generated.User {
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

// convertMasterCompaniesToGraphQL converts master companies to GraphQL format
func (s *WebAuthService) convertMasterCompaniesToGraphQL(companies []*generated.Company) []*generated.Company {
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

// convertGeneratedCompaniesToPointers converts generated companies to pointers
func (s *WebAuthService) convertGeneratedCompaniesToPointers(companies []generated.Company) []*generated.Company {
	result := make([]*generated.Company, len(companies))
	for i, company := range companies {
		result[i] = &company
	}
	return result
}

// ExtractUserFromContext extracts user from GraphQL context
func (s *WebAuthService) ExtractUserFromContext(ctx context.Context) (*generated.User, error) {
	user := ctx.Value("user")
	if user == nil {
		return nil, fmt.Errorf("user not found in context")
	}

	gqlUser, ok := user.(*generated.User)
	if !ok {
		return nil, fmt.Errorf("invalid user type in context")
	}

	return gqlUser, nil
}

// ExtractSessionFromContext extracts session from GraphQL context
func (s *WebAuthService) ExtractSessionFromContext(ctx context.Context) (*models.UserSession, error) {
	session := ctx.Value("session")
	if session == nil {
		return nil, fmt.Errorf("session not found in context")
	}

	userSession, ok := session.(*models.UserSession)
	if !ok {
		return nil, fmt.Errorf("invalid session type in context")
	}

	return userSession, nil
}

// ValidateIdentifier checks if identifier is username or email
func (s *WebAuthService) ValidateIdentifier(identifier string) (isEmail bool, err error) {
	if strings.Contains(identifier, "@") {
		// Basic email validation
		if !strings.Contains(identifier, ".") {
			return false, fmt.Errorf("invalid email format")
		}
		return true, nil
	}

	// Username validation
	if len(identifier) < 3 {
		return false, fmt.Errorf("username must be at least 3 characters")
	}

	return false, nil
}

// needsAssignments checks if the user role requires assignment data in login response
func (s *WebAuthService) needsAssignments(role generated.UserRole) bool {
	switch role {
	case generated.UserRoleManager,      // Estate assignments
		 generated.UserRoleAsisten,      // Division + Estate assignments (both mandatory)
		 generated.UserRoleMandor,       // Division + Estate assignments (both mandatory)
		 generated.UserRoleAreaManager:  // Company assignments
		return true
	case generated.UserRoleSatpam,       // Company-based access only
		 generated.UserRoleCompanyAdmin, // Company-based access only
		 generated.UserRoleSuperAdmin:   // System-wide access
		return false
	default:
		return false
	}
}

// convertToGraphQLAssignments converts master service assignments to GraphQL format
func (s *WebAuthService) convertToGraphQLAssignments(assignments *masterModels.UserAssignmentsResponse) *generated.UserAssignments {
	if assignments == nil {
		return nil
	}

	// Convert estates to pointers
	estates := make([]*generated.Estate, len(assignments.Estates))
	for i, estate := range assignments.Estates {
		estates[i] = &estate
	}

	// Convert divisions to pointers
	divisions := make([]*generated.Division, len(assignments.Divisions))
	for i, division := range assignments.Divisions {
		divisions[i] = &division
	}

	// Convert companies to pointers
	companies := make([]*generated.Company, len(assignments.Companies))
	for i, company := range assignments.Companies {
		companies[i] = &company
	}

	return &generated.UserAssignments{
		Estates:   estates,
		Divisions: divisions,
		Companies: companies,
	}
}
