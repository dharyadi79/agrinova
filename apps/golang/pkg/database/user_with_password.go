package database

import (
	"time"

	"agrinovagraphql/server/internal/graphql/domain/auth"
)

// UserWithPassword is a standalone model for database operations (seeding)
// avoiding dependency on generated GraphQL types which might not match DB schema
type UserWithPassword struct {
	ID          string        `json:"id" gorm:"primaryKey;column:id"`
	Username    string        `json:"username" gorm:"column:username;uniqueIndex"`
	Name        string        `json:"name" gorm:"column:nama"`
	Email       *string       `json:"email" gorm:"column:email"`
	PhoneNumber *string       `json:"phoneNumber" gorm:"column:no_telpon"`
	Role        auth.UserRole `json:"role" gorm:"column:role"`
	CompanyID   string        `json:"companyId" gorm:"column:company_id"`
	ManagerID   *string       `json:"managerId" gorm:"column:manager_id"`
	IsActive    bool          `json:"isActive" gorm:"column:is_active"`
	CreatedAt   time.Time     `json:"createdAt" gorm:"column:created_at"`
	UpdatedAt   time.Time     `json:"updatedAt" gorm:"column:updated_at"`
	Password    string        `json:"-" gorm:"column:password"`
}

// TableName returns the database table name for the UserWithPassword model.
func (UserWithPassword) TableName() string {
	return "users"
}
