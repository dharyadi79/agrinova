package resolvers

import (
	"context"
	
	"agrinovagraphql/server/internal/master/services"
	"agrinovagraphql/server/internal/master/models"
	"agrinovagraphql/server/internal/graphql/generated"
)

// MasterResolver handles master data GraphQL operations
type MasterResolver struct {
	masterService services.MasterService
}

// NewMasterResolver creates a new master resolver
func NewMasterResolver(masterService services.MasterService) *MasterResolver {
	return &MasterResolver{
		masterService: masterService,
	}
}

// Company operations

func (r *MasterResolver) CreateCompany(ctx context.Context, input generated.CreateCompanyInput) (*generated.Company, error) {
	userID, err := r.getUserIDFromContext(ctx)
	if err != nil {
		return nil, err
	}
	
	req := &models.CreateCompanyRequest{
		Nama:    input.Nama,
		Alamat:  stringFromPtr(input.Alamat),
		Telepon: stringFromPtr(input.Telepon),
	}
	
	company, err := r.masterService.CreateCompany(ctx, req, userID)
	if err != nil {
		return nil, err
	}
	
	return r.convertCompanyToGraphQL(company), nil
}

func (r *MasterResolver) UpdateCompany(ctx context.Context, input generated.UpdateCompanyInput) (*generated.Company, error) {
	userID, err := r.getUserIDFromContext(ctx)
	if err != nil {
		return nil, err
	}
	
	req := &models.UpdateCompanyRequest{
		ID:      input.ID,
		Nama:    input.Nama,
		Alamat:  input.Alamat,
		Telepon: input.Telepon,
	}
	
	if input.Status != nil {
		status := models.CompanyStatus(*input.Status)
		req.Status = &status
	}
	
	company, err := r.masterService.UpdateCompany(ctx, req, userID)
	if err != nil {
		return nil, err
	}
	
	return r.convertCompanyToGraphQL(company), nil
}

func (r *MasterResolver) DeleteCompany(ctx context.Context, id string) (bool, error) {
	userID, err := r.getUserIDFromContext(ctx)
	if err != nil {
		return false, err
	}
	
	if err := r.masterService.DeleteCompany(ctx, id, userID); err != nil {
		return false, err
	}
	
	return true, nil
}

func (r *MasterResolver) GetCompanies(ctx context.Context) ([]*generated.Company, error) {
	userID, err := r.getUserIDFromContext(ctx)
	if err != nil {
		return nil, err
	}
	
	companies, err := r.masterService.GetCompanies(ctx, nil, userID)
	if err != nil {
		return nil, err
	}
	
	result := make([]*generated.Company, len(companies))
	for i, company := range companies {
		result[i] = r.convertCompanyToGraphQL(company)
	}
	
	return result, nil
}

func (r *MasterResolver) GetCompany(ctx context.Context, id string) (*generated.Company, error) {
	userID, err := r.getUserIDFromContext(ctx)
	if err != nil {
		return nil, err
	}
	
	company, err := r.masterService.GetCompanyByID(ctx, id, userID)
	if err != nil {
		return nil, err
	}
	
	return r.convertCompanyToGraphQL(company), nil
}

// Estate operations

func (r *MasterResolver) CreateEstate(ctx context.Context, input generated.CreateEstateInput) (*generated.Estate, error) {
	userID, err := r.getUserIDFromContext(ctx)
	if err != nil {
		return nil, err
	}
	
	req := &models.CreateEstateRequest{
		Nama:      input.Nama,
		Lokasi:    stringFromPtr(input.Lokasi),
		LuasHa:    input.LuasHa,
		CompanyID: input.CompanyID,
	}
	
	estate, err := r.masterService.CreateEstate(ctx, req, userID)
	if err != nil {
		return nil, err
	}
	
	return r.convertEstateToGraphQL(estate), nil
}

func (r *MasterResolver) UpdateEstate(ctx context.Context, input generated.UpdateEstateInput) (*generated.Estate, error) {
	userID, err := r.getUserIDFromContext(ctx)
	if err != nil {
		return nil, err
	}
	
	req := &models.UpdateEstateRequest{
		ID:     input.ID,
		Nama:   input.Nama,
		Lokasi: input.Lokasi,
		LuasHa: input.LuasHa,
	}
	
	estate, err := r.masterService.UpdateEstate(ctx, req, userID)
	if err != nil {
		return nil, err
	}
	
	return r.convertEstateToGraphQL(estate), nil
}

func (r *MasterResolver) DeleteEstate(ctx context.Context, id string) (bool, error) {
	userID, err := r.getUserIDFromContext(ctx)
	if err != nil {
		return false, err
	}
	
	if err := r.masterService.DeleteEstate(ctx, id, userID); err != nil {
		return false, err
	}
	
	return true, nil
}

func (r *MasterResolver) GetEstates(ctx context.Context) ([]*generated.Estate, error) {
	userID, err := r.getUserIDFromContext(ctx)
	if err != nil {
		return nil, err
	}
	
	estates, err := r.masterService.GetEstates(ctx, nil, userID)
	if err != nil {
		return nil, err
	}
	
	result := make([]*generated.Estate, len(estates))
	for i, estate := range estates {
		result[i] = r.convertEstateToGraphQL(estate)
	}
	
	return result, nil
}

func (r *MasterResolver) GetEstate(ctx context.Context, id string) (*generated.Estate, error) {
	userID, err := r.getUserIDFromContext(ctx)
	if err != nil {
		return nil, err
	}
	
	estate, err := r.masterService.GetEstateByID(ctx, id, userID)
	if err != nil {
		return nil, err
	}
	
	return r.convertEstateToGraphQL(estate), nil
}

// Block operations

func (r *MasterResolver) CreateBlock(ctx context.Context, input generated.CreateBlockInput) (*generated.Block, error) {
	userID, err := r.getUserIDFromContext(ctx)
	if err != nil {
		return nil, err
	}
	
	req := &models.CreateBlockRequest{
		KodeBlok:     input.KodeBlok,
		Nama:         input.Nama,
		LuasHa:       input.LuasHa,
		JenisTanaman: stringFromPtr(input.JenisTanaman),
		TahunTanam:   int32PtrToIntPtr(input.TahunTanam),
		DivisionID:   input.DivisionID,
	}
	
	block, err := r.masterService.CreateBlock(ctx, req, userID)
	if err != nil {
		return nil, err
	}
	
	return r.convertBlockToGraphQL(block), nil
}

func (r *MasterResolver) UpdateBlock(ctx context.Context, input generated.UpdateBlockInput) (*generated.Block, error) {
	userID, err := r.getUserIDFromContext(ctx)
	if err != nil {
		return nil, err
	}
	
	req := &models.UpdateBlockRequest{
		ID:           input.ID,
		KodeBlok:     input.KodeBlok,
		Nama:         input.Nama,
		LuasHa:       input.LuasHa,
		JenisTanaman: input.JenisTanaman,
		TahunTanam:   int32PtrToIntPtr(input.TahunTanam),
	}
	
	block, err := r.masterService.UpdateBlock(ctx, req, userID)
	if err != nil {
		return nil, err
	}
	
	return r.convertBlockToGraphQL(block), nil
}

func (r *MasterResolver) DeleteBlock(ctx context.Context, id string) (bool, error) {
	userID, err := r.getUserIDFromContext(ctx)
	if err != nil {
		return false, err
	}
	
	if err := r.masterService.DeleteBlock(ctx, id, userID); err != nil {
		return false, err
	}
	
	return true, nil
}

func (r *MasterResolver) GetBlocks(ctx context.Context) ([]*generated.Block, error) {
	userID, err := r.getUserIDFromContext(ctx)
	if err != nil {
		return nil, err
	}
	
	blocks, err := r.masterService.GetBlocks(ctx, nil, userID)
	if err != nil {
		return nil, err
	}
	
	result := make([]*generated.Block, len(blocks))
	for i, block := range blocks {
		result[i] = r.convertBlockToGraphQL(block)
	}
	
	return result, nil
}

func (r *MasterResolver) GetBlock(ctx context.Context, id string) (*generated.Block, error) {
	userID, err := r.getUserIDFromContext(ctx)
	if err != nil {
		return nil, err
	}
	
	block, err := r.masterService.GetBlockByID(ctx, id, userID)
	if err != nil {
		return nil, err
	}
	
	return r.convertBlockToGraphQL(block), nil
}

// Division operations

func (r *MasterResolver) CreateDivision(ctx context.Context, input generated.CreateDivisionInput) (*generated.Division, error) {
	userID, err := r.getUserIDFromContext(ctx)
	if err != nil {
		return nil, err
	}
	
	req := &models.CreateDivisionRequest{
		Nama:     input.Nama,
		Kode:     input.Kode,
		EstateID: input.EstateID,
	}
	
	division, err := r.masterService.CreateDivision(ctx, req, userID)
	if err != nil {
		return nil, err
	}
	
	return r.convertDivisionToGraphQL(division), nil
}

func (r *MasterResolver) UpdateDivision(ctx context.Context, input generated.UpdateDivisionInput) (*generated.Division, error) {
	userID, err := r.getUserIDFromContext(ctx)
	if err != nil {
		return nil, err
	}
	
	req := &models.UpdateDivisionRequest{
		ID:   input.ID,
		Nama: input.Nama,
		Kode: input.Kode,
	}
	
	division, err := r.masterService.UpdateDivision(ctx, req, userID)
	if err != nil {
		return nil, err
	}
	
	return r.convertDivisionToGraphQL(division), nil
}

func (r *MasterResolver) DeleteDivision(ctx context.Context, id string) (bool, error) {
	userID, err := r.getUserIDFromContext(ctx)
	if err != nil {
		return false, err
	}
	
	if err := r.masterService.DeleteDivision(ctx, id, userID); err != nil {
		return false, err
	}
	
	return true, nil
}

func (r *MasterResolver) GetDivisions(ctx context.Context) ([]*generated.Division, error) {
	userID, err := r.getUserIDFromContext(ctx)
	if err != nil {
		return nil, err
	}
	
	divisions, err := r.masterService.GetDivisions(ctx, nil, userID)
	if err != nil {
		return nil, err
	}
	
	result := make([]*generated.Division, len(divisions))
	for i, division := range divisions {
		result[i] = r.convertDivisionToGraphQL(division)
	}
	
	return result, nil
}

func (r *MasterResolver) GetDivision(ctx context.Context, id string) (*generated.Division, error) {
	userID, err := r.getUserIDFromContext(ctx)
	if err != nil {
		return nil, err
	}
	
	division, err := r.masterService.GetDivisionByID(ctx, id, userID)
	if err != nil {
		return nil, err
	}
	
	return r.convertDivisionToGraphQL(division), nil
}

// Assignment operations

func (r *MasterResolver) AssignUserToEstate(ctx context.Context, userID string, estateID string) (*generated.UserEstateAssignment, error) {
	assignerID, err := r.getUserIDFromContext(ctx)
	if err != nil {
		return nil, err
	}
	
	req := &models.AssignUserToEstateRequest{
		UserID:   userID,
		EstateID: estateID,
	}
	
	assignment, err := r.masterService.AssignUserToEstate(ctx, req, assignerID)
	if err != nil {
		return nil, err
	}
	
	return r.convertEstateAssignmentToGraphQL(assignment), nil
}

func (r *MasterResolver) AssignUserToDivision(ctx context.Context, userID string, divisionID string) (*generated.UserDivisionAssignment, error) {
	assignerID, err := r.getUserIDFromContext(ctx)
	if err != nil {
		return nil, err
	}
	
	req := &models.AssignUserToDivisionRequest{
		UserID:     userID,
		DivisionID: divisionID,
	}
	
	assignment, err := r.masterService.AssignUserToDivision(ctx, req, assignerID)
	if err != nil {
		return nil, err
	}
	
	return r.convertDivisionAssignmentToGraphQL(assignment), nil
}

func (r *MasterResolver) AssignUserToCompany(ctx context.Context, userID string, companyID string) (*generated.UserCompanyAssignment, error) {
	assignerID, err := r.getUserIDFromContext(ctx)
	if err != nil {
		return nil, err
	}
	
	req := &models.AssignUserToCompanyRequest{
		UserID:    userID,
		CompanyID: companyID,
	}
	
	assignment, err := r.masterService.AssignUserToCompany(ctx, req, assignerID)
	if err != nil {
		return nil, err
	}
	
	return r.convertCompanyAssignmentToGraphQL(assignment), nil
}

func (r *MasterResolver) RemoveEstateAssignment(ctx context.Context, id string) (bool, error) {
	userID, err := r.getUserIDFromContext(ctx)
	if err != nil {
		return false, err
	}
	
	if err := r.masterService.RemoveEstateAssignment(ctx, id, userID); err != nil {
		return false, err
	}
	
	return true, nil
}

func (r *MasterResolver) RemoveDivisionAssignment(ctx context.Context, id string) (bool, error) {
	userID, err := r.getUserIDFromContext(ctx)
	if err != nil {
		return false, err
	}
	
	if err := r.masterService.RemoveDivisionAssignment(ctx, id, userID); err != nil {
		return false, err
	}
	
	return true, nil
}

func (r *MasterResolver) RemoveCompanyAssignment(ctx context.Context, id string) (bool, error) {
	userID, err := r.getUserIDFromContext(ctx)
	if err != nil {
		return false, err
	}
	
	if err := r.masterService.RemoveCompanyAssignment(ctx, id, userID); err != nil {
		return false, err
	}
	
	return true, nil
}

// Assignment query operations

func (r *MasterResolver) GetMyAssignments(ctx context.Context) (*generated.UserAssignments, error) {
	userID, err := r.getUserIDFromContext(ctx)
	if err != nil {
		return nil, err
	}
	
	assignments, err := r.masterService.GetUserAssignments(ctx, userID)
	if err != nil {
		return nil, err
	}
	
	return r.convertUserAssignmentsToGraphQL(assignments), nil
}

func (r *MasterResolver) GetEstateAssignments(ctx context.Context) ([]*generated.UserEstateAssignment, error) {
	userID, err := r.getUserIDFromContext(ctx)
	if err != nil {
		return nil, err
	}
	
	assignments, err := r.masterService.GetEstateAssignments(ctx, userID)
	if err != nil {
		return nil, err
	}
	
	result := make([]*generated.UserEstateAssignment, len(assignments))
	for i, assignment := range assignments {
		result[i] = r.convertEstateAssignmentToGraphQL(assignment)
	}
	
	return result, nil
}

func (r *MasterResolver) GetDivisionAssignments(ctx context.Context) ([]*generated.UserDivisionAssignment, error) {
	userID, err := r.getUserIDFromContext(ctx)
	if err != nil {
		return nil, err
	}
	
	assignments, err := r.masterService.GetDivisionAssignments(ctx, userID)
	if err != nil {
		return nil, err
	}
	
	result := make([]*generated.UserDivisionAssignment, len(assignments))
	for i, assignment := range assignments {
		result[i] = r.convertDivisionAssignmentToGraphQL(assignment)
	}
	
	return result, nil
}

func (r *MasterResolver) GetCompanyAssignments(ctx context.Context) ([]*generated.UserCompanyAssignment, error) {
	userID, err := r.getUserIDFromContext(ctx)
	if err != nil {
		return nil, err
	}
	
	assignments, err := r.masterService.GetCompanyAssignments(ctx, userID)
	if err != nil {
		return nil, err
	}
	
	result := make([]*generated.UserCompanyAssignment, len(assignments))
	for i, assignment := range assignments {
		result[i] = r.convertCompanyAssignmentToGraphQL(assignment)
	}
	
	return result, nil
}

// Conversion functions

func (r *MasterResolver) convertCompanyToGraphQL(company *models.Company) *generated.Company {
	return &generated.Company{
		ID:        company.ID,
		Nama:      company.Nama,
		Alamat:    company.Alamat,
		Telepon:   company.Telepon,
		Status:    generated.CompanyStatus(company.Status),
		CreatedAt: company.CreatedAt,
		UpdatedAt: company.UpdatedAt,
		// Users and Estates will be handled by GraphQL field resolvers
	}
}

func (r *MasterResolver) convertEstateToGraphQL(estate *models.Estate) *generated.Estate {
	return &generated.Estate{
		ID:        estate.ID,
		Nama:      estate.Nama,
		Lokasi:    estate.Lokasi,
		LuasHa:    estate.LuasHa,
		CompanyID: estate.CompanyID,
		CreatedAt: estate.CreatedAt,
		UpdatedAt: estate.UpdatedAt,
		// Company and Divisions will be handled by GraphQL field resolvers
	}
}

func (r *MasterResolver) convertBlockToGraphQL(block *models.Block) *generated.Block {
	return &generated.Block{
		ID:           block.ID,
		KodeBlok:     block.KodeBlok,
		Nama:         block.Nama,
		LuasHa:       block.LuasHa,
		JenisTanaman: block.JenisTanaman,
		TahunTanam:   block.TahunTanam,
		DivisionID:   block.DivisionID,
		CreatedAt:    block.CreatedAt,
		UpdatedAt:    block.UpdatedAt,
		// Division and HarvestRecords will be handled by GraphQL field resolvers
	}
}

func (r *MasterResolver) convertDivisionToGraphQL(division *models.Division) *generated.Division {
	return &generated.Division{
		ID:        division.ID,
		Nama:      division.Nama,
		Kode:      division.Kode,
		EstateID:  division.EstateID,
		CreatedAt: division.CreatedAt,
		UpdatedAt: division.UpdatedAt,
		// Estate will be handled by GraphQL field resolvers
	}
}

func (r *MasterResolver) convertUserToGraphQL(user *generated.User) *generated.User {
	return &generated.User{
		ID:        user.ID,
		Username:  user.Username,
		Nama:      user.Nama,
		Email:     user.Email,
		NoTelpon:  user.NoTelpon,
		Role:      generated.UserRole(user.Role),
		CompanyID: user.CompanyID,
		IsActive:  user.IsActive,
		CreatedAt: user.CreatedAt,
		UpdatedAt: user.UpdatedAt,
		// Company will be handled by GraphQL field resolvers
	}
}

func (r *MasterResolver) convertEstateAssignmentToGraphQL(assignment *models.UserEstateAssignment) *generated.UserEstateAssignment {
	return &generated.UserEstateAssignment{
		ID:         assignment.ID,
		UserID:     assignment.UserID,
		EstateID:   assignment.EstateID,
		IsActive:   assignment.IsActive,
		AssignedBy: assignment.AssignedBy,
		AssignedAt: assignment.AssignedAt,
		CreatedAt:  assignment.CreatedAt,
		UpdatedAt:  assignment.UpdatedAt,
		// User and Estate will be handled by GraphQL field resolvers
	}
}

func (r *MasterResolver) convertDivisionAssignmentToGraphQL(assignment *models.UserDivisionAssignment) *generated.UserDivisionAssignment {
	return &generated.UserDivisionAssignment{
		ID:         assignment.ID,
		UserID:     assignment.UserID,
		DivisionID: assignment.DivisionID,
		IsActive:   assignment.IsActive,
		AssignedBy: assignment.AssignedBy,
		AssignedAt: assignment.AssignedAt,
		CreatedAt:  assignment.CreatedAt,
		UpdatedAt:  assignment.UpdatedAt,
		// User and Division will be handled by GraphQL field resolvers
	}
}

func (r *MasterResolver) convertCompanyAssignmentToGraphQL(assignment *models.UserCompanyAssignment) *generated.UserCompanyAssignment {
	return &generated.UserCompanyAssignment{
		ID:         assignment.ID,
		UserID:     assignment.UserID,
		CompanyID:  assignment.CompanyID,
		IsActive:   assignment.IsActive,
		AssignedBy: assignment.AssignedBy,
		AssignedAt: assignment.AssignedAt,
		CreatedAt:  assignment.CreatedAt,
		UpdatedAt:  assignment.UpdatedAt,
		// User and Company will be handled by GraphQL field resolvers
	}
}

func (r *MasterResolver) convertUserAssignmentsToGraphQL(assignments *models.UserAssignmentsResponse) *generated.UserAssignments {
	// Convert estates
	estates := make([]*generated.Estate, len(assignments.Estates))
	for i, estate := range assignments.Estates {
		estates[i] = r.convertEstateToGraphQL(&estate)
	}
	
	// Convert divisions
	divisions := make([]*generated.Division, len(assignments.Divisions))
	for i, division := range assignments.Divisions {
		divisions[i] = r.convertDivisionToGraphQL(&division)
	}
	
	// Convert companies
	companies := make([]*generated.Company, len(assignments.Companies))
	for i, company := range assignments.Companies {
		companies[i] = r.convertCompanyToGraphQL(&company)
	}
	
	return &generated.UserAssignments{
		Estates:   estates,
		Divisions: divisions,
		Companies: companies,
	}
}

// Helper functions

func (r *MasterResolver) getUserIDFromContext(ctx context.Context) (string, error) {
	// TODO: Extract user ID from JWT context
	// This is a placeholder - in a real implementation, you'd extract this from the JWT token
	// stored in the context by the authentication middleware
	
	userID := ctx.Value("user_id")
	if userID == nil {
		return "", &models.MasterDataError{
			Code:    models.ErrCodePermissionDenied,
			Message: "authentication required",
		}
	}
	
	userIDStr, ok := userID.(string)
	if !ok {
		return "", &models.MasterDataError{
			Code:    models.ErrCodePermissionDenied,
			Message: "invalid user context",
		}
	}
	
	return userIDStr, nil
}

func stringFromPtr(s *string) string {
	if s == nil {
		return ""
	}
	return *s
}

func ptrToString(s string) *string {
	if s == "" {
		return nil
	}
	return &s
}

func intFromPtr(i *int) int {
	if i == nil {
		return 0
	}
	return *i
}

func int32PtrToIntPtr(i32 *int32) *int {
	if i32 == nil {
		return nil
	}
	i := int(*i32)
	return &i
}

func intPtrToInt32Ptr(i *int) *int32 {
	if i == nil {
		return nil
	}
	i32 := int32(*i)
	return &i32
}