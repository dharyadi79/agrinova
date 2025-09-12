// Package generated provides GORM extensions for generated GraphQL models.
// This file contains table name methods and GORM configuration that can't be
// added to the auto-generated models.go file.
//
// These extensions ensure proper GORM table mapping for database operations
// while keeping the GraphQL-generated models clean and unmodified.

package generated

// TableName returns the database table name for the UserWithPassword model.
// This method is required by GORM to properly map the struct to the database table.
func (UserWithPassword) TableName() string {
	return "users"
}

// TableName returns the database table name for the Company model.
func (Company) TableName() string {
	return "companies"
}

// TableName returns the database table name for the Estate model.
func (Estate) TableName() string {
	return "estates"
}

// TableName returns the database table name for the Division model.
func (Division) TableName() string {
	return "divisions"
}

// TableName returns the database table name for the Block model.
func (Block) TableName() string {
	return "blocks"
}

// TableName returns the database table name for the HarvestRecord model.
func (HarvestRecord) TableName() string {
	return "harvest_records"
}

// TableName returns the database table name for the GateCheckRecord model.
func (GateCheckRecord) TableName() string {
	return "gate_check_records"
}

// TableName returns the database table name for the UserEstateAssignment model.
func (UserEstateAssignment) TableName() string {
	return "user_estate_assignments"
}

// TableName returns the database table name for the UserDivisionAssignment model.
func (UserDivisionAssignment) TableName() string {
	return "user_division_assignments"
}

// TableName returns the database table name for the UserCompanyAssignment model.
func (UserCompanyAssignment) TableName() string {
	return "user_company_assignments"
}