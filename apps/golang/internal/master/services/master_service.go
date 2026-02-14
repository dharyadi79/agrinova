package services

import (
	"context"
	"fmt"
	"strings"
	"time"

	"github.com/go-playground/validator/v10"
	"github.com/google/uuid"
	"gorm.io/gorm"

	"agrinovagraphql/server/internal/graphql/domain/auth"
	"agrinovagraphql/server/internal/graphql/domain/master"
	"agrinovagraphql/server/internal/master/models"
	"agrinovagraphql/server/internal/master/repositories"
)

// MasterService defines the interface for master data business logic
type MasterService interface {
	// Company operations
	CreateCompany(ctx context.Context, req *models.CreateCompanyRequest, creatorID string) (*models.Company, error)
	GetCompanyByID(ctx context.Context, id string, userID string) (*models.Company, error)
	GetCompanies(ctx context.Context, filters *models.MasterFilters, userID string) ([]*models.Company, error)
	CountCompanies(ctx context.Context, filters *models.MasterFilters, userID string) (int64, error)
	UpdateCompany(ctx context.Context, req *models.UpdateCompanyRequest, updaterID string) (*models.Company, error)
	DeleteCompany(ctx context.Context, id string, deleterID string) error

	// Estate operations
	CreateEstate(ctx context.Context, req *models.CreateEstateRequest, creatorID string) (*models.Estate, error)
	GetEstateByID(ctx context.Context, id string, userID string) (*models.Estate, error)
	GetEstates(ctx context.Context, filters *models.MasterFilters, userID string) ([]*models.Estate, error)
	UpdateEstate(ctx context.Context, req *models.UpdateEstateRequest, updaterID string) (*models.Estate, error)
	DeleteEstate(ctx context.Context, id string, deleterID string) error

	// Block operations
	CreateBlock(ctx context.Context, req *models.CreateBlockRequest, creatorID string) (*models.Block, error)
	GetBlockByID(ctx context.Context, id string, userID string) (*models.Block, error)
	GetBlocks(ctx context.Context, filters *models.MasterFilters, userID string) ([]*models.Block, error)
	UpdateBlock(ctx context.Context, req *models.UpdateBlockRequest, updaterID string) (*models.Block, error)
	DeleteBlock(ctx context.Context, id string, deleterID string) error

	// Division operations
	CreateDivision(ctx context.Context, req *models.CreateDivisionRequest, creatorID string) (*models.Division, error)
	GetDivisionByID(ctx context.Context, id string, userID string) (*models.Division, error)
	GetDivisions(ctx context.Context, filters *models.MasterFilters, userID string) ([]*models.Division, error)
	UpdateDivision(ctx context.Context, req *models.UpdateDivisionRequest, updaterID string) (*models.Division, error)
	DeleteDivision(ctx context.Context, id string, deleterID string) error

	// Assignment operations
	AssignUserToEstate(ctx context.Context, req *models.AssignUserToEstateRequest, assignerID string) (*models.UserEstateAssignment, error)
	AssignUserToDivision(ctx context.Context, req *models.AssignUserToDivisionRequest, assignerID string) (*models.UserDivisionAssignment, error)
	AssignUserToCompany(ctx context.Context, req *models.AssignUserToCompanyRequest, assignerID string) (*models.UserCompanyAssignment, error)
	RemoveEstateAssignment(ctx context.Context, id string, removerID string) error
	RemoveDivisionAssignment(ctx context.Context, id string, removerID string) error
	RemoveCompanyAssignment(ctx context.Context, id string, removerID string) error

	GetEstateAssignments(ctx context.Context, userID string) ([]*models.UserEstateAssignment, error)
	GetDivisionAssignments(ctx context.Context, userID string) ([]*models.UserDivisionAssignment, error)
	GetCompanyAssignments(ctx context.Context, userID string) ([]*models.UserCompanyAssignment, error)
	GetUserAssignments(ctx context.Context, userID string) (*models.UserAssignmentsResponse, error)

	// Validation and utility methods
	ValidateCompanyAccess(ctx context.Context, userID string, companyID string) error
	ValidateEstateAccess(ctx context.Context, userID string, estateID string) error
	ValidateDivisionAccess(ctx context.Context, userID string, divisionID string) error
	ValidateUserRole(userRole auth.UserRole, allowedRoles []auth.UserRole) error
	GetMasterDataStatistics(ctx context.Context, userID string, companyID *string) (*models.MasterDataStatistics, error)
}

// masterService implements MasterService interface
type masterService struct {
	repo      repositories.MasterRepository
	validator *validator.Validate
	db        *gorm.DB
}

// NewMasterService creates a new master service
func NewMasterService(repo repositories.MasterRepository, db *gorm.DB) MasterService {
	return &masterService{
		repo:      repo,
		validator: validator.New(),
		db:        db,
	}
}

// Company operations

func (s *masterService) CreateCompany(ctx context.Context, req *models.CreateCompanyRequest, creatorID string) (*models.Company, error) {
	// Validate input
	if err := s.validator.Struct(req); err != nil {
		return nil, models.NewMasterDataError(models.ErrCodeInvalidInput, "invalid input data", "")
	}

	// Check if creator has permission (only Super Admin can create companies)
	creator, err := s.getUserByID(ctx, creatorID)
	if err != nil {
		return nil, err
	}

	if creator.Role != auth.UserRoleSuperAdmin {
		return nil, models.NewMasterDataError(models.ErrCodePermissionDenied, "only super admin can create companies", "")
	}

	// Create company
	company := &master.Company{
		ID:          uuid.New().String(),
		Name:        req.Name,
		CompanyCode: req.CompanyCode,
		Description: &req.Description,
		LogoURL:     &req.LogoURL,
		Address:     &req.Address,
		Phone:       &req.Phone,
		Status:      master.CompanyStatusActive,
		IsActive:    true,
		CreatedAt:   time.Now(),
		UpdatedAt:   time.Now(),
	}

	if req.Status != nil {
		company.Status = *req.Status
	}
	if req.IsActive != nil {
		company.IsActive = *req.IsActive
	}

	if req.Status != nil {
		company.Status = *req.Status
	}
	if req.IsActive != nil {
		company.IsActive = *req.IsActive
	}

	if err := s.repo.CreateCompany(ctx, company); err != nil {
		if strings.Contains(err.Error(), "duplicate") {
			return nil, models.NewMasterDataError(models.ErrCodeDuplicateEntry, "company name already exists", "nama")
		}
		return nil, fmt.Errorf("failed to create company: %w", err)
	}

	return s.repo.GetCompanyByID(ctx, company.ID)
}

func (s *masterService) GetCompanyByID(ctx context.Context, id string, userID string) (*models.Company, error) {
	// Validate access
	if err := s.ValidateCompanyAccess(ctx, userID, id); err != nil {
		return nil, err
	}

	company, err := s.repo.GetCompanyByID(ctx, id)
	if err != nil {
		if err == gorm.ErrRecordNotFound {
			return nil, models.NewMasterDataError(models.ErrCodeNotFound, "company not found", "id")
		}
		return nil, fmt.Errorf("failed to get company: %w", err)
	}

	return company, nil
}

func (s *masterService) GetCompanies(ctx context.Context, filters *models.MasterFilters, userID string) ([]*models.Company, error) {
	user, err := s.getUserByID(ctx, userID)
	if err != nil {
		return nil, err
	}

	// Filter based on user role and assignments
	if filters == nil {
		filters = &models.MasterFilters{}
	}

	// Apply company-level access control
	switch user.Role {
	case auth.UserRoleSuperAdmin:
		// Super admin can see all companies
	case auth.UserRoleAreaManager:
		// Area manager can see assigned companies
		assignments, err := s.repo.GetUserCompanyAssignments(ctx, userID)
		if err != nil {
			return nil, err
		}
		if len(assignments) == 0 {
			return []*models.Company{}, nil
		}
		// This would require additional logic to filter by assigned companies
	default:
		// Other roles can only see their own company
		var assignments []*models.UserCompanyAssignment
		assignments, err = s.repo.GetUserCompanyAssignments(ctx, userID)
		if err != nil {
			return nil, err
		}
		if len(assignments) > 0 {
			filters.CompanyID = &assignments[0].CompanyID
		} else {
			return []*models.Company{}, nil
		}
	}

	return s.repo.GetCompanies(ctx, filters)
}

func (s *masterService) CountCompanies(ctx context.Context, filters *models.MasterFilters, userID string) (int64, error) {
	user, err := s.getUserByID(ctx, userID)
	if err != nil {
		return 0, err
	}

	// Filter based on user role and assignments
	if filters == nil {
		filters = &models.MasterFilters{}
	}

	// Apply company-level access control
	switch user.Role {
	case auth.UserRoleSuperAdmin:
		// Super admin can see all companies
	default:
		// Other roles can only see their own company
		var assignments []*models.UserCompanyAssignment
		assignments, err = s.repo.GetUserCompanyAssignments(ctx, userID)
		if err != nil {
			return 0, err
		}
		if len(assignments) > 0 {
			filters.CompanyID = &assignments[0].CompanyID
		} else {
			return 0, nil
		}
	}

	return s.repo.CountCompanies(ctx, filters)
}

func (s *masterService) UpdateCompany(ctx context.Context, req *models.UpdateCompanyRequest, updaterID string) (*models.Company, error) {
	// Validate input
	if err := s.validator.Struct(req); err != nil {
		return nil, models.NewMasterDataError(models.ErrCodeInvalidInput, "invalid input data", "")
	}

	// Get existing company
	company, err := s.repo.GetCompanyByID(ctx, req.ID)
	if err != nil {
		if err == gorm.ErrRecordNotFound {
			return nil, models.NewMasterDataError(models.ErrCodeNotFound, "company not found", "id")
		}
		return nil, fmt.Errorf("failed to get company: %w", err)
	}

	// Validate access
	if err := s.ValidateCompanyAccess(ctx, updaterID, req.ID); err != nil {
		return nil, err
	}

	// Update fields
	if req.Name != nil {
		company.Name = *req.Name
	}
	if req.CompanyCode != nil {
		company.CompanyCode = *req.CompanyCode
	}
	if req.Description != nil {
		company.Description = req.Description
	}
	if req.LogoURL != nil {
		company.LogoURL = req.LogoURL
	}
	if req.Address != nil {
		company.Address = req.Address
	}
	if req.Phone != nil {
		company.Phone = req.Phone
	}
	if req.Status != nil {
		company.Status = master.CompanyStatus(*req.Status)
	}
	if req.IsActive != nil {
		company.IsActive = *req.IsActive
	}

	if err := s.repo.UpdateCompany(ctx, company); err != nil {
		return nil, fmt.Errorf("failed to update company: %w", err)
	}

	return s.repo.GetCompanyByID(ctx, company.ID)
}

func (s *masterService) DeleteCompany(ctx context.Context, id string, deleterID string) error {
	// Check if deleter has permission (only Super Admin can delete companies)
	deleter, err := s.getUserByID(ctx, deleterID)
	if err != nil {
		return err
	}

	if deleter.Role != auth.UserRoleSuperAdmin {
		return models.NewMasterDataError(models.ErrCodePermissionDenied, "only super admin can delete companies", "")
	}

	// Check if company exists
	company, err := s.repo.GetCompanyByID(ctx, id)
	if err != nil {
		if err == gorm.ErrRecordNotFound {
			return models.NewMasterDataError(models.ErrCodeNotFound, "company not found", "id")
		}
		return fmt.Errorf("failed to get company: %w", err)
	}

	// Check for estate dependencies
	if len(company.Estates) > 0 {
		return models.NewMasterDataError(models.ErrCodeDependencyExists, "company has estates", "")
	}

	// Check for user dependencies via separate query (users are related via assignments, not direct FK)
	var userCount int64
	if err := s.db.Table("users").Where("company_id = ?", id).Count(&userCount).Error; err != nil {
		return fmt.Errorf("failed to check user dependencies: %w", err)
	}
	if userCount > 0 {
		return models.NewMasterDataError(models.ErrCodeDependencyExists, "company has users", "")
	}

	return s.repo.DeleteCompany(ctx, id)
}

// Estate operations

func (s *masterService) CreateEstate(ctx context.Context, req *models.CreateEstateRequest, creatorID string) (*models.Estate, error) {
	// Validate input
	if err := s.validator.Struct(req); err != nil {
		return nil, models.NewMasterDataError(models.ErrCodeInvalidInput, "invalid input data", "")
	}

	// Validate access to company
	if err := s.ValidateCompanyAccess(ctx, creatorID, req.CompanyID); err != nil {
		return nil, err
	}

	// Check if creator has permission
	creator, err := s.getUserByID(ctx, creatorID)
	if err != nil {
		return nil, err
	}

	allowedRoles := []auth.UserRole{auth.UserRoleSuperAdmin, auth.UserRoleCompanyAdmin}
	if err := s.ValidateUserRole(creator.Role, allowedRoles); err != nil {
		return nil, err
	}

	// Create estate
	estate := &models.Estate{
		Name:      req.Name,
		Code:      req.Code,
		Location:  &req.Location,
		LuasHa:    req.LuasHa,
		CompanyID: req.CompanyID,
		CreatedAt: time.Now(),
		UpdatedAt: time.Now(),
	}

	if err := s.repo.CreateEstate(ctx, estate); err != nil {
		return nil, fmt.Errorf("failed to create estate: %w", err)
	}

	return s.repo.GetEstateByID(ctx, estate.ID)
}

func (s *masterService) GetEstateByID(ctx context.Context, id string, userID string) (*models.Estate, error) {
	// Validate access
	if err := s.ValidateEstateAccess(ctx, userID, id); err != nil {
		return nil, err
	}

	estate, err := s.repo.GetEstateByID(ctx, id)
	if err != nil {
		if err == gorm.ErrRecordNotFound {
			return nil, models.NewMasterDataError(models.ErrCodeNotFound, "estate not found", "id")
		}
		return nil, fmt.Errorf("failed to get estate: %w", err)
	}

	return estate, nil
}

func (s *masterService) GetEstates(ctx context.Context, filters *models.MasterFilters, userID string) ([]*models.Estate, error) {
	user, err := s.getUserByID(ctx, userID)
	if err != nil {
		return nil, err
	}

	// Filter based on user role and assignments
	if filters == nil {
		filters = &models.MasterFilters{}
	}

	// Apply estate-level access control
	switch user.Role {
	case auth.UserRoleSuperAdmin:
		// Super admin can see all estates
	case auth.UserRoleAreaManager:
		// Area manager can see estates in assigned companies
		companyAssignments, err := s.repo.GetUserCompanyAssignments(ctx, userID)
		if err != nil {
			return nil, err
		}
		if len(companyAssignments) == 0 {
		}
	case auth.UserRoleManager:
		// Manager can see assigned estates
		// This would require getting assigned estates and filtering
	default:
		// Other roles can only see estates in their company
		assignments, err := s.repo.GetUserCompanyAssignments(ctx, userID)
		if err != nil {
			return nil, err
		}
		if len(assignments) > 0 {
			filters.CompanyID = &assignments[0].CompanyID
		} else {
			return []*models.Estate{}, nil
		}
	}

	return s.repo.GetEstates(ctx, filters)
}
func (s *masterService) UpdateEstate(ctx context.Context, req *models.UpdateEstateRequest, updaterID string) (*models.Estate, error) {
	// Validate input
	if err := s.validator.Struct(req); err != nil {
		return nil, models.NewMasterDataError(models.ErrCodeInvalidInput, "invalid input data", "")
	}

	// Validate access
	if err := s.ValidateEstateAccess(ctx, updaterID, req.ID); err != nil {
		return nil, err
	}

	// Get existing estate
	estate, err := s.repo.GetEstateByID(ctx, req.ID)
	if err != nil {
		if err == gorm.ErrRecordNotFound {
			return nil, models.NewMasterDataError(models.ErrCodeNotFound, "estate not found", "id")
		}
		return nil, fmt.Errorf("failed to get estate: %w", err)
	}

	// Update fields
	if req.Name != nil {
		estate.Name = *req.Name
	}
	if req.Code != nil {
		estate.Code = *req.Code
	}
	if req.Location != nil {
		estate.Location = req.Location
	}
	if req.LuasHa != nil {
		estate.LuasHa = req.LuasHa
	}

	if err := s.repo.UpdateEstate(ctx, estate); err != nil {
		return nil, fmt.Errorf("failed to update estate: %w", err)
	}

	return s.repo.GetEstateByID(ctx, estate.ID)
}

func (s *masterService) DeleteEstate(ctx context.Context, id string, deleterID string) error {
	// Validate access
	if err := s.ValidateEstateAccess(ctx, deleterID, id); err != nil {
		return err
	}

	// Check if estate exists and get dependencies
	estate, err := s.repo.GetEstateByID(ctx, id)
	if err != nil {
		if err == gorm.ErrRecordNotFound {
			return models.NewMasterDataError(models.ErrCodeNotFound, "estate not found", "id")
		}
		return fmt.Errorf("failed to get estate: %w", err)
	}

	// Check for dependencies
	if len(estate.Divisions) > 0 {
		return models.NewMasterDataError(models.ErrCodeDependencyExists, "estate has dependencies (divisions)", "")
	}

	return s.repo.DeleteEstate(ctx, id)
}

// Block operations (similar pattern as estates)
func (s *masterService) CreateBlock(ctx context.Context, req *models.CreateBlockRequest, creatorID string) (*models.Block, error) {
	// Validate input
	if err := s.validator.Struct(req); err != nil {
		return nil, models.NewMasterDataError(models.ErrCodeInvalidInput, "invalid input data", "")
	}

	// Validate access to division (which includes estate access)
	if err := s.ValidateDivisionAccess(ctx, creatorID, req.DivisionID); err != nil {
		return nil, err
	}

	// Create block
	block := &models.Block{
		BlockCode:    req.BlockCode,
		Name:         req.Name,
		LuasHa:       req.LuasHa,
		CropType:     &req.CropType,
		PlantingYear: convertIntToInt32Ptr(req.PlantingYear),
		DivisionID:   req.DivisionID,
		CreatedAt:    time.Now(),
		UpdatedAt:    time.Now(),
	}

	if err := s.repo.CreateBlock(ctx, block); err != nil {
		if strings.Contains(err.Error(), "duplicate") {
			return nil, models.NewMasterDataError(models.ErrCodeDuplicateEntry, "block code already exists in division", "kode_blok")
		}
		return nil, fmt.Errorf("failed to create block: %w", err)
	}

	return s.repo.GetBlockByID(ctx, block.ID)
}

func (s *masterService) GetBlockByID(ctx context.Context, id string, userID string) (*models.Block, error) {
	block, err := s.repo.GetBlockByID(ctx, id)
	if err != nil {
		if err == gorm.ErrRecordNotFound {
			return nil, models.NewMasterDataError(models.ErrCodeNotFound, "block not found", "id")
		}
		return nil, fmt.Errorf("failed to get block: %w", err)
	}

	// Validate access to the division
	if err := s.ValidateDivisionAccess(ctx, userID, block.DivisionID); err != nil {
		return nil, err
	}

	return block, nil
}

func (s *masterService) GetBlocks(ctx context.Context, filters *models.MasterFilters, userID string) ([]*models.Block, error) {
	user, err := s.getUserByID(ctx, userID)
	if err != nil {
		return nil, err
	}

	// Filter based on user role and assignments
	if filters == nil {
		filters = &models.MasterFilters{}
	}

	// Apply access control based on user role
	switch user.Role {
	case auth.UserRoleSuperAdmin:
		// Super admin can see all blocks
	default:
		// Other roles see blocks in their company
		if filters.CompanyID == nil {
			assignments, err := s.repo.GetUserCompanyAssignments(ctx, userID)
			if err != nil {
				return nil, err
			}
			if len(assignments) > 0 {
				filters.CompanyID = &assignments[0].CompanyID
			} else {
				return []*models.Block{}, nil
			}
		}
	}

	return s.repo.GetBlocks(ctx, filters)
}

func (s *masterService) UpdateBlock(ctx context.Context, req *models.UpdateBlockRequest, updaterID string) (*models.Block, error) {
	// Validate input
	if err := s.validator.Struct(req); err != nil {
		return nil, models.NewMasterDataError(models.ErrCodeInvalidInput, "invalid input data", "")
	}

	// Get existing block
	block, err := s.repo.GetBlockByID(ctx, req.ID)
	if err != nil {
		if err == gorm.ErrRecordNotFound {
			return nil, models.NewMasterDataError(models.ErrCodeNotFound, "block not found", "id")
		}
		return nil, fmt.Errorf("failed to get block: %w", err)
	}

	// Validate access to division
	if err := s.ValidateDivisionAccess(ctx, updaterID, block.DivisionID); err != nil {
		return nil, err
	}

	// Update fields
	if req.BlockCode != nil {
		block.BlockCode = *req.BlockCode
	}
	if req.Name != nil {
		block.Name = *req.Name
	}
	if req.LuasHa != nil {
		block.LuasHa = req.LuasHa
	}
	if req.CropType != nil {
		block.CropType = req.CropType
	}
	if req.PlantingYear != nil {
		block.PlantingYear = convertIntToInt32Ptr(req.PlantingYear)
	}

	if err := s.repo.UpdateBlock(ctx, block); err != nil {
		return nil, fmt.Errorf("failed to update block: %w", err)
	}

	return s.repo.GetBlockByID(ctx, block.ID)
}

func (s *masterService) DeleteBlock(ctx context.Context, id string, deleterID string) error {
	// Get block to check division access
	block, err := s.repo.GetBlockByID(ctx, id)
	if err != nil {
		if err == gorm.ErrRecordNotFound {
			return models.NewMasterDataError(models.ErrCodeNotFound, "block not found", "id")
		}
		return fmt.Errorf("failed to get block: %w", err)
	}

	// Validate access to division
	if err := s.ValidateDivisionAccess(ctx, deleterID, block.DivisionID); err != nil {
		return err
	}

	return s.repo.DeleteBlock(ctx, id)
}

// Division operations (similar pattern)
func (s *masterService) CreateDivision(ctx context.Context, req *models.CreateDivisionRequest, creatorID string) (*models.Division, error) {
	// Validate input
	if err := s.validator.Struct(req); err != nil {
		return nil, models.NewMasterDataError(models.ErrCodeInvalidInput, "invalid input data", "")
	}

	// Validate access to estate
	if err := s.ValidateEstateAccess(ctx, creatorID, req.EstateID); err != nil {
		return nil, err
	}

	// Create division
	division := &models.Division{
		Name:      req.Name,
		Code:      req.Code,
		EstateID:  req.EstateID,
		CreatedAt: time.Now(),
		UpdatedAt: time.Now(),
	}

	if err := s.repo.CreateDivision(ctx, division); err != nil {
		if strings.Contains(err.Error(), "duplicate") {
			return nil, models.NewMasterDataError(models.ErrCodeDuplicateEntry, "division code already exists in estate", "kode")
		}
		return nil, fmt.Errorf("failed to create division: %w", err)
	}

	return s.repo.GetDivisionByID(ctx, division.ID)
}

func (s *masterService) GetDivisionByID(ctx context.Context, id string, userID string) (*models.Division, error) {
	division, err := s.repo.GetDivisionByID(ctx, id)
	if err != nil {
		if err == gorm.ErrRecordNotFound {
			return nil, models.NewMasterDataError(models.ErrCodeNotFound, "division not found", "id")
		}
		return nil, fmt.Errorf("failed to get division: %w", err)
	}

	// Validate access to the estate
	if err := s.ValidateEstateAccess(ctx, userID, division.EstateID); err != nil {
		return nil, err
	}

	return division, nil
}

func (s *masterService) GetDivisions(ctx context.Context, filters *models.MasterFilters, userID string) ([]*models.Division, error) {
	user, err := s.getUserByID(ctx, userID)
	if err != nil {
		return nil, err
	}

	// Filter based on user role and assignments
	if filters == nil {
		filters = &models.MasterFilters{}
	}

	// Apply access control based on user role
	switch user.Role {
	case auth.UserRoleSuperAdmin:
		// Super admin can see all divisions
	default:
		// Other roles see divisions in their company
		if filters.CompanyID == nil {
			assignments, err := s.repo.GetUserCompanyAssignments(ctx, userID)
			if err != nil {
				return nil, err
			}
			if len(assignments) > 0 {
				filters.CompanyID = &assignments[0].CompanyID
			} else {
				return []*models.Division{}, nil
			}
		}
	}

	return s.repo.GetDivisions(ctx, filters)
}

func (s *masterService) UpdateDivision(ctx context.Context, req *models.UpdateDivisionRequest, updaterID string) (*models.Division, error) {
	// Validate input
	if err := s.validator.Struct(req); err != nil {
		return nil, models.NewMasterDataError(models.ErrCodeInvalidInput, "invalid input data", "")
	}

	// Get existing division
	division, err := s.repo.GetDivisionByID(ctx, req.ID)
	if err != nil {
		if err == gorm.ErrRecordNotFound {
			return nil, models.NewMasterDataError(models.ErrCodeNotFound, "division not found", "id")
		}
		return nil, fmt.Errorf("failed to get division: %w", err)
	}

	// Validate access to estate
	if err := s.ValidateEstateAccess(ctx, updaterID, division.EstateID); err != nil {
		return nil, err
	}

	// Update fields
	if req.Name != nil {
		division.Name = *req.Name
	}
	if req.Code != nil {
		division.Code = *req.Code
	}

	if err := s.repo.UpdateDivision(ctx, division); err != nil {
		return nil, fmt.Errorf("failed to update division: %w", err)
	}

	return s.repo.GetDivisionByID(ctx, division.ID)
}

func (s *masterService) DeleteDivision(ctx context.Context, id string, deleterID string) error {
	// Get division to check estate access
	division, err := s.repo.GetDivisionByID(ctx, id)
	if err != nil {
		if err == gorm.ErrRecordNotFound {
			return models.NewMasterDataError(models.ErrCodeNotFound, "division not found", "id")
		}
		return fmt.Errorf("failed to get division: %w", err)
	}

	// Validate access to estate
	if err := s.ValidateEstateAccess(ctx, deleterID, division.EstateID); err != nil {
		return err
	}

	return s.repo.DeleteDivision(ctx, id)
}

// Assignment operations

func (s *masterService) AssignUserToEstate(ctx context.Context, req *models.AssignUserToEstateRequest, assignerID string) (*models.UserEstateAssignment, error) {
	// Validate input
	if err := s.validator.Struct(req); err != nil {
		return nil, models.NewMasterDataError(models.ErrCodeInvalidInput, "invalid input data", "")
	}

	// Validate access
	if err := s.ValidateEstateAccess(ctx, assignerID, req.EstateID); err != nil {
		return nil, err
	}

	// Get user to validate role
	user, err := s.getUserByID(ctx, req.UserID)
	if err != nil {
		return nil, models.NewMasterDataError(models.ErrCodeNotFound, "user not found", "user_id")
	}

	// Allow Manager, ASISTEN, and MANDOR to be assigned to estates
	allowedRoles := []auth.UserRole{
		auth.UserRoleManager,
		auth.UserRoleAsisten,
		auth.UserRoleMandor,
	}
	if err := s.ValidateUserRole(user.Role, allowedRoles); err != nil {
		return nil, models.NewMasterDataError(models.ErrCodeInvalidInput, "only managers, asisten, or mandor can be assigned to estates", "user_id")
	}

	// MANDATORY DIVISION CHECK for ASISTEN and MANDOR
	if user.Role == auth.UserRoleAsisten || user.Role == auth.UserRoleMandor {
		divisionAssignments, err := s.repo.GetUserDivisionAssignments(ctx, req.UserID)
		if err != nil {
			return nil, fmt.Errorf("failed to check division assignments: %w", err)
		}

		// Check if user has at least 1 active division assignment
		hasActiveDivision := false
		for _, assignment := range divisionAssignments {
			if assignment.IsActive {
				hasActiveDivision = true
				break
			}
		}

		if !hasActiveDivision {
			return nil, models.NewMasterDataError(
				models.ErrCodeBusinessRuleViolation,
				"ASISTEN and MANDOR must have at least one active division assignment before estate assignment",
				"user_id",
			)
		}
	}

	// Check for existing active assignment
	existingAssignments, err := s.repo.GetEstateAssignments(ctx, &req.UserID, &req.EstateID)
	if err != nil {
		return nil, fmt.Errorf("failed to check existing assignments: %w", err)
	}

	for _, assignment := range existingAssignments {
		if assignment.IsActive {
			return nil, models.NewMasterDataError(models.ErrCodeAssignmentConflict, "user already assigned to this estate", "")
		}
	}

	// Create assignment
	assignment := &models.UserEstateAssignment{
		UserID:     req.UserID,
		EstateID:   req.EstateID,
		IsActive:   true,
		AssignedBy: &assignerID,
		AssignedAt: time.Now(),
		CreatedAt:  time.Now(),
		UpdatedAt:  time.Now(),
	}

	if err := s.repo.CreateEstateAssignment(ctx, assignment); err != nil {
		return nil, fmt.Errorf("failed to create estate assignment: %w", err)
	}

	return s.repo.GetEstateAssignmentByID(ctx, assignment.ID)
}

func (s *masterService) AssignUserToDivision(ctx context.Context, req *models.AssignUserToDivisionRequest, assignerID string) (*models.UserDivisionAssignment, error) {
	// Validate input
	if err := s.validator.Struct(req); err != nil {
		return nil, models.NewMasterDataError(models.ErrCodeInvalidInput, "invalid input data", "")
	}

	// Get division to validate estate access
	division, err := s.repo.GetDivisionByID(ctx, req.DivisionID)
	if err != nil {
		if err == gorm.ErrRecordNotFound {
			return nil, models.NewMasterDataError(models.ErrCodeNotFound, "division not found", "division_id")
		}
		return nil, fmt.Errorf("failed to get division: %w", err)
	}

	// Validate access to estate
	if err := s.ValidateEstateAccess(ctx, assignerID, division.EstateID); err != nil {
		return nil, err
	}

	// Get user to validate role
	user, err := s.getUserByID(ctx, req.UserID)
	if err != nil {
		return nil, models.NewMasterDataError(models.ErrCodeNotFound, "user not found", "user_id")
	}

	// Only asisten and mandor can be assigned to divisions
	allowedRoles := []auth.UserRole{auth.UserRoleAsisten, auth.UserRoleMandor}
	if err := s.ValidateUserRole(user.Role, allowedRoles); err != nil {
		return nil, models.NewMasterDataError(models.ErrCodeInvalidInput, "only asisten or mandor can be assigned to divisions", "user_id")
	}

	// Check for existing active assignment
	existingAssignments, err := s.repo.GetDivisionAssignments(ctx, &req.UserID, &req.DivisionID)
	if err != nil {
		return nil, fmt.Errorf("failed to check existing assignments: %w", err)
	}

	for _, assignment := range existingAssignments {
		if assignment.IsActive {
			return nil, models.NewMasterDataError(models.ErrCodeAssignmentConflict, "user already assigned to this division", "")
		}
	}

	// Create assignment
	assignment := &models.UserDivisionAssignment{
		UserID:     req.UserID,
		DivisionID: req.DivisionID,
		IsActive:   true,
		AssignedBy: &assignerID,
		AssignedAt: time.Now(),
		CreatedAt:  time.Now(),
		UpdatedAt:  time.Now(),
	}

	if err := s.repo.CreateDivisionAssignment(ctx, assignment); err != nil {
		return nil, fmt.Errorf("failed to create division assignment: %w", err)
	}

	return s.repo.GetDivisionAssignmentByID(ctx, assignment.ID)
}

func (s *masterService) AssignUserToCompany(ctx context.Context, req *models.AssignUserToCompanyRequest, assignerID string) (*models.UserCompanyAssignment, error) {
	// Validate input
	if err := s.validator.Struct(req); err != nil {
		return nil, models.NewMasterDataError(models.ErrCodeInvalidInput, "invalid input data", "")
	}

	// Only super admin can assign users to companies
	assigner, err := s.getUserByID(ctx, assignerID)
	if err != nil {
		return nil, err
	}

	if assigner.Role != auth.UserRoleSuperAdmin {
		return nil, models.NewMasterDataError(models.ErrCodePermissionDenied, "only super admin can assign users to companies", "")
	}

	// Get user to validate role
	user, err := s.getUserByID(ctx, req.UserID)
	if err != nil {
		return nil, models.NewMasterDataError(models.ErrCodeNotFound, "user not found", "user_id")
	}

	// Only area managers can be assigned to companies
	if user.Role != auth.UserRoleAreaManager {
		return nil, models.NewMasterDataError(models.ErrCodeInvalidInput, "only area managers can be assigned to companies", "user_id")
	}

	// Validate company access
	if err := s.ValidateCompanyAccess(ctx, assignerID, req.CompanyID); err != nil {
		return nil, err
	}

	// Check for existing active assignment
	existingAssignments, err := s.repo.GetCompanyAssignments(ctx, &req.UserID, &req.CompanyID)
	if err != nil {
		return nil, fmt.Errorf("failed to check existing assignments: %w", err)
	}

	for _, assignment := range existingAssignments {
		if assignment.IsActive {
			return nil, models.NewMasterDataError(models.ErrCodeAssignmentConflict, "user already assigned to this company", "")
		}
	}

	// Create assignment
	assignment := &models.UserCompanyAssignment{
		UserID:     req.UserID,
		CompanyID:  req.CompanyID,
		IsActive:   true,
		AssignedBy: &assignerID,
		AssignedAt: time.Now(),
		CreatedAt:  time.Now(),
		UpdatedAt:  time.Now(),
	}

	if err := s.repo.CreateCompanyAssignment(ctx, assignment); err != nil {
		return nil, fmt.Errorf("failed to create company assignment: %w", err)
	}

	return s.repo.GetCompanyAssignmentByID(ctx, assignment.ID)
}

// Assignment removal operations
func (s *masterService) RemoveEstateAssignment(ctx context.Context, id string, removerID string) error {
	assignment, err := s.repo.GetEstateAssignmentByID(ctx, id)
	if err != nil {
		if err == gorm.ErrRecordNotFound {
			return models.NewMasterDataError(models.ErrCodeNotFound, "estate assignment not found", "id")
		}
		return fmt.Errorf("failed to get estate assignment: %w", err)
	}

	// Validate access to estate
	if err := s.ValidateEstateAccess(ctx, removerID, assignment.EstateID); err != nil {
		return err
	}

	return s.repo.DeleteEstateAssignment(ctx, id)
}

func (s *masterService) RemoveDivisionAssignment(ctx context.Context, id string, removerID string) error {
	assignment, err := s.repo.GetDivisionAssignmentByID(ctx, id)
	if err != nil {
		if err == gorm.ErrRecordNotFound {
			return models.NewMasterDataError(models.ErrCodeNotFound, "division assignment not found", "id")
		}
		return fmt.Errorf("failed to get division assignment: %w", err)
	}

	// Validate access to estate through division
	if err := s.ValidateEstateAccess(ctx, removerID, assignment.Division.EstateID); err != nil {
		return err
	}

	return s.repo.DeleteDivisionAssignment(ctx, id)
}

func (s *masterService) RemoveCompanyAssignment(ctx context.Context, id string, removerID string) error {
	// Only super admin can remove company assignments
	remover, err := s.getUserByID(ctx, removerID)
	if err != nil {
		return err
	}

	if remover.Role != auth.UserRoleSuperAdmin {
		return models.NewMasterDataError(models.ErrCodePermissionDenied, "only super admin can remove company assignments", "")
	}

	_, err = s.repo.GetCompanyAssignmentByID(ctx, id)
	if err != nil {
		if err == gorm.ErrRecordNotFound {
			return models.NewMasterDataError(models.ErrCodeNotFound, "company assignment not found", "id")
		}
		return fmt.Errorf("failed to get company assignment: %w", err)
	}

	return s.repo.DeleteCompanyAssignment(ctx, id)
}

// Assignment query operations
func (s *masterService) GetEstateAssignments(ctx context.Context, userID string) ([]*models.UserEstateAssignment, error) {
	return s.repo.GetUserEstateAssignments(ctx, userID)
}

func (s *masterService) GetDivisionAssignments(ctx context.Context, userID string) ([]*models.UserDivisionAssignment, error) {
	return s.repo.GetUserDivisionAssignments(ctx, userID)
}

func (s *masterService) GetCompanyAssignments(ctx context.Context, userID string) ([]*models.UserCompanyAssignment, error) {
	return s.repo.GetUserCompanyAssignments(ctx, userID)
}

func (s *masterService) GetUserAssignments(ctx context.Context, userID string) (*models.UserAssignmentsResponse, error) {
	return s.repo.GetUserAssignments(ctx, userID)
}

// Validation and utility methods

func (s *masterService) ValidateCompanyAccess(ctx context.Context, userID string, companyID string) error {
	user, err := s.getUserByID(ctx, userID)
	if err != nil {
		return err
	}

	// Apply company-level access control
	switch user.Role {
	case auth.UserRoleSuperAdmin:
		// Super admin can see all companies
	case auth.UserRoleAreaManager:
		// Area manager can see assigned companies
		assignments, err := s.repo.GetUserCompanyAssignments(ctx, userID)
		if err != nil {
			return err
		}

		// Check if user has access to the company
		hasAccess := false
		for _, assignment := range assignments {
			if assignment.CompanyID == companyID {
				hasAccess = true
				break
			}
		}

		if !hasAccess {
			return models.NewMasterDataError(models.ErrCodePermissionDenied, "access denied to company", "")
		}
	case auth.UserRoleCompanyAdmin:
		// Company admin can only see their own company
		assignments, err := s.repo.GetUserCompanyAssignments(ctx, userID)
		if err != nil {
			return err
		}
		hasAccess := false
		for _, assignment := range assignments {
			if assignment.CompanyID == companyID {
				hasAccess = true
				break
			}
		}
		if !hasAccess {
			return models.NewMasterDataError(models.ErrCodePermissionDenied, "access denied to company", "")
		}
	default:
		// Other roles can only access their assigned company
		assignments, err := s.repo.GetUserCompanyAssignments(ctx, userID)
		if err != nil {
			return err
		}
		hasAccess := false
		for _, assignment := range assignments {
			if assignment.CompanyID == companyID {
				hasAccess = true
				break
			}
		}
		if !hasAccess {
			return models.NewMasterDataError(models.ErrCodePermissionDenied, "access denied to company", "")
		}
	}

	return nil
}

func (s *masterService) ValidateEstateAccess(ctx context.Context, userID string, estateID string) error {
	user, err := s.getUserByID(ctx, userID)
	if err != nil {
		return err
	}

	estate, err := s.repo.GetEstateByID(ctx, estateID)
	if err != nil {
		if err == gorm.ErrRecordNotFound {
			return models.NewMasterDataError(models.ErrCodeNotFound, "estate not found", "estate_id")
		}
		return fmt.Errorf("failed to get estate: %w", err)
	}

	switch user.Role {
	case auth.UserRoleSuperAdmin:
		return nil // Super admin has access to all estates
	case auth.UserRoleAreaManager:
		// Check if area manager is assigned to the estate's company
		return s.ValidateCompanyAccess(ctx, userID, estate.CompanyID)
	case auth.UserRoleManager:
		// Check if manager is assigned to this estate
		assignments, err := s.repo.GetEstateAssignments(ctx, &userID, &estateID)
		if err != nil {
			return fmt.Errorf("failed to check estate assignments: %w", err)
		}
		for _, assignment := range assignments {
			if assignment.IsActive {
				return nil
			}
		}
		return models.NewMasterDataError(models.ErrCodePermissionDenied, "access denied to estate", "")
	default:
		// Other roles need to be in the same company
		assignments, err := s.repo.GetUserCompanyAssignments(ctx, userID)
		if err != nil {
			return err
		}
		hasAccess := false
		for _, assignment := range assignments {
			if assignment.CompanyID == estate.CompanyID {
				hasAccess = true
				break
			}
		}
		if !hasAccess {
			return models.NewMasterDataError(models.ErrCodePermissionDenied, "access denied to estate", "")
		}
		return nil
	}
}

func (s *masterService) ValidateDivisionAccess(ctx context.Context, userID string, divisionID string) error {
	user, err := s.getUserByID(ctx, userID)
	if err != nil {
		return err
	}

	division, err := s.repo.GetDivisionByID(ctx, divisionID)
	if err != nil {
		if err == gorm.ErrRecordNotFound {
			return models.NewMasterDataError(models.ErrCodeNotFound, "division not found", "division_id")
		}
		return fmt.Errorf("failed to get division: %w", err)
	}

	switch user.Role {
	case auth.UserRoleSuperAdmin:
		return nil // Super admin has access to all divisions
	case auth.UserRoleAreaManager:
		// Check if area manager is assigned to the division's company
		return s.ValidateCompanyAccess(ctx, userID, division.Estate.CompanyID)
	case auth.UserRoleManager:
		// Check if manager is assigned to the division's estate
		return s.ValidateEstateAccess(ctx, userID, division.EstateID)
	case auth.UserRoleAsisten:
		// Check if asisten is assigned to this division
		assignments, err := s.repo.GetDivisionAssignments(ctx, &userID, &divisionID)
		if err != nil {
			return fmt.Errorf("failed to check division assignments: %w", err)
		}
		for _, assignment := range assignments {
			if assignment.IsActive {
				return nil
			}
		}
		return models.NewMasterDataError(models.ErrCodePermissionDenied, "access denied to division", "")
	case auth.UserRoleMandor:
		// Check if mandor is assigned to this division
		assignments, err := s.repo.GetDivisionAssignments(ctx, &userID, &divisionID)
		if err != nil {
			return fmt.Errorf("failed to check division assignments: %w", err)
		}
		for _, assignment := range assignments {
			if assignment.IsActive {
				return nil
			}
		}
		return models.NewMasterDataError(models.ErrCodePermissionDenied, "access denied to division", "")
	default:
		// Other roles need to be in the same company
		assignments, err := s.repo.GetUserCompanyAssignments(ctx, userID)
		if err != nil {
			return err
		}
		hasAccess := false
		for _, assignment := range assignments {
			if assignment.CompanyID == division.Estate.CompanyID {
				hasAccess = true
				break
			}
		}
		if !hasAccess {
			return models.NewMasterDataError(models.ErrCodePermissionDenied, "access denied to division", "")
		}
		return nil
	}
}

func (s *masterService) ValidateUserRole(userRole auth.UserRole, allowedRoles []auth.UserRole) error {
	for _, role := range allowedRoles {
		if userRole == role {
			return nil
		}
	}
	return models.NewMasterDataError(models.ErrCodePermissionDenied, "insufficient role permissions", "")
}

func (s *masterService) GetMasterDataStatistics(ctx context.Context, userID string, companyID *string) (*models.MasterDataStatistics, error) {
	// Validate access if company ID is provided
	if companyID != nil {
		if err := s.ValidateCompanyAccess(ctx, userID, *companyID); err != nil {
			return nil, err
		}
	}

	return s.repo.GetMasterDataStatistics(ctx, companyID)
}

// ValidateCompleteAssignments validates that ASISTEN and MANDOR have both division and estate assignments
func (s *masterService) ValidateCompleteAssignments(ctx context.Context, userID string, role auth.UserRole) error {
	if role != auth.UserRoleAsisten && role != auth.UserRoleMandor {
		return nil // Only validate for ASISTEN and MANDOR
	}

	// Check division assignments
	divisionAssignments, err := s.repo.GetUserDivisionAssignments(ctx, userID)
	if err != nil {
		return fmt.Errorf("failed to check division assignments: %w", err)
	}

	hasActiveDivision := false
	for _, assignment := range divisionAssignments {
		if assignment.IsActive {
			hasActiveDivision = true
			break
		}
	}

	if !hasActiveDivision {
		return models.NewMasterDataError(
			models.ErrCodeBusinessRuleViolation,
			fmt.Sprintf("%s must have at least one active division assignment", role),
			"user_id",
		)
	}

	// Check estate assignments
	estateAssignments, err := s.repo.GetUserEstateAssignments(ctx, userID)
	if err != nil {
		return fmt.Errorf("failed to check estate assignments: %w", err)
	}

	hasActiveEstate := false
	for _, assignment := range estateAssignments {
		if assignment.IsActive {
			hasActiveEstate = true
			break
		}
	}

	if !hasActiveEstate {
		return models.NewMasterDataError(
			models.ErrCodeBusinessRuleViolation,
			fmt.Sprintf("%s must have at least one active estate assignment", role),
			"user_id",
		)
	}

	return nil
}

// Helper function to get user by ID
func (s *masterService) getUserByID(ctx context.Context, userID string) (*auth.User, error) {
	var user auth.User
	if err := s.db.WithContext(ctx).Where("id = ?", userID).First(&user).Error; err != nil {
		if err == gorm.ErrRecordNotFound {
			return nil, models.NewMasterDataError(models.ErrCodeNotFound, "user not found", "user_id")
		}
		return nil, fmt.Errorf("failed to get user: %w", err)
	}
	return &user, nil
}

// Helper function to convert *int to *int32
func convertIntToInt32Ptr(intPtr *int) *int32 {
	if intPtr == nil {
		return nil
	}
	val := int32(*intPtr)
	return &val
}
