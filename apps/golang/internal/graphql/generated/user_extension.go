package generated

// UserWithPassword extends the generated User model with a password field for database operations
type UserWithPassword struct {
	User     `gorm:"embedded"`
	Password string `json:"-" gorm:"column:password"`
}