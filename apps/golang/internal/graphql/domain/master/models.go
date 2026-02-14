// Package master contains master data GraphQL types.
package master

import (
	"bytes"
	"fmt"
	"io"
	"strconv"
	"time"
)

// ============================================================================
// COMPANY
// ============================================================================

// Company represents a palm oil company entity.
type Company struct {
	ID          string        `json:"id" gorm:"primaryKey;type:uuid"` // Simplified for test compatibility
	Name        string        `json:"name" gorm:"column:name"`
	CompanyCode string        `json:"companyCode" gorm:"column:company_code"`
	Description *string       `json:"description,omitempty" gorm:"column:description"`
	LogoURL     *string       `json:"logoUrl,omitempty" gorm:"column:logo_url"`
	Address     *string       `json:"address,omitempty" gorm:"column:address"`
	Phone       *string       `json:"phone,omitempty" gorm:"column:phone"`
	Status      CompanyStatus `json:"status" gorm:"column:status;type:varchar(50)"`
	IsActive    bool          `json:"isActive" gorm:"column:is_active;default:true"`
	Estates     []*Estate     `json:"estates" gorm:"foreignKey:CompanyID"`
	CreatedAt   time.Time     `json:"createdAt" gorm:"column:created_at;autoCreateTime"`
	UpdatedAt   time.Time     `json:"updatedAt" gorm:"column:updated_at;autoUpdateTime"`
}

// TableName specifies the table name for GORM
func (Company) TableName() string {
	return "companies"
}

// CompanyPaginationResponse represents a paginated list of companies.
type CompanyPaginationResponse struct {
	Data       []*Company  `json:"data"`
	Pagination *Pagination `json:"pagination"`
}

// Pagination metadata for list responses.
type Pagination struct {
	Page  int32 `json:"page"`
	Limit int32 `json:"limit"`
	Total int32 `json:"total"`
	Pages int32 `json:"pages"`
}

// CreateCompanyInput for creating companies.
type CreateCompanyInput struct {
	Name        string         `json:"name"`
	CompanyCode string         `json:"companyCode"`
	Description *string        `json:"description,omitempty"`
	LogoURL     *string        `json:"logoUrl,omitempty"`
	Address     *string        `json:"address,omitempty"`
	Phone       *string        `json:"phone,omitempty"`
	Status      *CompanyStatus `json:"status,omitempty"`
	IsActive    *bool          `json:"isActive,omitempty"`
}

// UpdateCompanyInput for updating companies.
type UpdateCompanyInput struct {
	ID          string         `json:"id"`
	Name        *string        `json:"name,omitempty"`
	CompanyCode *string        `json:"companyCode,omitempty"`
	Description *string        `json:"description,omitempty"`
	LogoURL     *string        `json:"logoUrl,omitempty"`
	Address     *string        `json:"address,omitempty"`
	Phone       *string        `json:"phone,omitempty"`
	Status      *CompanyStatus `json:"status,omitempty"`
	IsActive    *bool          `json:"isActive,omitempty"`
}

// CompanyStatus enum.
type CompanyStatus string

const (
	CompanyStatusActive    CompanyStatus = "ACTIVE"
	CompanyStatusInactive  CompanyStatus = "INACTIVE"
	CompanyStatusSuspended CompanyStatus = "SUSPENDED"
)

var AllCompanyStatus = []CompanyStatus{
	CompanyStatusActive,
	CompanyStatusInactive,
	CompanyStatusSuspended,
}

func (e CompanyStatus) IsValid() bool {
	switch e {
	case CompanyStatusActive, CompanyStatusInactive, CompanyStatusSuspended:
		return true
	}
	return false
}

func (e CompanyStatus) String() string {
	return string(e)
}

func (e *CompanyStatus) UnmarshalGQL(v any) error {
	str, ok := v.(string)
	if !ok {
		return fmt.Errorf("enums must be strings")
	}
	*e = CompanyStatus(str)
	if !e.IsValid() {
		return fmt.Errorf("%s is not a valid CompanyStatus", str)
	}
	return nil
}

func (e CompanyStatus) MarshalGQL(w io.Writer) {
	fmt.Fprint(w, strconv.Quote(e.String()))
}

func (e *CompanyStatus) UnmarshalJSON(b []byte) error {
	s, err := strconv.Unquote(string(b))
	if err != nil {
		return err
	}
	return e.UnmarshalGQL(s)
}

func (e CompanyStatus) MarshalJSON() ([]byte, error) {
	var buf bytes.Buffer
	e.MarshalGQL(&buf)
	return buf.Bytes(), nil
}

// ============================================================================
// ESTATE
// ============================================================================

// Estate represents a plantation estate.
type Estate struct {
	ID        string      `json:"id" gorm:"primaryKey;column:id;type:uuid;default:gen_random_uuid()"`
	Name      string      `json:"name" gorm:"column:name"`
	Code      string      `json:"code" gorm:"column:code"`
	Location  *string     `json:"location,omitempty" gorm:"column:location"`
	LuasHa    *float64    `json:"luasHa,omitempty" gorm:"column:area_ha"`
	CompanyID string      `json:"companyId" gorm:"column:company_id;type:uuid"`
	Company   *Company    `json:"company" gorm:"foreignKey:CompanyID;references:ID"`
	Divisions []*Division `json:"divisions" gorm:"foreignKey:EstateID"`
	CreatedAt time.Time   `json:"createdAt" gorm:"column:created_at;autoCreateTime"`
	UpdatedAt time.Time   `json:"updatedAt" gorm:"column:updated_at;autoUpdateTime"`
}

// TableName specifies the table name for GORM
func (Estate) TableName() string {
	return "estates"
}

// CreateEstateInput for creating estates.
type CreateEstateInput struct {
	Name      string   `json:"name"`
	Code      string   `json:"code"`
	Location  *string  `json:"location,omitempty"`
	LuasHa    *float64 `json:"luasHa,omitempty"`
	CompanyID string   `json:"companyId"`
}

// UpdateEstateInput for updating estates.
type UpdateEstateInput struct {
	ID       string   `json:"id"`
	Name     *string  `json:"name,omitempty"`
	Code     *string  `json:"code,omitempty"`
	Location *string  `json:"location,omitempty"`
	LuasHa   *float64 `json:"luasHa,omitempty"`
}

// ============================================================================
// DIVISION
// ============================================================================

// Division represents a division within an estate.
type Division struct {
	ID        string    `json:"id" gorm:"primaryKey;column:id;type:uuid;default:gen_random_uuid()"`
	Name      string    `json:"name" gorm:"column:name"`
	Code      string    `json:"code" gorm:"column:code"`
	EstateID  string    `json:"estateId" gorm:"column:estate_id;type:uuid"`
	Estate    *Estate   `json:"estate" gorm:"foreignKey:EstateID;references:ID"`
	Blocks    []*Block  `json:"blocks" gorm:"foreignKey:DivisionID"`
	CreatedAt time.Time `json:"createdAt" gorm:"column:created_at;autoCreateTime"`
	UpdatedAt time.Time `json:"updatedAt" gorm:"column:updated_at;autoUpdateTime"`
}

// TableName specifies the table name for GORM
func (Division) TableName() string {
	return "divisions"
}

// CreateDivisionInput for creating divisions.
type CreateDivisionInput struct {
	Name     string `json:"name"`
	Code     string `json:"code"`
	EstateID string `json:"estateId"`
}

// UpdateDivisionInput for updating divisions.
type UpdateDivisionInput struct {
	ID   string  `json:"id"`
	Name *string `json:"name,omitempty"`
	Code *string `json:"code,omitempty"`
}

// ============================================================================
// BLOCK
// ============================================================================

// Block represents a plantation block within a division.
type Block struct {
	ID           string    `json:"id" gorm:"primaryKey;column:id;type:uuid;default:gen_random_uuid()"`
	BlockCode    string    `json:"blockCode" gorm:"column:block_code"`
	Name         string    `json:"name" gorm:"column:name"`
	LuasHa       *float64  `json:"luasHa,omitempty" gorm:"column:area_ha"`
	CropType     *string   `json:"cropType,omitempty" gorm:"column:crop_type"`
	PlantingYear *int32    `json:"plantingYear,omitempty" gorm:"column:planting_year"`
	DivisionID   string    `json:"divisionId" gorm:"column:division_id;type:uuid"`
	Division     *Division `json:"division" gorm:"foreignKey:DivisionID;references:ID"`
	IsActive     bool      `json:"isActive" gorm:"column:is_active;default:true"`
	CreatedAt    time.Time `json:"createdAt" gorm:"column:created_at;autoCreateTime"`
	UpdatedAt    time.Time `json:"updatedAt" gorm:"column:updated_at;autoUpdateTime"`
}

// TableName specifies the table name for GORM
func (Block) TableName() string {
	return "blocks"
}

// CreateBlockInput for creating blocks.
type CreateBlockInput struct {
	BlockCode    string   `json:"blockCode"`
	Name         string   `json:"name"`
	LuasHa       *float64 `json:"luasHa,omitempty"`
	CropType     *string  `json:"cropType,omitempty"`
	PlantingYear *int32   `json:"plantingYear,omitempty"`
	DivisionID   string   `json:"divisionId"`
}

// UpdateBlockInput for updating blocks.
type UpdateBlockInput struct {
	ID           string   `json:"id"`
	BlockCode    *string  `json:"blockCode,omitempty"`
	Name         *string  `json:"name,omitempty"`
	LuasHa       *float64 `json:"luasHa,omitempty"`
	CropType     *string  `json:"cropType,omitempty"`
	PlantingYear *int32   `json:"plantingYear,omitempty"`
}

// ============================================================================
// EMPLOYEE
// ============================================================================

// Employee represents a field worker.
type Employee struct {
	ID         string    `json:"id"`
	Nik        string    `json:"nik"`
	Name       string    `json:"name"`
	Role       string    `json:"role"`
	CompanyID  string    `json:"companyId"`
	DivisionID *string   `json:"divisionId,omitempty"`
	PhotoURL   *string   `json:"photoUrl,omitempty"`
	IsActive   bool      `json:"isActive"`
	CreatedAt  time.Time `json:"createdAt"`
	UpdatedAt  time.Time `json:"updatedAt"`
}

// CreateEmployeeInput for creating employees.
type CreateEmployeeInput struct {
	Nik        string  `json:"nik"`
	Name       string  `json:"name"`
	Role       string  `json:"role"`
	CompanyID  string  `json:"companyId"`
	DivisionID *string `json:"divisionId,omitempty"`
	PhotoURL   *string `json:"photoUrl,omitempty"`
}

// UpdateEmployeeInput for updating employees.
type UpdateEmployeeInput struct {
	ID         string  `json:"id"`
	Name       *string `json:"name,omitempty"`
	Role       *string `json:"role,omitempty"`
	CompanyID  *string `json:"companyId,omitempty"`
	DivisionID *string `json:"divisionId,omitempty"`
	PhotoURL   *string `json:"photoUrl,omitempty"`
	IsActive   *bool   `json:"isActive,omitempty"`
}

// SyncEmployeeInput for syncing employees from mobile.
type SyncEmployeeInput struct {
	Nik       string  `json:"nik"`
	Name      string  `json:"name"`
	Role      string  `json:"role"`
	CompanyID string  `json:"companyId"`
	PhotoURL  *string `json:"photoUrl,omitempty"`
	IsActive  bool    `json:"isActive"`
}
