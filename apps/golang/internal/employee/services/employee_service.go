package services

import (
	"context"
	"fmt"

	"agrinovagraphql/server/internal/employee/models"
	"agrinovagraphql/server/internal/graphql/domain/master"

	"gorm.io/gorm"
)

type EmployeeService struct {
	db *gorm.DB
}

func NewEmployeeService(db *gorm.DB) *EmployeeService {
	return &EmployeeService{
		db: db,
	}
}

func (s *EmployeeService) CreateEmployee(ctx context.Context, input master.CreateEmployeeInput) (*models.Employee, error) {
	employee := models.Employee{
		NIK:        input.Nik,
		Name:       input.Name,
		Role:       input.Role,
		CompanyID:  input.CompanyID,
		DivisionID: input.DivisionID,
		IsActive:   true,
	}

	if input.PhotoURL != nil {
		employee.PhotoURL = *input.PhotoURL
	}

	if err := s.db.Create(&employee).Error; err != nil {
		return nil, fmt.Errorf("failed to create employee: %w", err)
	}

	return &employee, nil
}

func (s *EmployeeService) UpdateEmployee(ctx context.Context, input master.UpdateEmployeeInput) (*models.Employee, error) {
	var employee models.Employee
	if err := s.db.First(&employee, "id = ?", input.ID).Error; err != nil {
		return nil, fmt.Errorf("employee not found: %w", err)
	}

	if input.Name != nil {
		employee.Name = *input.Name
	}
	if input.Role != nil {
		employee.Role = *input.Role
	}
	if input.CompanyID != nil {
		employee.CompanyID = *input.CompanyID
	}
	if input.DivisionID != nil {
		employee.DivisionID = input.DivisionID
	}
	if input.PhotoURL != nil {
		employee.PhotoURL = *input.PhotoURL
	}
	if input.IsActive != nil {
		employee.IsActive = *input.IsActive
	}

	if err := s.db.Save(&employee).Error; err != nil {
		return nil, fmt.Errorf("failed to update employee: %w", err)
	}

	return &employee, nil
}

func (s *EmployeeService) SyncEmployees(ctx context.Context, input []*master.SyncEmployeeInput) ([]*models.Employee, error) {
	var syncedEmployees []*models.Employee

	// Use transaction for bulk sync
	err := s.db.Transaction(func(tx *gorm.DB) error {
		for _, item := range input {
			var employee models.Employee

			// Upsert logic based on NIK + CompanyID
			// Try to find existing employee by NIK and CompanyID
			result := tx.Where("nik = ? AND company_id = ?", item.Nik, item.CompanyID).First(&employee)

			if result.Error == nil {
				// Update existing
				employee.Name = item.Name
				employee.Role = item.Role
				employee.CompanyID = item.CompanyID
				employee.IsActive = item.IsActive
				if item.PhotoURL != nil {
					employee.PhotoURL = *item.PhotoURL
				}
				if err := tx.Save(&employee).Error; err != nil {
					return err
				}
			} else if result.Error == gorm.ErrRecordNotFound {
				// Create new
				employee = models.Employee{
					NIK:       item.Nik,
					Name:      item.Name,
					Role:      item.Role,
					CompanyID: item.CompanyID,
					IsActive:  item.IsActive,
				}
				if item.PhotoURL != nil {
					employee.PhotoURL = *item.PhotoURL
				}
				if err := tx.Create(&employee).Error; err != nil {
					return err
				}
			} else {
				return result.Error
			}

			syncedEmployees = append(syncedEmployees, &employee)
		}
		return nil
	})

	if err != nil {
		return nil, fmt.Errorf("failed to sync employees: %w", err)
	}

	return syncedEmployees, nil
}

func (s *EmployeeService) GetEmployee(ctx context.Context, id string) (*models.Employee, error) {
	var employee models.Employee
	if err := s.db.First(&employee, "id = ?", id).Error; err != nil {
		return nil, fmt.Errorf("employee not found: %w", err)
	}
	return &employee, nil
}

func (s *EmployeeService) GetEmployeeByNIK(ctx context.Context, nik string, companyID string) (*models.Employee, error) {
	var employee models.Employee
	if err := s.db.First(&employee, "nik = ? AND company_id = ?", nik, companyID).Error; err != nil {
		return nil, fmt.Errorf("employee not found: %w", err)
	}
	return &employee, nil
}

func (s *EmployeeService) ListEmployees(ctx context.Context) ([]*models.Employee, error) {
	var employees []*models.Employee
	if err := s.db.Find(&employees).Error; err != nil {
		return nil, fmt.Errorf("failed to list employees: %w", err)
	}
	return employees, nil
}

func (s *EmployeeService) ListEmployeesByCompany(ctx context.Context, companyID string) ([]*models.Employee, error) {
	var employees []*models.Employee
	if err := s.db.Where("company_id = ?", companyID).Find(&employees).Error; err != nil {
		return nil, fmt.Errorf("failed to list employees by company: %w", err)
	}
	return employees, nil
}
