package models

import (
	"time"

	"agrinovagraphql/server/internal/graphql/generated"
)

// Import shared entities
type Company = generated.Company
type CompanyStatus = generated.CompanyStatus
type Estate = generated.Estate
type Block = generated.Block
type Division = generated.Division
type User = generated.User
type UserRole = generated.UserRole
type UserEstateAssignment = generated.UserEstateAssignment
type UserDivisionAssignment = generated.UserDivisionAssignment
type UserCompanyAssignment = generated.UserCompanyAssignment

// Constants from shared models
const (
	CompanyActive    = generated.CompanyStatusActive
	CompanyInactive  = generated.CompanyStatusInactive
	CompanySuspended = generated.CompanyStatusSuspended
)

// Assignment request types
type AssignUserToEstateRequest struct {
	UserID   string `json:"user_id" validate:"required,uuid"`
	EstateID string `json:"estate_id" validate:"required,uuid"`
}

type AssignUserToDivisionRequest struct {
	UserID     string `json:"user_id" validate:"required,uuid"`
	DivisionID string `json:"division_id" validate:"required,uuid"`
}

type AssignUserToCompanyRequest struct {
	UserID    string `json:"user_id" validate:"required,uuid"`
	CompanyID string `json:"company_id" validate:"required,uuid"`
}
type UserAssignmentsResponse struct{
	Estates []generated.Estate
	Divisions []generated.Division
	Companies []generated.Company
}
type MasterDataStatistics struct{
	TotalCompanies int64
	ActiveCompanies int64
	TotalEstates int64
	TotalBlocks int64
	TotalDivisions int64
	TotalEstateAssignments int64
	TotalDivisionAssignments int64
	TotalCompanyAssignments int64
	LastUpdated time.Time
}

// CreateCompanyRequest represents the input for creating a company
type CreateCompanyRequest struct {
	Nama    string `json:"nama" validate:"required,min=2,max=255"`
	Alamat  string `json:"alamat" validate:"max=500"`
	Telepon string `json:"telepon" validate:"max=20"`
}

// UpdateCompanyRequest represents the input for updating a company
type UpdateCompanyRequest struct {
	ID      string         `json:"id" validate:"required"`
	Nama    *string        `json:"nama,omitempty" validate:"omitempty,min=2,max=255"`
	Alamat  *string        `json:"alamat,omitempty" validate:"omitempty,max=500"`
	Telepon *string        `json:"telepon,omitempty" validate:"omitempty,max=20"`
	Status  *CompanyStatus `json:"status,omitempty"`
}

// CreateEstateRequest represents the input for creating an estate
type CreateEstateRequest struct {
	Nama      string   `json:"nama" validate:"required,min=2,max=255"`
	Lokasi    string   `json:"lokasi" validate:"max=500"`
	LuasHa    *float64 `json:"luas_ha,omitempty" validate:"omitempty,gte=0"`
	CompanyID string   `json:"company_id" validate:"required,uuid"`
}

// UpdateEstateRequest represents the input for updating an estate
type UpdateEstateRequest struct {
	ID     string   `json:"id" validate:"required"`
	Nama   *string  `json:"nama,omitempty" validate:"omitempty,min=2,max=255"`
	Lokasi *string  `json:"lokasi,omitempty" validate:"omitempty,max=500"`
	LuasHa *float64 `json:"luas_ha,omitempty" validate:"omitempty,gte=0"`
}

// CreateBlockRequest represents the input for creating a block
type CreateBlockRequest struct {
	KodeBlok     string   `json:"kode_blok" validate:"required,min=1,max=50"`
	Nama         string   `json:"nama" validate:"required,min=2,max=255"`
	LuasHa       *float64 `json:"luas_ha,omitempty" validate:"omitempty,gte=0"`
	JenisTanaman string   `json:"jenis_tanaman" validate:"max=100"`
	TahunTanam   *int     `json:"tahun_tanam,omitempty" validate:"omitempty,gte=1900,lte=2100"`
	DivisionID   string   `json:"division_id" validate:"required,uuid"`
}

// UpdateBlockRequest represents the input for updating a block
type UpdateBlockRequest struct {
	ID           string   `json:"id" validate:"required"`
	KodeBlok     *string  `json:"kode_blok,omitempty" validate:"omitempty,min=1,max=50"`
	Nama         *string  `json:"nama,omitempty" validate:"omitempty,min=2,max=255"`
	LuasHa       *float64 `json:"luas_ha,omitempty" validate:"omitempty,gte=0"`
	JenisTanaman *string  `json:"jenis_tanaman,omitempty" validate:"omitempty,max=100"`
	TahunTanam   *int     `json:"tahun_tanam,omitempty" validate:"omitempty,gte=1900,lte=2100"`
}

// CreateDivisionRequest represents the input for creating a division
type CreateDivisionRequest struct {
	Nama     string `json:"nama" validate:"required,min=2,max=255"`
	Kode     string `json:"kode" validate:"required,min=1,max=50"`
	EstateID string `json:"estate_id" validate:"required,uuid"`
}

// UpdateDivisionRequest represents the input for updating a division
type UpdateDivisionRequest struct {
	ID   string  `json:"id" validate:"required"`
	Nama *string `json:"nama,omitempty" validate:"omitempty,min=2,max=255"`
	Kode *string `json:"kode,omitempty" validate:"omitempty,min=1,max=50"`
}

// MasterFilters contains common filters for querying master data
type MasterFilters struct {
	CompanyID  *string `json:"company_id,omitempty"`
	EstateID   *string `json:"estate_id,omitempty"`
	DivisionID *string `json:"division_id,omitempty"`
	IsActive   *bool   `json:"is_active,omitempty"`
	Search     *string `json:"search,omitempty"`
	Limit      *int    `json:"limit,omitempty"`
	Offset     *int    `json:"offset,omitempty"`
	OrderBy    *string `json:"order_by,omitempty"`
	OrderDir   *string `json:"order_dir,omitempty"`
}

// Validation helpers and constants
const (
	DefaultLimit     = 50
	MaxLimit         = 1000
	DefaultOrderBy   = "created_at"
	DefaultOrderDir  = "DESC"
)

// AssignmentValidationOptions holds validation options for assignments
type AssignmentValidationOptions struct {
	ValidateUserExists    bool
	ValidateTargetExists  bool
	ValidateUserRole      bool
	ValidateAssignerRole  bool
	ValidateCompanyAccess bool
}

// DefaultAssignmentValidationOptions returns default validation options
func DefaultAssignmentValidationOptions() AssignmentValidationOptions {
	return AssignmentValidationOptions{
		ValidateUserExists:    true,
		ValidateTargetExists:  true,
		ValidateUserRole:      true,
		ValidateAssignerRole:  true,
		ValidateCompanyAccess: true,
	}
}

// BulkOperationResult represents the result of a bulk operation
type BulkOperationResult struct {
	Success    int      `json:"success"`
	Failed     int      `json:"failed"`
	Errors     []string `json:"errors,omitempty"`
	CreatedIDs []string `json:"created_ids,omitempty"`
	UpdatedIDs []string `json:"updated_ids,omitempty"`
}

// MasterDataError represents custom errors for master data operations
type MasterDataError struct {
	Code    string `json:"code"`
	Message string `json:"message"`
	Field   string `json:"field,omitempty"`
}

func (e *MasterDataError) Error() string {
	return e.Message
}

// Common error codes
const (
	ErrCodeNotFound            = "NOT_FOUND"
	ErrCodeDuplicateEntry      = "DUPLICATE_ENTRY"
	ErrCodeInvalidInput        = "INVALID_INPUT"
	ErrCodePermissionDenied    = "PERMISSION_DENIED"
	ErrCodeAssignmentConflict  = "ASSIGNMENT_CONFLICT"
	ErrCodeInactiveEntity      = "INACTIVE_ENTITY"
	ErrCodeDependencyExists    = "DEPENDENCY_EXISTS"
	ErrCodeBusinessRuleViolation = "BUSINESS_RULE_VIOLATION"
)

// NewMasterDataError creates a new master data error
func NewMasterDataError(code, message, field string) *MasterDataError {
	return &MasterDataError{
		Code:    code,
		Message: message,
		Field:   field,
	}
}