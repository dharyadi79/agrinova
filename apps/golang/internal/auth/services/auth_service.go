package services

import (
	"context"
	"fmt"
	"time"

	"agrinovagraphql/server/internal/auth/models"
	"agrinovagraphql/server/internal/graphql/generated"
	masterServices "agrinovagraphql/server/internal/master/services"
	masterModels "agrinovagraphql/server/internal/master/models"

	"github.com/google/uuid"
	"gorm.io/gorm"
)

// AuthService handles authentication business logic
type AuthService struct {
	db              *gorm.DB
	jwtService      *JWTService
	cookieService   *CookieService
	userService     *UserService
	passwordService *PasswordService
	deviceService   *DeviceService
	masterService   masterServices.MasterService
}

// NewAuthService creates a new auth service
func NewAuthService(
	db *gorm.DB,
	jwtService *JWTService,
	cookieService *CookieService,
	userService *UserService,
	passwordService *PasswordService,
	deviceService *DeviceService,
	masterService masterServices.MasterService,
) *AuthService {
	return &AuthService{
		db:              db,
		jwtService:      jwtService,
		cookieService:   cookieService,
		userService:     userService,
		passwordService: passwordService,
		deviceService:   deviceService,
		masterService:   masterService,
	}
}



// MobileLogin handles simplified mobile authentication with auto role detection
func (s *AuthService) MobileLogin(ctx context.Context, input generated.MobileLoginInput) (*generated.AuthPayload, error) {
	// Find user by identifier (username or email)
	var user generated.User
	query := s.db.Where("username = ? OR email = ?", input.Identifier, input.Identifier)
	if err := query.Preload("Company").First(&user).Error; err != nil {
		if err == gorm.ErrRecordNotFound {
			return nil, fmt.Errorf("invalid credentials")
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
		return nil, fmt.Errorf("invalid credentials")
	}

	// Check if user is active
	if !user.IsActive {
		return nil, fmt.Errorf("user account is inactive")
	}

	// Convert GraphQL platform to models platform
	modelsPlatform := models.PlatformAndroid
	if input.Platform == generated.PlatformTypeIos {
		modelsPlatform = models.PlatformIOS
	}

	// Auto-generate device ID and fingerprint based on user and platform
	deviceID := fmt.Sprintf("auto-%s-%s-%d", input.Platform, user.ID[:8], time.Now().Unix())
	deviceFingerprint := fmt.Sprintf("mobile-%s-%s", input.Platform, user.Username)

	// Create device binding with auto-generated info
	deviceReq := &DeviceRegistrationRequest{
		DeviceID:          deviceID,
		DeviceFingerprint: deviceFingerprint,
		Platform:          modelsPlatform,
		RememberDevice:    true, // Auto-trust mobile devices for simplified flow
		DeviceInfo: models.DeviceInfo{
			Model:      fmt.Sprintf("Mobile-%s", input.Platform),
			OSVersion:  "auto",
			AppVersion: "mobile-login",
			DeviceName: fmt.Sprintf("%s Mobile Device", user.Nama),
		},
	}

	deviceResult, err := s.deviceService.RegisterOrUpdateDevice(user.ID, deviceReq)
	if err != nil {
		return nil, fmt.Errorf("device registration failed: %w", err)
	}

	// Auto-authorize device for simplified mobile login
	deviceBinding := deviceResult.DeviceBinding
	if deviceBinding != nil {
		deviceBinding.IsAuthorized = true
		deviceBinding.IsTrusted = true
	}

	// Generate tokens using JWT service
	tokenSet, err := s.jwtService.GenerateTokenSet(&user, deviceBinding, modelsPlatform)
	if err != nil {
		return nil, fmt.Errorf("failed to generate tokens: %w", err)
	}

	// Convert to GraphQL types with role-based response
	gqlUser := s.convertUserToGraphQL(&user)
	gqlAssignments := s.convertAssignmentsToGraphQL(&user)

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
		Assignments:      gqlAssignments,
	}, nil
}

// GetMe returns current authenticated user
func (s *AuthService) GetMe(ctx context.Context, userID string) (*generated.User, error) {
	var user generated.User
	if err := s.db.Preload("Company").First(&user, "id = ?", userID).Error; err != nil {
		if err == gorm.ErrRecordNotFound {
			return nil, fmt.Errorf("user not found")
		}
		return nil, fmt.Errorf("database error: %w", err)
	}

	return s.convertUserToGraphQL(&user), nil
}

// CreateUser creates a new user
func (s *AuthService) CreateUser(ctx context.Context, input generated.CreateUserInput) (*generated.User, error) {
	// Hash password
	_, err := s.passwordService.HashPassword(input.Password)
	if err != nil {
		return nil, fmt.Errorf("failed to hash password: %w", err)
	}

	var email *string
	if input.Email != nil {
		email = input.Email
	}

	user := generated.User{
		ID:        uuid.New().String(),
		Username:  input.Username,
		Nama:      input.Nama,
		Email:     email,
		Role:      input.Role,
		CompanyID: input.CompanyID,
		IsActive:  true,
		CreatedAt: time.Now(),
		UpdatedAt: time.Now(),
	}

	if err := s.db.Create(&user).Error; err != nil {
		return nil, fmt.Errorf("failed to create user: %w", err)
	}

	// Reload with associations
	if err := s.db.Preload("Company").First(&user, user.ID).Error; err != nil {
		return nil, fmt.Errorf("failed to reload user: %w", err)
	}

	return s.convertUserToGraphQL(&user), nil
}

// Helper functions
func (s *AuthService) convertUserToGraphQL(user *generated.User) *generated.User {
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
		IsActive:  user.IsActive,
		CreatedAt: user.CreatedAt,
		UpdatedAt: user.UpdatedAt,
	}
}

func (s *AuthService) convertAssignmentsToGraphQL(user *generated.User) *generated.UserAssignments {
	// Initialize assignments structure
	assignments := &generated.UserAssignments{
		Companies: []*generated.Company{},
		Estates:   []*generated.Estate{},
		Divisions: []*generated.Division{},
	}

	// Add user's company if available
	if user.Company != nil {
		assignments.Companies = []*generated.Company{user.Company}
	}

	// Role-based assignment filtering
	switch user.Role {
	case generated.UserRoleSatpam:
		// SATPAM only needs company assignments for gate check operations
		// Estates and divisions remain empty for simplified response
		return assignments

	case generated.UserRoleMandor:
		// MANDOR needs company → estate → division hierarchy for harvest operations
		// Load user assignments from master service
		if userAssignments, err := s.masterService.GetUserAssignments(context.Background(), user.ID); err == nil {
			// Convert to GraphQL types
			assignments.Estates = s.convertEstatesToGraphQL(userAssignments.Estates)
			assignments.Divisions = s.convertDivisionsToGraphQL(userAssignments.Divisions)
		}
		return assignments

	case generated.UserRoleManager:
		// MANAGER needs estate assignments for multi-estate monitoring
		// Load user assignments from master service
		if userAssignments, err := s.masterService.GetUserAssignments(context.Background(), user.ID); err == nil {
			// Convert estate assignments to GraphQL types
			assignments.Estates = s.convertEstatesToGraphQL(userAssignments.Estates)
			// Divisions not needed for Manager - they monitor at estate level
		}
		return assignments

	case generated.UserRoleSuperAdmin:
		// SUPER ADMIN needs access to all companies, estates, and divisions
		// Load all system data from master service
		if companies, err := s.masterService.GetCompanies(context.Background(), nil, user.ID); err == nil {
			assignments.Companies = s.convertCompaniesToGraphQL(companies)
		}
		if userAssignments, err := s.masterService.GetUserAssignments(context.Background(), user.ID); err == nil {
			assignments.Estates = s.convertEstatesToGraphQL(userAssignments.Estates)
			assignments.Divisions = s.convertDivisionsToGraphQL(userAssignments.Divisions)
		}
		return assignments

	case generated.UserRoleAreaManager:
		// AREA MANAGER needs multi-company assignments for cross-company monitoring
		// Load assigned companies and their estates
		if userAssignments, err := s.masterService.GetUserAssignments(context.Background(), user.ID); err == nil {
			assignments.Companies = s.convertGeneratedCompaniesToPointers(userAssignments.Companies)
			assignments.Estates = s.convertEstatesToGraphQL(userAssignments.Estates)
			// Divisions not needed for Area Manager - they monitor at company/estate level
		}
		return assignments

	case generated.UserRoleCompanyAdmin:
		// COMPANY ADMIN needs full company hierarchy access
		// Load company's estates and divisions
		if userAssignments, err := s.masterService.GetUserAssignments(context.Background(), user.ID); err == nil {
			assignments.Estates = s.convertEstatesToGraphQL(userAssignments.Estates)
			assignments.Divisions = s.convertDivisionsToGraphQL(userAssignments.Divisions)
		}
		return assignments

	default:
		// TODO: Load estates and divisions based on user role and assignments
		// This should be implemented based on the multi-assignment system
		// For other roles (Asisten, etc.) load full assignment hierarchy
	}

	return assignments
}

// =============================================================================
// Enhanced Authentication Methods with Role-Based Profiles
// =============================================================================

// EnhancedLogin provides comprehensive authentication with role-based profile data

// buildUserProfile creates role-specific profile data based on user role
func (s *AuthService) buildUserProfile(ctx context.Context, user *generated.User) (generated.UserProfile, error) {
	switch user.Role {
	case generated.UserRoleSuperAdmin:
		return s.buildSuperAdminProfile(ctx, user)
	case generated.UserRoleCompanyAdmin:
		return s.buildCompanyAdminProfile(ctx, user)
	case generated.UserRoleAreaManager:
		return s.buildAreaManagerProfile(ctx, user)
	case generated.UserRoleManager:
		return s.buildManagerProfile(ctx, user)
	case generated.UserRoleAsisten:
		return s.buildAsistenProfile(ctx, user)
	case generated.UserRoleMandor:
		return s.buildMandorProfile(ctx, user)
	case generated.UserRoleSatpam:
		return s.buildSatpamProfile(ctx, user)
	default:
		return nil, fmt.Errorf("unknown user role: %s", user.Role)
	}
}

// buildSuperAdminProfile builds comprehensive system-wide profile for super admin
func (s *AuthService) buildSuperAdminProfile(ctx context.Context, user *generated.User) (*generated.SuperAdminProfile, error) {
	// Get all companies in the system
	companies, err := s.masterService.GetCompanies(ctx, nil, user.ID)
	if err != nil {
		return nil, fmt.Errorf("failed to get companies: %w", err)
	}

	// Get all assignments for comprehensive view
	userAssignments, err := s.masterService.GetUserAssignments(ctx, user.ID)
	if err != nil {
		return nil, fmt.Errorf("failed to get user assignments: %w", err)
	}

	// Build system statistics
	systemStats := &generated.SystemStats{
		TotalCompanies: int32(len(companies)),
		TotalUsers:     int32(s.getTotalActiveUsers()),
		TotalEstates:   int32(len(userAssignments.Estates)),
		SystemHealth: &generated.SystemHealth{
			UptimeSeconds:    int32(s.getSystemUptimeSeconds()),
			MemoryUsage:      s.getSystemMemoryUsage(),
			CPUUsage:         s.getSystemCPUUsage(),
			DatabaseStatus:   s.getDatabaseStatus(),
		},
	}

	return &generated.SuperAdminProfile{
		User:        user,
		Companies:   s.convertCompaniesToGraphQL(companies),
		SystemStats: systemStats,
		Estates:     s.convertEstatesToGraphQL(userAssignments.Estates),
		Divisions:   s.convertDivisionsToGraphQL(userAssignments.Divisions),
	}, nil
}

// buildCompanyAdminProfile builds company-level administrative profile
func (s *AuthService) buildCompanyAdminProfile(ctx context.Context, user *generated.User) (*generated.CompanyAdminProfile, error) {
	// Get company information
	company, err := s.masterService.GetCompanyByID(ctx, user.CompanyID, user.ID)
	if err != nil {
		return nil, fmt.Errorf("failed to get company: %w", err)
	}

	// Get user assignments within the company
	userAssignments, err := s.masterService.GetUserAssignments(ctx, user.ID)
	if err != nil {
		return nil, fmt.Errorf("failed to get user assignments: %w", err)
	}

	// Build company statistics
	companyStats := &generated.CompanyStats{
		TotalEstates:   int32(len(userAssignments.Estates)),
		TotalUsers:     int32(s.getCompanyActiveUsers(user.CompanyID)),
		TotalDivisions: int32(len(userAssignments.Divisions)),
		PerformanceMetrics: &generated.CompanyPerformance{
			MonthlyHarvestVolume: s.getCompanyMonthlyHarvest(user.CompanyID),
			AverageQualityScore:  s.getCompanyAverageQuality(user.CompanyID),
			EstateEfficiency:     s.getCompanyEstateEfficiency(user.CompanyID),
		},
	}

	return &generated.CompanyAdminProfile{
		User:         user,
		Company:      s.convertMasterCompanyToGraphQL(company),
		Estates:      s.convertEstatesToGraphQL(userAssignments.Estates),
		Divisions:    s.convertDivisionsToGraphQL(userAssignments.Divisions),
		CompanyStats: companyStats,
	}, nil
}

// buildAreaManagerProfile builds multi-company monitoring profile
func (s *AuthService) buildAreaManagerProfile(ctx context.Context, user *generated.User) (*generated.AreaManagerProfile, error) {
	// Get assigned companies
	userAssignments, err := s.masterService.GetUserAssignments(ctx, user.ID)
	if err != nil {
		return nil, fmt.Errorf("failed to get user assignments: %w", err)
	}

	// Build area statistics
	areaStats := &generated.AreaStats{
		CompaniesManaged: int32(len(userAssignments.Companies)),
		TotalEstates:     int32(len(userAssignments.Estates)),
		CrossCompanyMetrics: &generated.CrossCompanyMetrics{
			BestPerformingCompany: s.getBestPerformingCompany(userAssignments.Companies),
			AveragePerformance:    s.getCrossCompanyAveragePerformance(userAssignments.Companies),
			TotalProduction:       s.getCrossCompanyTotalProduction(userAssignments.Companies),
		},
	}

	return &generated.AreaManagerProfile{
		User:      user,
		Companies: s.convertGeneratedCompaniesToPointers(userAssignments.Companies),
		Estates:   s.convertEstatesToGraphQL(userAssignments.Estates),
		AreaStats: areaStats,
	}, nil
}

// buildManagerProfile builds estate-level management profile
func (s *AuthService) buildManagerProfile(ctx context.Context, user *generated.User) (*generated.ManagerProfile, error) {
	// Get company information
	company, err := s.masterService.GetCompanyByID(ctx, user.CompanyID, user.ID)
	if err != nil {
		return nil, fmt.Errorf("failed to get company: %w", err)
	}

	// Get assigned estates
	userAssignments, err := s.masterService.GetUserAssignments(ctx, user.ID)
	if err != nil {
		return nil, fmt.Errorf("failed to get user assignments: %w", err)
	}

	// Build manager statistics
	managerStats := &generated.ManagerStats{
		EstatesManaged:  int32(len(userAssignments.Estates)),
		TotalDivisions:  int32(s.getTotalDivisionsForEstates(userAssignments.Estates)),
		EstatePerformance: &generated.EstatePerformance{
			MonthlyTarget:     s.getEstateMonthlyTarget(userAssignments.Estates),
			ActualProduction:  s.getEstateActualProduction(userAssignments.Estates),
			Efficiency:        s.getEstateEfficiency(userAssignments.Estates),
		},
	}

	return &generated.ManagerProfile{
		User:         user,
		Company:      s.convertMasterCompanyToGraphQL(company),
		Estates:      s.convertEstatesToGraphQL(userAssignments.Estates),
		ManagerStats: managerStats,
	}, nil
}

// buildAsistenProfile builds division-level assistant management profile
func (s *AuthService) buildAsistenProfile(ctx context.Context, user *generated.User) (*generated.AsistenProfile, error) {
	// Get company information
	company, err := s.masterService.GetCompanyByID(ctx, user.CompanyID, user.ID)
	if err != nil {
		return nil, fmt.Errorf("failed to get company: %w", err)
	}

	// Get assigned divisions and estate
	userAssignments, err := s.masterService.GetUserAssignments(ctx, user.ID)
	if err != nil {
		return nil, fmt.Errorf("failed to get user assignments: %w", err)
	}

	// For Asisten, typically assigned to one estate with multiple divisions
	var estate *generated.Estate
	if len(userAssignments.Estates) > 0 {
		estate = &userAssignments.Estates[0]
	}

	// Build assistant statistics
	asistenStats := &generated.AsistenStats{
		DivisionsAssigned: int32(len(userAssignments.Divisions)),
		PendingApprovals:  int32(s.getPendingApprovalsForAsisten(user.ID)),
		DailyWorkload: &generated.AsistenWorkload{
			ApprovalsCompleted:    int32(s.getTodayApprovalsForAsisten(user.ID)),
			RejectionsToday:       int32(s.getTodayRejectionsForAsisten(user.ID)),
			AverageApprovalTime:   s.getAverageApprovalTimeForAsisten(user.ID),
		},
	}

	return &generated.AsistenProfile{
		User:          user,
		Company:       s.convertMasterCompanyToGraphQL(company),
		Estate:        estate,
		Divisions:     s.convertDivisionsToGraphQL(userAssignments.Divisions),
		AsistenStats:  asistenStats,
	}, nil
}

// buildMandorProfile builds field-level supervisor profile
func (s *AuthService) buildMandorProfile(ctx context.Context, user *generated.User) (*generated.MandorProfile, error) {
	// Get company information
	company, err := s.masterService.GetCompanyByID(ctx, user.CompanyID, user.ID)
	if err != nil {
		return nil, fmt.Errorf("failed to get company: %w", err)
	}

	// Get assigned divisions and estate
	userAssignments, err := s.masterService.GetUserAssignments(ctx, user.ID)
	if err != nil {
		return nil, fmt.Errorf("failed to get user assignments: %w", err)
	}

	// For Mandor, typically assigned to one estate with multiple divisions
	var estate *generated.Estate
	if len(userAssignments.Estates) > 0 {
		estate = &userAssignments.Estates[0]
	}

	// Build supervisor statistics
	mandorStats := &generated.MandorStats{
		DivisionsSupervised:   int32(len(userAssignments.Divisions)),
		DailyHarvestRecords:   int32(s.getTodayHarvestRecordsForMandor(user.ID)),
		FieldWorkSummary: &generated.MandorWorkload{
			RecordsCreated:       int32(s.getTodayRecordsForMandor(user.ID)),
			BlocksSupervised:     int32(s.getBlocksForMandor(user.ID)),
			QualityScoreAverage:  s.getQualityScoreForMandor(user.ID),
		},
	}

	return &generated.MandorProfile{
		User:         user,
		Company:      s.convertMasterCompanyToGraphQL(company),
		Estate:       estate,
		Divisions:    s.convertDivisionsToGraphQL(userAssignments.Divisions),
		MandorStats:  mandorStats,
	}, nil
}

// buildSatpamProfile builds security gate check profile
func (s *AuthService) buildSatpamProfile(ctx context.Context, user *generated.User) (*generated.SatpamProfile, error) {
	// Get company information
	company, err := s.masterService.GetCompanyByID(ctx, user.CompanyID, user.ID)
	if err != nil {
		return nil, fmt.Errorf("failed to get company: %w", err)
	}

	// Build gate security statistics
	gateStats := &generated.GateStats{
		DailyGateChecks:   int32(s.getTodayGateChecksForSatpam(user.ID)),
		PendingApprovals:  int32(s.getPendingGateApprovalsForSatpam(user.ID)),
		SecuritySummary: &generated.GateSecuritySummary{
			VehiclesProcessed:        int32(s.getTodayVehiclesForSatpam(user.ID)),
			SecurityIncidents:        int32(s.getTodayIncidentsForSatpam(user.ID)),
			AverageProcessingTime:    s.getAverageProcessingTimeForSatpam(user.ID),
		},
	}

	return &generated.SatpamProfile{
		User:      user,
		Company:   s.convertMasterCompanyToGraphQL(company),
		GateStats: gateStats,
	}, nil
}

// =============================================================================
// Helper methods for statistics and metrics (placeholder implementations)
// =============================================================================

// System-level metrics
func (s *AuthService) getTotalActiveUsers() int {
	var count int64
	s.db.Model(&generated.User{}).Where("is_active = ?", true).Count(&count)
	return int(count)
}

func (s *AuthService) getSystemUptimeSeconds() int {
	// Placeholder: return 24 hours uptime
	return 86400
}

func (s *AuthService) getSystemMemoryUsage() float64 {
	// Placeholder: return 65% memory usage
	return 65.0
}

func (s *AuthService) getSystemCPUUsage() float64 {
	// Placeholder: return 45% CPU usage
	return 45.0
}

func (s *AuthService) getDatabaseStatus() string {
	// Check database connection
	sqlDB, err := s.db.DB()
	if err != nil {
		return "ERROR"
	}
	if err := sqlDB.Ping(); err != nil {
		return "DISCONNECTED"
	}
	return "CONNECTED"
}

// Company-level metrics
func (s *AuthService) getCompanyActiveUsers(companyID string) int {
	var count int64
	s.db.Model(&generated.User{}).Where("company_id = ? AND is_active = ?", companyID, true).Count(&count)
	return int(count)
}

func (s *AuthService) getCompanyMonthlyHarvest(companyID string) float64 {
	// Placeholder: return mock data
	return 15000.0
}

func (s *AuthService) getCompanyAverageQuality(companyID string) float64 {
	// Placeholder: return mock data
	return 87.5
}

func (s *AuthService) getCompanyEstateEfficiency(companyID string) float64 {
	// Placeholder: return mock data
	return 92.3
}

// Area manager metrics
func (s *AuthService) getBestPerformingCompany(companies []generated.Company) string {
	if len(companies) > 0 {
		return companies[0].Nama
	}
	return "No companies"
}

func (s *AuthService) getCrossCompanyAveragePerformance(companies []generated.Company) float64 {
	return 88.5
}

func (s *AuthService) getCrossCompanyTotalProduction(companies []generated.Company) float64 {
	return 45000.0
}

// Estate manager metrics
func (s *AuthService) getTotalDivisionsForEstates(estates []generated.Estate) int {
	// Placeholder: estimate 3 divisions per estate
	return len(estates) * 3
}

func (s *AuthService) getEstateMonthlyTarget(estates []generated.Estate) float64 {
	return 12000.0
}

func (s *AuthService) getEstateActualProduction(estates []generated.Estate) float64 {
	return 11200.0
}

func (s *AuthService) getEstateEfficiency(estates []generated.Estate) float64 {
	return 93.3
}

// Assistant metrics
func (s *AuthService) getPendingApprovalsForAsisten(userID string) int {
	// Placeholder: return mock pending approvals
	return 15
}

func (s *AuthService) getTodayApprovalsForAsisten(userID string) int {
	return 28
}

func (s *AuthService) getTodayRejectionsForAsisten(userID string) int {
	return 3
}

func (s *AuthService) getAverageApprovalTimeForAsisten(userID string) float64 {
	return 4.5
}

// Supervisor metrics
func (s *AuthService) getTodayHarvestRecordsForMandor(userID string) int {
	return 45
}

func (s *AuthService) getTodayRecordsForMandor(userID string) int {
	return 45
}

func (s *AuthService) getBlocksForMandor(userID string) int {
	return 12
}

func (s *AuthService) getQualityScoreForMandor(userID string) float64 {
	return 89.2
}

// Security guard metrics
func (s *AuthService) getTodayGateChecksForSatpam(userID string) int {
	return 67
}

func (s *AuthService) getPendingGateApprovalsForSatpam(userID string) int {
	return 8
}

func (s *AuthService) getTodayVehiclesForSatpam(userID string) int {
	return 67
}

func (s *AuthService) getTodayIncidentsForSatpam(userID string) int {
	return 1
}

func (s *AuthService) getAverageProcessingTimeForSatpam(userID string) float64 {
	return 3.2
}

// Helper conversion methods
func (s *AuthService) convertMasterCompanyToGraphQL(company *masterModels.Company) *generated.Company {
	if company == nil {
		return nil
	}
	return &generated.Company{
		ID:   company.ID,
		Nama: company.Nama,
		// Add other fields as needed
	}
}

// Helper functions for assignment conversion
func (s *AuthService) convertCompaniesToGraphQL(companies []*masterModels.Company) []*generated.Company {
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

func (s *AuthService) convertEstatesToGraphQL(estates []generated.Estate) []*generated.Estate {
	result := make([]*generated.Estate, len(estates))
	for i, estate := range estates {
		result[i] = &estate
	}
	return result
}

func (s *AuthService) convertDivisionsToGraphQL(divisions []generated.Division) []*generated.Division {
	result := make([]*generated.Division, len(divisions))
	for i, division := range divisions {
		result[i] = &division
	}
	return result
}

func (s *AuthService) convertGeneratedCompaniesToPointers(companies []generated.Company) []*generated.Company {
	result := make([]*generated.Company, len(companies))
	for i, company := range companies {
		result[i] = &company
	}
	return result
}

// Helper functions
func stringValue(s *string) string {
	if s == nil {
		return ""
	}
	return *s
}

func timePtr(t time.Time) *time.Time {
	return &t
}

// RefreshToken refreshes access tokens using a valid refresh token
func (s *AuthService) RefreshToken(ctx context.Context, input generated.RefreshTokenInput) (*generated.AuthPayload, error) {
	// Validate refresh token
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
		return nil, fmt.Errorf("token refresh failed: %w", err)
	}

	// Get user from token claims
	claims, err := s.jwtService.ValidateRefreshToken(input.RefreshToken, deviceID)
	if err != nil {
		return nil, fmt.Errorf("invalid refresh token: %w", err)
	}

	// Get user details
	user, err := s.GetMe(ctx, claims.UserID)
	if err != nil {
		return nil, fmt.Errorf("failed to get user: %w", err)
	}

	assignments := s.convertAssignmentsToGraphQL(user)

	return &generated.AuthPayload{
		AccessToken:      tokenSet.AccessToken,
		RefreshToken:     tokenSet.RefreshToken,
		OfflineToken:     &tokenSet.OfflineToken,
		TokenType:        tokenSet.TokenType,
		ExpiresIn:        int32(tokenSet.ExpiresIn),
		ExpiresAt:        tokenSet.ExpiresAt,
		RefreshExpiresAt: tokenSet.RefreshExpiresAt,
		OfflineExpiresAt: tokenSet.OfflineExpiresAt,
		User:             user,
		Assignments:      assignments,
	}, nil
}

// Logout revokes current session token
func (s *AuthService) Logout(ctx context.Context, token string) (bool, error) {
	if err := s.jwtService.RevokeToken(token); err != nil {
		return false, fmt.Errorf("failed to logout: %w", err)
	}
	return true, nil
}

// LogoutAllDevices revokes all tokens for a user
func (s *AuthService) LogoutAllDevices(ctx context.Context, userID string) (bool, error) {
	if err := s.jwtService.RevokeAllUserTokens(userID); err != nil {
		return false, fmt.Errorf("failed to logout all devices: %w", err)
	}
	return true, nil
}

// ChangePassword changes user password with validation
func (s *AuthService) ChangePassword(ctx context.Context, userID string, input generated.ChangePasswordInput) (bool, error) {
	// Get current password hash from users table
	var userWithPassword struct {
		ID           string `gorm:"column:id"`
		PasswordHash string `gorm:"column:password"`
	}
	if err := s.db.Table("users").Select("id, password").Where("id = ?", userID).First(&userWithPassword).Error; err != nil {
		return false, fmt.Errorf("failed to retrieve password hash: %w", err)
	}

	// Verify current password
	isValid, err := s.passwordService.VerifyPassword(input.CurrentPassword, userWithPassword.PasswordHash)
	if err != nil || !isValid {
		return false, fmt.Errorf("current password is incorrect")
	}

	// Validate new password
	if input.NewPassword != input.ConfirmPassword {
		return false, fmt.Errorf("password confirmation does not match")
	}

	if err := s.passwordService.IsValidPassword(input.NewPassword); err != nil {
		return false, fmt.Errorf("new password validation failed: %w", err)
	}

	// Hash new password
	hashedPassword, err := s.passwordService.HashPassword(input.NewPassword)
	if err != nil {
		return false, fmt.Errorf("failed to hash new password: %w", err)
	}

	// Update password in users table
	if err := s.db.Table("users").Where("id = ?", userID).Updates(map[string]interface{}{
		"password":   hashedPassword,
		"updated_at": time.Now(),
	}).Error; err != nil {
		return false, fmt.Errorf("failed to update password: %w", err)
	}

	// Logout from other devices if requested
	if input.LogoutOtherDevices != nil && *input.LogoutOtherDevices {
		go func() {
			s.jwtService.RevokeAllUserTokens(userID)
		}()
	}

	return true, nil
}

// GetMyDevices gets user's bound devices
func (s *AuthService) GetMyDevices(ctx context.Context, userID string) ([]*generated.Device, error) {
	devices, err := s.deviceService.GetUserDevices(userID)
	if err != nil {
		return nil, fmt.Errorf("failed to get user devices: %w", err)
	}

	gqlDevices := make([]*generated.Device, len(devices))
	for i, device := range devices {
		gqlDevices[i] = s.convertDeviceToGraphQL(&device)
	}

	return gqlDevices, nil
}

// BindDevice binds a new device to user account
func (s *AuthService) BindDevice(ctx context.Context, userID string, input generated.DeviceBindInput) (*generated.DeviceResponse, error) {
	// Create device registration request
	deviceReq := &DeviceRegistrationRequest{
		DeviceID:          input.DeviceID,
		DeviceFingerprint: input.DeviceFingerprint,
		Platform:          s.convertPlatformToModels(input.Platform),
		RememberDevice:    true,
	}

	if input.DeviceInfo != nil {
		deviceReq.DeviceInfo = models.DeviceInfo{
			Model:      input.DeviceInfo.Model,
			OSVersion:  input.DeviceInfo.OsVersion,
			AppVersion: input.DeviceInfo.AppVersion,
			DeviceName: stringValue(input.DeviceInfo.DeviceName),
		}
	}

	if input.BiometricHash != nil {
		deviceReq.BiometricHash = input.BiometricHash
	}

	// Register device
	result, err := s.deviceService.RegisterOrUpdateDevice(userID, deviceReq)
	if err != nil {
		return nil, fmt.Errorf("device binding failed: %w", err)
	}

	return &generated.DeviceResponse{
		Success:    true,
		Message:    "Device bound successfully",
		Device:     s.convertDeviceToGraphQL(result.DeviceBinding),
		TrustLevel: &result.TrustLevel,
	}, nil
}

// UnbindDevice removes device binding
func (s *AuthService) UnbindDevice(ctx context.Context, userID, deviceID string) (bool, error) {
	if err := s.deviceService.UnbindDevice(userID, deviceID); err != nil {
		return false, fmt.Errorf("failed to unbind device: %w", err)
	}
	return true, nil
}

// Helper functions

func (s *AuthService) convertDeviceToGraphQL(device *models.DeviceBinding) *generated.Device {
	trustLevel := "unknown"
	if device.IsTrusted {
		trustLevel = "trusted"
	} else if device.IsAuthorized {
		trustLevel = "authorized"
	}

	return &generated.Device{
		ID:                device.ID,
		DeviceID:          device.DeviceID,
		DeviceFingerprint: device.DeviceFingerprint,
		Platform:          s.convertPlatformToGraphQL(device.Platform),
		DeviceInfo:        s.convertDeviceInfoToGraphQL(&device.DeviceInfo),
		TrustLevel:        trustLevel,
		IsTrusted:         device.IsTrusted,
		IsAuthorized:      device.IsAuthorized,
		LastSeenAt:        device.LastSeenAt,
		CreatedAt:         device.CreatedAt,
		UpdatedAt:         device.UpdatedAt,
	}
}

func (s *AuthService) convertDeviceInfoToGraphQL(deviceInfo *models.DeviceInfo) *generated.DeviceInfo {
	var deviceName *string
	if deviceInfo.DeviceName != "" {
		deviceName = &deviceInfo.DeviceName
	}
	
	return &generated.DeviceInfo{
		Model:      deviceInfo.Model,
		OsVersion:  deviceInfo.OSVersion,
		AppVersion: deviceInfo.AppVersion,
		DeviceName: deviceName,
	}
}

func (s *AuthService) convertPlatformToGraphQL(platform models.PlatformType) generated.PlatformType {
	switch platform {
	case models.PlatformAndroid:
		return generated.PlatformTypeAndroid
	case models.PlatformIOS:
		return generated.PlatformTypeIos
	default:
		return generated.PlatformTypeWeb
	}
}

func (s *AuthService) convertPlatformToModels(platform generated.PlatformType) models.PlatformType {
	switch platform {
	case generated.PlatformTypeAndroid:
		return models.PlatformAndroid
	case generated.PlatformTypeIos:
		return models.PlatformIOS
	default:
		return models.PlatformWeb
	}
}
