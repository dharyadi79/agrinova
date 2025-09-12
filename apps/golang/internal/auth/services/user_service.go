package services
import (
	"errors"
	"fmt"
	"time"

	"agrinovagraphql/server/internal/graphql/generated"
	"agrinovagraphql/server/pkg/database"

	"gorm.io/gorm"
)

// CreateUserInput represents the input for creating a new user
type CreateUserInput struct {
	Username  string
	Nama      string
	Email     string
	Role      generated.UserRole
	CompanyID string
	Password  string
}

// UpdateUserInput represents the input for updating an existing user
type UpdateUserInput struct {
	ID        string
	Username  string
	Nama      string
	Email     string
	Role      *generated.UserRole
	CompanyID string
}

type UserService struct {
	db *gorm.DB
}

// NewUserService creates a new user service
func NewUserService() *UserService {
	return &UserService{
		db: database.GetDB(),
	}
}

// GetAllUsers retrieves all users with company information
func (s *UserService) GetAllUsers() ([]*generated.User, error) {
	var users []*generated.User
	err := s.db.Preload("Company").Find(&users).Error
	if err != nil {
		return nil, fmt.Errorf("failed to retrieve users: %v", err)
	}
	return users, nil
}

// GetUserByID retrieves a user by ID with related data
func (s *UserService) GetUserByID(id string) (*generated.User, error) {
	var user generated.User
	err := s.db.Preload("Company").First(&user, "id = ?", id).Error
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, fmt.Errorf("user not found")
		}
		return nil, fmt.Errorf("failed to retrieve user: %v", err)
	}
	return &user, nil
}

// GetUserByUsername retrieves a user by username
func (s *UserService) GetUserByUsername(username string) (*generated.User, error) {
	var user generated.User
	err := s.db.Preload("Company").First(&user, "username = ?", username).Error
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, fmt.Errorf("user not found")
		}
		return nil, fmt.Errorf("failed to retrieve user: %v", err)
	}
	return &user, nil
}

// CreateUser creates a new user with input validation
func (s *UserService) CreateUser(input CreateUserInput) (*generated.User, error) {
	// Validate company exists
	var company generated.Company
	if err := s.db.First(&company, "id = ?", input.CompanyID).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, fmt.Errorf("company not found")
		}
		return nil, fmt.Errorf("failed to validate company: %v", err)
	}

	// Check username uniqueness
	var existingUser generated.User
	if err := s.db.First(&existingUser, "username = ?", input.Username).Error; err == nil {
		return nil, fmt.Errorf("username already exists")
	} else if !errors.Is(err, gorm.ErrRecordNotFound) {
		return nil, fmt.Errorf("failed to check username: %v", err)
	}

	// Create user model from input
	var email *string
	if input.Email != "" {
		email = &input.Email
	}
	
	user := &generated.User{
		Username:  input.Username,
		Nama:      input.Nama,
		Email:     email,
		Role:      input.Role,
		CompanyID: input.CompanyID,
		IsActive:  true,
		CreatedAt: time.Now(),
		UpdatedAt: time.Now(),
	}

	// Create user
	if err := s.db.Create(user).Error; err != nil {
		return nil, fmt.Errorf("failed to create user: %v", err)
	}

	// Reload with relationships
	return s.GetUserByID(user.ID)
}

// UpdateUser updates an existing user using input struct
func (s *UserService) UpdateUser(input UpdateUserInput) (*generated.User, error) {
	// Validate user exists
	var user generated.User
	if err := s.db.First(&user, "id = ?", input.ID).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, fmt.Errorf("user not found")
		}
		return nil, fmt.Errorf("failed to find user: %v", err)
	}

	// Prepare updates map
	updates := make(map[string]interface{})

	// If username is being updated, check uniqueness
	if input.Username != "" && input.Username != user.Username {
		var existingUser generated.User
		if err := s.db.First(&existingUser, "username = ? AND id != ?", input.Username, input.ID).Error; err == nil {
			return nil, fmt.Errorf("username already exists")
		} else if !errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, fmt.Errorf("failed to check username: %v", err)
		}
		updates["username"] = input.Username
	}

	// Update nama if provided
	if input.Nama != "" && input.Nama != user.Nama {
		updates["nama"] = input.Nama
	}

	// Update email if provided
	if input.Email != "" && (user.Email == nil || input.Email != *user.Email) {
		updates["email"] = &input.Email
	}

	// Update role if provided
	if input.Role != nil && *input.Role != user.Role {
		updates["role"] = *input.Role
	}

	// If company is being updated, validate it exists
	if input.CompanyID != "" && input.CompanyID != user.CompanyID {
		var company generated.Company
		if err := s.db.First(&company, "id = ?", input.CompanyID).Error; err != nil {
			if errors.Is(err, gorm.ErrRecordNotFound) {
				return nil, fmt.Errorf("company not found")
			}
			return nil, fmt.Errorf("failed to validate company: %v", err)
		}
		updates["company_id"] = input.CompanyID
	}

	// Only update if there are changes
	if len(updates) > 0 {
		if err := s.db.Model(&user).Updates(updates).Error; err != nil {
			return nil, fmt.Errorf("failed to update user: %v", err)
		}
	}

	// Reload with relationships
	return s.GetUserByID(input.ID)
}

// UpdateUserLegacy updates an existing user using map (kept for backward compatibility)
func (s *UserService) UpdateUserLegacy(id string, updates map[string]interface{}) (*generated.User, error) {
	// Validate user exists
	var user generated.User
	if err := s.db.First(&user, "id = ?", id).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, fmt.Errorf("user not found")
		}
		return nil, fmt.Errorf("failed to find user: %v", err)
	}

	// If username is being updated, check uniqueness
	if username, exists := updates["username"]; exists {
		var existingUser generated.User
		if err := s.db.First(&existingUser, "username = ? AND id != ?", username, id).Error; err == nil {
			return nil, fmt.Errorf("username already exists")
		} else if !errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, fmt.Errorf("failed to check username: %v", err)
		}
	}

	// If company is being updated, validate it exists
	if companyID, exists := updates["company_id"]; exists {
		var company generated.Company
		if err := s.db.First(&company, "id = ?", companyID).Error; err != nil {
			if errors.Is(err, gorm.ErrRecordNotFound) {
				return nil, fmt.Errorf("company not found")
			}
			return nil, fmt.Errorf("failed to validate company: %v", err)
		}
	}

	// Update user
	if err := s.db.Model(&user).Updates(updates).Error; err != nil {
		return nil, fmt.Errorf("failed to update user: %v", err)
	}

	// Reload with relationships
	return s.GetUserByID(id)
}

// DeleteUser soft deletes a user
func (s *UserService) DeleteUser(id string) error {
	// Check if user exists
	var user generated.User
	if err := s.db.First(&user, "id = ?", id).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return fmt.Errorf("user not found")
		}
		return fmt.Errorf("failed to find user: %v", err)
	}

	// Soft delete
	if err := s.db.Delete(&user).Error; err != nil {
		return fmt.Errorf("failed to delete user: %v", err)
	}

	return nil
}

// GetUsersByRole retrieves users by role
func (s *UserService) GetUsersByRole(role generated.UserRole) ([]*generated.User, error) {
	var users []*generated.User
	err := s.db.Preload("Company").Where("role = ?", role).Find(&users).Error
	if err != nil {
		return nil, fmt.Errorf("failed to retrieve users by role: %v", err)
	}
	return users, nil
}

// GetUsersByCompany retrieves users by company ID
func (s *UserService) GetUsersByCompany(companyID string) ([]*generated.User, error) {
	var users []*generated.User
	err := s.db.Preload("Company").Where("company_id = ?", companyID).Find(&users).Error
	if err != nil {
		return nil, fmt.Errorf("failed to retrieve users by company: %v", err)
	}
	return users, nil
}
