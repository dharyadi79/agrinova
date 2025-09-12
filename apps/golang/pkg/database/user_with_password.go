package database

import "agrinovagraphql/server/internal/graphql/generated"

// UserWithPassword extends the generated User model with a password field for database operations
type UserWithPassword struct {
	generated.User
	Password string `json:"-" gorm:"column:password"`
}

// TableName returns the database table name for the UserWithPassword model.
// This method is required by GORM to properly map the struct to the database table.
func (UserWithPassword) TableName() string {
	return "users"
}