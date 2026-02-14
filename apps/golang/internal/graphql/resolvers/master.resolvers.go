package resolvers

import (
	employeeModels "agrinovagraphql/server/internal/employee/models"
	"agrinovagraphql/server/internal/graphql/domain/auth"
	"agrinovagraphql/server/internal/graphql/domain/master"
	"agrinovagraphql/server/internal/graphql/generated"
	"agrinovagraphql/server/internal/middleware"
	"context"
	"fmt"
	"strings"
)

// Master data mutations

// CreateCompany is the resolver for the createCompany field.
func (r *mutationResolver) CreateCompany(ctx context.Context, input master.CreateCompanyInput) (*master.Company, error) {
	return r.MasterResolver.CreateCompany(ctx, input)
}

// UpdateCompany is the resolver for the updateCompany field.
func (r *mutationResolver) UpdateCompany(ctx context.Context, input master.UpdateCompanyInput) (*master.Company, error) {
	return r.MasterResolver.UpdateCompany(ctx, input)
}

// DeleteCompany is the resolver for the deleteCompany field.
func (r *mutationResolver) DeleteCompany(ctx context.Context, id string) (bool, error) {
	return r.MasterResolver.DeleteCompany(ctx, id)
}

// CreateEstate is the resolver for the createEstate field.
func (r *mutationResolver) CreateEstate(ctx context.Context, input master.CreateEstateInput) (*master.Estate, error) {
	return r.MasterResolver.CreateEstate(ctx, input)
}

// UpdateEstate is the resolver for the updateEstate field.
func (r *mutationResolver) UpdateEstate(ctx context.Context, input master.UpdateEstateInput) (*master.Estate, error) {
	return r.MasterResolver.UpdateEstate(ctx, input)
}

// DeleteEstate is the resolver for the deleteEstate field.
func (r *mutationResolver) DeleteEstate(ctx context.Context, id string) (bool, error) {
	return r.MasterResolver.DeleteEstate(ctx, id)
}

// CreateBlock is the resolver for the createBlock field.
func (r *mutationResolver) CreateBlock(ctx context.Context, input master.CreateBlockInput) (*master.Block, error) {
	return r.MasterResolver.CreateBlock(ctx, input)
}

// UpdateBlock is the resolver for the updateBlock field.
func (r *mutationResolver) UpdateBlock(ctx context.Context, input master.UpdateBlockInput) (*master.Block, error) {
	return r.MasterResolver.UpdateBlock(ctx, input)
}

// DeleteBlock is the resolver for the deleteBlock field.
func (r *mutationResolver) DeleteBlock(ctx context.Context, id string) (bool, error) {
	return r.MasterResolver.DeleteBlock(ctx, id)
}

// CreateDivision is the resolver for the createDivision field.
func (r *mutationResolver) CreateDivision(ctx context.Context, input master.CreateDivisionInput) (*master.Division, error) {
	return r.MasterResolver.CreateDivision(ctx, input)
}

// UpdateDivision is the resolver for the updateDivision field.
func (r *mutationResolver) UpdateDivision(ctx context.Context, input master.UpdateDivisionInput) (*master.Division, error) {
	return r.MasterResolver.UpdateDivision(ctx, input)
}

// DeleteDivision is the resolver for the deleteDivision field.
func (r *mutationResolver) DeleteDivision(ctx context.Context, id string) (bool, error) {
	return r.MasterResolver.DeleteDivision(ctx, id)
}

// CreateEmployee is the resolver for the createEmployee field.
func (r *mutationResolver) CreateEmployee(ctx context.Context, input master.CreateEmployeeInput) (*master.Employee, error) {
	userID, err := r.requireRBACPermission(ctx, "employee:create")
	if err != nil {
		return nil, err
	}

	if err := r.validateCompanyScope(ctx, userID, input.CompanyID); err != nil {
		return nil, err
	}

	employee, err := r.EmployeeService.CreateEmployee(ctx, input)
	if err != nil {
		return nil, err
	}
	return convertEmployeeToGraphQL(employee), nil
}

// UpdateEmployee is the resolver for the updateEmployee field.
func (r *mutationResolver) UpdateEmployee(ctx context.Context, input generated.UpdateEmployeeInput) (*master.Employee, error) {
	userID, err := r.requireRBACPermission(ctx, "employee:update")
	if err != nil {
		return nil, err
	}

	existingEmployee, err := r.EmployeeService.GetEmployee(ctx, input.ID)
	if err != nil {
		return nil, err
	}

	if err := r.validateCompanyScope(ctx, userID, existingEmployee.CompanyID); err != nil {
		return nil, err
	}

	if input.CompanyID != nil {
		if err := r.validateCompanyScope(ctx, userID, *input.CompanyID); err != nil {
			return nil, err
		}
	}

	updatedEmployee, err := r.EmployeeService.UpdateEmployee(ctx, master.UpdateEmployeeInput{
		ID:         input.ID,
		Name:       input.Name,
		Role:       input.Role,
		CompanyID:  input.CompanyID,
		DivisionID: input.DivisionID,
		PhotoURL:   input.PhotoURL,
		IsActive:   input.IsActive,
	})
	if err != nil {
		return nil, err
	}
	return convertEmployeeToGraphQL(updatedEmployee), nil
}

// SyncEmployees is the resolver for the syncEmployees field.
func (r *mutationResolver) SyncEmployees(ctx context.Context, input []*generated.SyncEmployeeInput) ([]*master.Employee, error) {
	userID, err := r.requireRBACPermission(ctx, "employee:update")
	if err != nil {
		return nil, err
	}

	convertedInput := make([]*master.SyncEmployeeInput, 0, len(input))
	for _, item := range input {
		if err := r.validateCompanyScope(ctx, userID, item.CompanyID); err != nil {
			return nil, err
		}
		convertedInput = append(convertedInput, &master.SyncEmployeeInput{
			Nik:       item.Nik,
			Name:      item.Name,
			Role:      item.Role,
			CompanyID: item.CompanyID,
			PhotoURL:  item.PhotoURL,
			IsActive:  item.IsActive,
		})
	}

	employees, err := r.EmployeeService.SyncEmployees(ctx, convertedInput)
	if err != nil {
		return nil, err
	}

	result := make([]*master.Employee, 0, len(employees))
	for _, employee := range employees {
		result = append(result, convertEmployeeToGraphQL(employee))
	}
	return result, nil
}

// Master data queries

// Companies is the resolver for the companies field.
func (r *queryResolver) Companies(ctx context.Context, search *string, isActive *bool, page *int32, limit *int32) (*master.CompanyPaginationResponse, error) {
	return r.MasterResolver.GetCompanies(ctx, search, isActive, page, limit)
}

// Company is the resolver for the company field.
func (r *queryResolver) Company(ctx context.Context, id string) (*master.Company, error) {
	return r.MasterResolver.GetCompany(ctx, id)
}

// Estates is the resolver for the estates field.
func (r *queryResolver) Estates(ctx context.Context) ([]*master.Estate, error) {
	return r.MasterResolver.GetEstates(ctx)
}

// Estate is the resolver for the estate field.
func (r *queryResolver) Estate(ctx context.Context, id string) (*master.Estate, error) {
	return r.MasterResolver.GetEstate(ctx, id)
}

// Blocks is the resolver for the blocks field.
func (r *queryResolver) Blocks(ctx context.Context) ([]*master.Block, error) {
	return r.MasterResolver.GetBlocks(ctx)
}

// Block is the resolver for the block field.
func (r *queryResolver) Block(ctx context.Context, id string) (*master.Block, error) {
	return r.MasterResolver.GetBlock(ctx, id)
}

// Divisions is the resolver for the divisions field.
func (r *queryResolver) Divisions(ctx context.Context) ([]*master.Division, error) {
	return r.MasterResolver.GetDivisions(ctx)
}

// Division is the resolver for the division field.
func (r *queryResolver) Division(ctx context.Context, id string) (*master.Division, error) {
	return r.MasterResolver.GetDivision(ctx, id)
}

// MyAssignments is the resolver for the myAssignments field.
func (r *queryResolver) MyAssignments(ctx context.Context) (*auth.UserAssignments, error) {
	panic(fmt.Errorf("not implemented: MyAssignments - myAssignments"))
}

// EstateAssignments is the resolver for the estateAssignments field.
func (r *queryResolver) EstateAssignments(ctx context.Context) ([]*generated.UserEstateAssignment, error) {
	panic(fmt.Errorf("not implemented: EstateAssignments - estateAssignments"))
}

// DivisionAssignments is the resolver for the divisionAssignments field.
func (r *queryResolver) DivisionAssignments(ctx context.Context) ([]*generated.UserDivisionAssignment, error) {
	panic(fmt.Errorf("not implemented: DivisionAssignments - divisionAssignments"))
}

// CompanyAssignments is the resolver for the companyAssignments field.
func (r *queryResolver) CompanyAssignments(ctx context.Context) ([]*generated.UserCompanyAssignment, error) {
	panic(fmt.Errorf("not implemented: CompanyAssignments - companyAssignments"))
}

// Employees is the resolver for the employees field.
func (r *queryResolver) Employees(ctx context.Context) ([]*master.Employee, error) {
	userID, err := r.requireRBACPermission(ctx, "employee:read")
	if err != nil {
		return nil, err
	}

	role := middleware.GetUserRoleFromContext(ctx)
	if role == auth.UserRoleSuperAdmin {
		employees, err := r.EmployeeService.ListEmployees(ctx)
		if err != nil {
			return nil, err
		}
		result := make([]*master.Employee, 0, len(employees))
		for _, employee := range employees {
			result = append(result, convertEmployeeToGraphQL(employee))
		}
		return result, nil
	}

	companyIDs, err := r.getAssignedCompanyIDs(ctx, userID)
	if err != nil {
		return nil, err
	}
	if len(companyIDs) == 0 {
		return []*master.Employee{}, nil
	}

	result := make([]*master.Employee, 0)
	for _, companyID := range companyIDs {
		employees, err := r.EmployeeService.ListEmployeesByCompany(ctx, companyID)
		if err != nil {
			return nil, err
		}
		for _, employee := range employees {
			result = append(result, convertEmployeeToGraphQL(employee))
		}
	}
	return result, nil
}

// Employee is the resolver for the employee field.
func (r *queryResolver) Employee(ctx context.Context, id string) (*master.Employee, error) {
	userID, err := r.requireRBACPermission(ctx, "employee:read")
	if err != nil {
		return nil, err
	}

	employee, err := r.EmployeeService.GetEmployee(ctx, id)
	if err != nil {
		return nil, err
	}

	if err := r.validateCompanyScope(ctx, userID, employee.CompanyID); err != nil {
		return nil, err
	}

	return convertEmployeeToGraphQL(employee), nil
}

// EmployeeByNik is the resolver for the employeeByNik field.
func (r *queryResolver) EmployeeByNik(ctx context.Context, nik string, companyID string) (*master.Employee, error) {
	userID, err := r.requireRBACPermission(ctx, "employee:read")
	if err != nil {
		return nil, err
	}

	if err := r.validateCompanyScope(ctx, userID, companyID); err != nil {
		return nil, err
	}

	employee, err := r.EmployeeService.GetEmployeeByNIK(ctx, nik, companyID)
	if err != nil {
		return nil, err
	}
	return convertEmployeeToGraphQL(employee), nil
}

// EmployeesByCompany is the resolver for the employeesByCompany field.
func (r *queryResolver) EmployeesByCompany(ctx context.Context, companyID string) ([]*master.Employee, error) {
	userID, err := r.requireRBACPermission(ctx, "employee:read")
	if err != nil {
		return nil, err
	}

	if err := r.validateCompanyScope(ctx, userID, companyID); err != nil {
		return nil, err
	}

	employees, err := r.EmployeeService.ListEmployeesByCompany(ctx, companyID)
	if err != nil {
		return nil, err
	}

	result := make([]*master.Employee, 0, len(employees))
	for _, employee := range employees {
		result = append(result, convertEmployeeToGraphQL(employee))
	}
	return result, nil
}

// Assignment mutations

// AssignUserToEstate is the resolver for the assignUserToEstate field.
func (r *mutationResolver) AssignUserToEstate(ctx context.Context, userID string, estateID string) (*generated.UserEstateAssignment, error) {
	panic(fmt.Errorf("not implemented: AssignUserToEstate - assignUserToEstate"))
}

// AssignUserToDivision is the resolver for the assignUserToDivision field.
func (r *mutationResolver) AssignUserToDivision(ctx context.Context, userID string, divisionID string) (*generated.UserDivisionAssignment, error) {
	panic(fmt.Errorf("not implemented: AssignUserToDivision - assignUserToDivision"))
}

// AssignUserToCompany is the resolver for the assignUserToCompany field.
func (r *mutationResolver) AssignUserToCompany(ctx context.Context, userID string, companyID string) (*generated.UserCompanyAssignment, error) {
	panic(fmt.Errorf("not implemented: AssignUserToCompany - assignUserToCompany"))
}

// RemoveEstateAssignment is the resolver for the removeEstateAssignment field.
func (r *mutationResolver) RemoveEstateAssignment(ctx context.Context, id string) (bool, error) {
	panic(fmt.Errorf("not implemented: RemoveEstateAssignment - removeEstateAssignment"))
}

// RemoveDivisionAssignment is the resolver for the removeDivisionAssignment field.
func (r *mutationResolver) RemoveDivisionAssignment(ctx context.Context, id string) (bool, error) {
	panic(fmt.Errorf("not implemented: RemoveDivisionAssignment - removeDivisionAssignment"))
}

// RemoveCompanyAssignment is the resolver for the removeCompanyAssignment field.
func (r *mutationResolver) RemoveCompanyAssignment(ctx context.Context, id string) (bool, error) {
	panic(fmt.Errorf("not implemented: RemoveCompanyAssignment - removeCompanyAssignment"))
}

// Subscription resolvers

// CompanyCreated is the resolver for the companyCreated field.
func (r *subscriptionResolver) CompanyCreated(ctx context.Context) (<-chan *master.Company, error) {
	return r.WebSocketSubscriptionResolver.CompanyCreated(ctx)
}

// CompanyUpdated is the resolver for the companyUpdated field.
func (r *subscriptionResolver) CompanyUpdated(ctx context.Context) (<-chan *master.Company, error) {
	return r.WebSocketSubscriptionResolver.CompanyUpdated(ctx)
}

// CompanyDeleted is the resolver for the companyDeleted field.
func (r *subscriptionResolver) CompanyDeleted(ctx context.Context) (<-chan string, error) {
	return r.WebSocketSubscriptionResolver.CompanyDeleted(ctx)
}

// CompanyStatusChanged is the resolver for the companyStatusChanged field.
func (r *subscriptionResolver) CompanyStatusChanged(ctx context.Context) (<-chan *master.Company, error) {
	return r.WebSocketSubscriptionResolver.CompanyStatusChanged(ctx)
}

// CompanyStatusChange is the resolver for the companyStatusChange subscription field.
func (r *subscriptionResolver) CompanyStatusChange(ctx context.Context) (<-chan *generated.CompanyPerformanceData, error) {
	return nil, fmt.Errorf("temporary stub")
}

func (r *Resolver) requireRBACPermission(ctx context.Context, permission string) (string, error) {
	userID := middleware.GetCurrentUserID(ctx)
	if userID == "" {
		return "", fmt.Errorf("authentication required")
	}

	if r.RBACService == nil {
		return userID, nil
	}

	hasPermission, err := r.RBACService.HasPermission(ctx, userID, permission)
	if err != nil {
		return "", fmt.Errorf("failed to check permission: %w", err)
	}
	if !hasPermission {
		return "", fmt.Errorf("access denied: permission '%s' not granted", permission)
	}

	return userID, nil
}

func (r *Resolver) validateCompanyScope(ctx context.Context, userID, companyID string) error {
	if err := r.MasterResolver.GetMasterService().ValidateCompanyAccess(ctx, userID, companyID); err != nil {
		return fmt.Errorf("access denied: %w", err)
	}
	return nil
}

func (r *Resolver) getAssignedCompanyIDs(ctx context.Context, userID string) ([]string, error) {
	companyIDs := make([]string, 0)
	err := r.db.WithContext(ctx).
		Table("user_company_assignments").
		Where("user_id = ? AND is_active = ?", userID, true).
		Distinct("company_id").
		Pluck("company_id", &companyIDs).Error
	if err != nil {
		return nil, err
	}
	return companyIDs, nil
}

func convertEmployeeToGraphQL(employee *employeeModels.Employee) *master.Employee {
	var photoURL *string
	if strings.TrimSpace(employee.PhotoURL) != "" {
		photoURL = &employee.PhotoURL
	}

	return &master.Employee{
		ID:         employee.ID,
		Nik:        employee.NIK,
		Name:       employee.Name,
		Role:       employee.Role,
		CompanyID:  employee.CompanyID,
		DivisionID: employee.DivisionID,
		PhotoURL:   photoURL,
		IsActive:   employee.IsActive,
		CreatedAt:  employee.CreatedAt,
		UpdatedAt:  employee.UpdatedAt,
	}
}
