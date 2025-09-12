// Package generated provides GORM-specific model extensions for proper database relationships.
// This file extends GraphQL generated models with GORM tags for database operations.
//
// Key Features:
// - Proper foreign key relationships with GORM tags
// - Database constraints and indexes
// - Table name mappings for all entities
// - Multi-assignment relationship support

package generated

import (
	"time"
	"gorm.io/gorm"
)

// GORM Model Extensions with Proper Relationships

// CompanyWithGORM extends Company with GORM tags
type CompanyWithGORM struct {
	ID        string               `json:"id" gorm:"primaryKey;type:uuid;default:gen_random_uuid()"`
	Nama      string               `json:"nama" gorm:"type:varchar(255);not null;index"`
	Alamat    *string              `json:"alamat,omitempty" gorm:"type:text"`
	Telepon   *string              `json:"telepon,omitempty" gorm:"type:varchar(20)"`
	Status    CompanyStatus        `json:"status" gorm:"type:varchar(20);default:'ACTIVE';index"`
	
	// Relationships with proper GORM tags
	Users     []UserWithGORM       `json:"users" gorm:"foreignKey:CompanyID;constraint:OnDelete:CASCADE"`
	Estates   []EstateWithGORM     `json:"estates" gorm:"foreignKey:CompanyID;constraint:OnDelete:CASCADE"`
	
	// Multi-assignment relationships
	UserCompanyAssignments []UserCompanyAssignmentWithGORM `json:"user_company_assignments" gorm:"foreignKey:CompanyID"`
	
	CreatedAt time.Time     `json:"createdAt" gorm:"autoCreateTime"`
	UpdatedAt time.Time     `json:"updatedAt" gorm:"autoUpdateTime"`
	DeletedAt gorm.DeletedAt `json:"deletedAt,omitempty" gorm:"index"`
}

// UserWithGORM extends User with GORM tags and password field
type UserWithGORM struct {
	ID       string    `json:"id" gorm:"primaryKey;type:uuid;default:gen_random_uuid()"`
	Username string    `json:"username" gorm:"type:varchar(100);uniqueIndex;not null"`
	Nama     string    `json:"nama" gorm:"type:varchar(255);not null;index"`
	Email    *string   `json:"email,omitempty" gorm:"type:varchar(255);uniqueIndex"`
	NoTelpon *string   `json:"noTelpon,omitempty" gorm:"type:varchar(20)"`
	Password string    `json:"-" gorm:"type:varchar(255);not null"`
	Role     UserRole  `json:"role" gorm:"type:varchar(20);not null;index"`
	IsActive bool      `json:"isActive" gorm:"default:true;index"`
	
	// Foreign Keys
	CompanyID string `json:"companyId" gorm:"type:uuid;not null;index"`
	
	// Relationships with proper GORM tags
	Company *CompanyWithGORM `json:"company" gorm:"foreignKey:CompanyID;constraint:OnDelete:RESTRICT"`
	
	// Multi-assignment relationships
	EstateAssignments   []UserEstateAssignmentWithGORM   `json:"estate_assignments" gorm:"foreignKey:UserID"`
	DivisionAssignments []UserDivisionAssignmentWithGORM `json:"division_assignments" gorm:"foreignKey:UserID"`
	CompanyAssignments  []UserCompanyAssignmentWithGORM  `json:"company_assignments" gorm:"foreignKey:UserID"`
	
	// Business data relationships
	HarvestRecords []HarvestRecordWithGORM `json:"harvest_records" gorm:"foreignKey:MandorID"`
	
	CreatedAt time.Time     `json:"createdAt" gorm:"autoCreateTime"`
	UpdatedAt time.Time     `json:"updatedAt" gorm:"autoUpdateTime"`
	DeletedAt gorm.DeletedAt `json:"deletedAt,omitempty" gorm:"index"`
}

// EstateWithGORM extends Estate with GORM tags
type EstateWithGORM struct {
	ID     string   `json:"id" gorm:"primaryKey;type:uuid;default:gen_random_uuid()"`
	Nama   string   `json:"nama" gorm:"type:varchar(255);not null;index"`
	Lokasi *string  `json:"lokasi,omitempty" gorm:"type:text"`
	LuasHa *float64 `json:"luasHa,omitempty" gorm:"type:decimal(10,2)"`
	
	// Foreign Keys
	CompanyID string `json:"companyId" gorm:"type:uuid;not null;index"`
	
	// Relationships with proper GORM tags
	Company   *CompanyWithGORM              `json:"company" gorm:"foreignKey:CompanyID;constraint:OnDelete:RESTRICT"`
	Divisions []DivisionWithGORM            `json:"divisions" gorm:"foreignKey:EstateID;constraint:OnDelete:CASCADE"`
	
	// Multi-assignment relationships
	UserEstateAssignments []UserEstateAssignmentWithGORM `json:"user_estate_assignments" gorm:"foreignKey:EstateID"`
	
	CreatedAt time.Time     `json:"createdAt" gorm:"autoCreateTime"`
	UpdatedAt time.Time     `json:"updatedAt" gorm:"autoUpdateTime"`
	DeletedAt gorm.DeletedAt `json:"deletedAt,omitempty" gorm:"index"`
}

// DivisionWithGORM extends Division with GORM tags
type DivisionWithGORM struct {
	ID   string `json:"id" gorm:"primaryKey;type:uuid;default:gen_random_uuid()"`
	Nama string `json:"nama" gorm:"type:varchar(255);not null;index"`
	Kode string `json:"kode" gorm:"type:varchar(50);not null;index"`
	
	// Foreign Keys
	EstateID string `json:"estateId" gorm:"type:uuid;not null;index"`
	
	// Relationships with proper GORM tags
	Estate *EstateWithGORM `json:"estate" gorm:"foreignKey:EstateID;constraint:OnDelete:RESTRICT"`
	Blocks []BlockWithGORM `json:"blocks" gorm:"foreignKey:DivisionID;constraint:OnDelete:CASCADE"`
	
	// Multi-assignment relationships
	UserDivisionAssignments []UserDivisionAssignmentWithGORM `json:"user_division_assignments" gorm:"foreignKey:DivisionID"`
	
	CreatedAt time.Time     `json:"createdAt" gorm:"autoCreateTime"`
	UpdatedAt time.Time     `json:"updatedAt" gorm:"autoUpdateTime"`
	DeletedAt gorm.DeletedAt `json:"deletedAt,omitempty" gorm:"index"`
}

// BlockWithGORM extends Block with GORM tags
type BlockWithGORM struct {
	ID           string   `json:"id" gorm:"primaryKey;type:uuid;default:gen_random_uuid()"`
	KodeBlok     string   `json:"kodeBlok" gorm:"type:varchar(50);not null;index"`
	Nama         string   `json:"nama" gorm:"type:varchar(255);not null;index"`
	LuasHa       *float64 `json:"luasHa,omitempty" gorm:"type:decimal(10,2)"`
	JenisTanaman *string  `json:"jenisTanaman,omitempty" gorm:"type:varchar(100)"`
	TahunTanam   *int32   `json:"tahunTanam,omitempty" gorm:"type:integer"`
	
	// Foreign Keys
	DivisionID string `json:"divisionId" gorm:"type:uuid;not null;index"`
	
	// Relationships with proper GORM tags
	Division       *DivisionWithGORM       `json:"division" gorm:"foreignKey:DivisionID;constraint:OnDelete:RESTRICT"`
	HarvestRecords []HarvestRecordWithGORM `json:"harvest_records" gorm:"foreignKey:BlockID;constraint:OnDelete:CASCADE"`
	
	CreatedAt time.Time     `json:"createdAt" gorm:"autoCreateTime"`
	UpdatedAt time.Time     `json:"updatedAt" gorm:"autoUpdateTime"`
	DeletedAt gorm.DeletedAt `json:"deletedAt,omitempty" gorm:"index"`
}

// HarvestRecordWithGORM extends HarvestRecord with GORM tags
type HarvestRecordWithGORM struct {
	ID            string        `json:"id" gorm:"primaryKey;type:uuid;default:gen_random_uuid()"`
	Tanggal       time.Time     `json:"tanggal" gorm:"type:timestamp;not null;index"`
	Karyawan      string        `json:"karyawan" gorm:"type:varchar(255);not null"`
	BeratTbs      float64       `json:"beratTbs" gorm:"type:decimal(10,2);not null"`
	JumlahJanjang int32         `json:"jumlahJanjang" gorm:"type:integer;not null"`
	Status        HarvestStatus `json:"status" gorm:"type:varchar(20);default:'PENDING';index"`
	ApprovedAt    *time.Time    `json:"approvedAt,omitempty" gorm:"type:timestamp"`
	RejectedReason *string      `json:"rejectedReason,omitempty" gorm:"type:text"`
	
	// Foreign Keys
	MandorID   string  `json:"mandorId" gorm:"type:uuid;not null;index"`
	BlockID    string  `json:"blockId" gorm:"type:uuid;not null;index"`
	ApprovedBy *string `json:"approvedBy,omitempty" gorm:"type:uuid"`
	
	// Relationships with proper GORM tags
	Mandor   *UserWithGORM  `json:"mandor" gorm:"foreignKey:MandorID;constraint:OnDelete:RESTRICT"`
	Block    *BlockWithGORM `json:"block" gorm:"foreignKey:BlockID;constraint:OnDelete:RESTRICT"`
	Approver *UserWithGORM  `json:"approver" gorm:"foreignKey:ApprovedBy;constraint:OnDelete:SET NULL"`
	
	CreatedAt time.Time `json:"createdAt" gorm:"autoCreateTime"`
	UpdatedAt time.Time `json:"updatedAt" gorm:"autoUpdateTime"`
}

// Multi-Assignment Models with GORM tags

// UserEstateAssignmentWithGORM extends UserEstateAssignment with GORM tags
type UserEstateAssignmentWithGORM struct {
	ID         string    `json:"id" gorm:"primaryKey;type:uuid;default:gen_random_uuid()"`
	IsActive   bool      `json:"isActive" gorm:"default:true;index"`
	AssignedBy string    `json:"assignedBy" gorm:"type:uuid;not null"`
	AssignedAt time.Time `json:"assignedAt" gorm:"type:timestamp;not null"`
	
	// Foreign Keys with proper indexes
	UserID   string `json:"userId" gorm:"type:uuid;not null;index"`
	EstateID string `json:"estateId" gorm:"type:uuid;not null;index"`
	
	// Relationships with proper GORM tags
	User   *UserWithGORM   `json:"user" gorm:"foreignKey:UserID;constraint:OnDelete:CASCADE"`
	Estate *EstateWithGORM `json:"estate" gorm:"foreignKey:EstateID;constraint:OnDelete:CASCADE"`
	
	CreatedAt time.Time `json:"createdAt" gorm:"autoCreateTime"`
	UpdatedAt time.Time `json:"updatedAt" gorm:"autoUpdateTime"`
}

// UserDivisionAssignmentWithGORM extends UserDivisionAssignment with GORM tags
type UserDivisionAssignmentWithGORM struct {
	ID         string    `json:"id" gorm:"primaryKey;type:uuid;default:gen_random_uuid()"`
	IsActive   bool      `json:"isActive" gorm:"default:true;index"`
	AssignedBy string    `json:"assignedBy" gorm:"type:uuid;not null"`
	AssignedAt time.Time `json:"assignedAt" gorm:"type:timestamp;not null"`
	
	// Foreign Keys with proper indexes
	UserID     string `json:"userId" gorm:"type:uuid;not null;index"`
	DivisionID string `json:"divisionId" gorm:"type:uuid;not null;index"`
	
	// Relationships with proper GORM tags
	User     *UserWithGORM     `json:"user" gorm:"foreignKey:UserID;constraint:OnDelete:CASCADE"`
	Division *DivisionWithGORM `json:"division" gorm:"foreignKey:DivisionID;constraint:OnDelete:CASCADE"`
	
	CreatedAt time.Time `json:"createdAt" gorm:"autoCreateTime"`
	UpdatedAt time.Time `json:"updatedAt" gorm:"autoUpdateTime"`
}

// UserCompanyAssignmentWithGORM extends UserCompanyAssignment with GORM tags
type UserCompanyAssignmentWithGORM struct {
	ID         string    `json:"id" gorm:"primaryKey;type:uuid;default:gen_random_uuid()"`
	IsActive   bool      `json:"isActive" gorm:"default:true;index"`
	AssignedBy string    `json:"assignedBy" gorm:"type:uuid;not null"`
	AssignedAt time.Time `json:"assignedAt" gorm:"type:timestamp;not null"`
	
	// Foreign Keys with proper indexes
	UserID    string `json:"userId" gorm:"type:uuid;not null;index"`
	CompanyID string `json:"companyId" gorm:"type:uuid;not null;index"`
	
	// Relationships with proper GORM tags
	User    *UserWithGORM    `json:"user" gorm:"foreignKey:UserID;constraint:OnDelete:CASCADE"`
	Company *CompanyWithGORM `json:"company" gorm:"foreignKey:CompanyID;constraint:OnDelete:CASCADE"`
	
	CreatedAt time.Time `json:"createdAt" gorm:"autoCreateTime"`
	UpdatedAt time.Time `json:"updatedAt" gorm:"autoUpdateTime"`
}

// TableName methods for GORM

func (CompanyWithGORM) TableName() string {
	return "companies"
}

func (UserWithGORM) TableName() string {
	return "users"
}

func (EstateWithGORM) TableName() string {
	return "estates"
}

func (DivisionWithGORM) TableName() string {
	return "divisions"
}

func (BlockWithGORM) TableName() string {
	return "blocks"
}

func (HarvestRecordWithGORM) TableName() string {
	return "harvest_records"
}

func (UserEstateAssignmentWithGORM) TableName() string {
	return "user_estate_assignments"
}

func (UserDivisionAssignmentWithGORM) TableName() string {
	return "user_division_assignments"
}

func (UserCompanyAssignmentWithGORM) TableName() string {
	return "user_company_assignments"
}

// Composite Indexes for Performance

// CompanyIndexes defines composite indexes for companies table
type CompanyIndexes struct{}

// EstateIndexes defines composite indexes for estates table
type EstateIndexes struct{}

// UserIndexes defines composite indexes for users table
type UserIndexes struct{}

// AssignmentIndexes defines composite indexes for assignment tables
type AssignmentIndexes struct{}

// Model validation and business logic methods

// IsManager checks if user has manager role
func (u *UserWithGORM) IsManager() bool {
	return u.Role == UserRoleManager
}

// IsAsisten checks if user has asisten role
func (u *UserWithGORM) IsAsisten() bool {
	return u.Role == UserRoleAsisten
}

// IsAreaManager checks if user has area manager role
func (u *UserWithGORM) IsAreaManager() bool {
	return u.Role == UserRoleAreaManager
}

// CanApproveHarvest checks if user can approve harvest records
func (u *UserWithGORM) CanApproveHarvest() bool {
	return u.IsAsisten() || u.IsManager() || u.IsAreaManager()
}

// CanAccessCompany checks if user has access to a specific company
func (u *UserWithGORM) CanAccessCompany(companyID string) bool {
	if u.CompanyID == companyID {
		return true
	}
	// Check company assignments for area managers
	for _, assignment := range u.CompanyAssignments {
		if assignment.CompanyID == companyID && assignment.IsActive {
			return true
		}
	}
	return false
}

// GetActiveEstateIDs returns list of estate IDs user has access to
func (u *UserWithGORM) GetActiveEstateIDs() []string {
	var estateIDs []string
	for _, assignment := range u.EstateAssignments {
		if assignment.IsActive {
			estateIDs = append(estateIDs, assignment.EstateID)
		}
	}
	return estateIDs
}

// GetActiveDivisionIDs returns list of division IDs user has access to
func (u *UserWithGORM) GetActiveDivisionIDs() []string {
	var divisionIDs []string
	for _, assignment := range u.DivisionAssignments {
		if assignment.IsActive {
			divisionIDs = append(divisionIDs, assignment.DivisionID)
		}
	}
	return divisionIDs
}

// IsApproved checks if harvest record is approved
func (h *HarvestRecordWithGORM) IsApproved() bool {
	return h.Status == HarvestStatusApproved
}

// IsPending checks if harvest record is pending
func (h *HarvestRecordWithGORM) IsPending() bool {
	return h.Status == HarvestStatusPending
}

// IsRejected checks if harvest record is rejected
func (h *HarvestRecordWithGORM) IsRejected() bool {
	return h.Status == HarvestStatusRejected
}

// CanBeModified checks if harvest record can be modified
func (h *HarvestRecordWithGORM) CanBeModified() bool {
	return h.IsPending()
}