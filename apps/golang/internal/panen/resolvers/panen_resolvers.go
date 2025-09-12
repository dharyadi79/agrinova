package resolvers

import (
	"context"

	"gorm.io/gorm"

	"agrinovagraphql/server/internal/graphql/generated"
	"agrinovagraphql/server/internal/panen/models"
	panenServices "agrinovagraphql/server/internal/panen/services"
)

type PanenResolver struct {
	db      *gorm.DB
	service *panenServices.PanenService
}

func NewPanenResolver(db *gorm.DB) *PanenResolver {
	return &PanenResolver{
		db:      db,
		service: panenServices.NewPanenService(db),
	}
}

// Query Resolvers

// HarvestRecords retrieves all harvest records
func (r *PanenResolver) HarvestRecords(ctx context.Context) ([]*models.HarvestRecord, error) {
	return r.service.GetHarvestRecords(ctx)
}

// HarvestRecord retrieves a specific harvest record by ID
func (r *PanenResolver) HarvestRecord(ctx context.Context, id string) (*models.HarvestRecord, error) {
	return r.service.GetHarvestRecord(ctx, id)
}

// HarvestRecordsByStatus retrieves harvest records filtered by status
func (r *PanenResolver) HarvestRecordsByStatus(ctx context.Context, status generated.HarvestStatus) ([]*models.HarvestRecord, error) {
	return r.service.GetHarvestRecordsByStatus(ctx, status)
}

// Mutation Resolvers

// CreateHarvestRecord creates a new harvest record
func (r *PanenResolver) CreateHarvestRecord(ctx context.Context, input generated.CreateHarvestRecordInput) (*models.HarvestRecord, error) {
	return r.service.CreateHarvestRecord(ctx, input)
}

// UpdateHarvestRecord updates an existing harvest record
func (r *PanenResolver) UpdateHarvestRecord(ctx context.Context, input generated.UpdateHarvestRecordInput) (*models.HarvestRecord, error) {
	return r.service.UpdateHarvestRecord(ctx, input)
}

// ApproveHarvestRecord approves a harvest record
func (r *PanenResolver) ApproveHarvestRecord(ctx context.Context, input generated.ApproveHarvestInput) (*models.HarvestRecord, error) {
	return r.service.ApproveHarvestRecord(ctx, input)
}

// RejectHarvestRecord rejects a harvest record with reason
func (r *PanenResolver) RejectHarvestRecord(ctx context.Context, input generated.RejectHarvestInput) (*models.HarvestRecord, error) {
	return r.service.RejectHarvestRecord(ctx, input)
}

// DeleteHarvestRecord deletes a harvest record (soft delete)
func (r *PanenResolver) DeleteHarvestRecord(ctx context.Context, id string) (bool, error) {
	return r.service.DeleteHarvestRecord(ctx, id)
}

// Field Resolvers

// Mandor resolves the mandor field for HarvestRecord
func (r *PanenResolver) HarvestRecord_Mandor(ctx context.Context, obj *generated.HarvestRecord) (*generated.User, error) {
	return obj.Mandor, nil
}

// Block resolves the block field for HarvestRecord
func (r *PanenResolver) HarvestRecord_Block(ctx context.Context, obj *generated.HarvestRecord) (*generated.Block, error) {
	return obj.Block, nil
}

// Subscription Resolvers

// HarvestRecordCreated handles subscription for newly created harvest records
func (r *PanenResolver) HarvestRecordCreated(ctx context.Context) (<-chan *models.HarvestRecord, error) {
	// Create a channel for the subscription
	ch := make(chan *models.HarvestRecord, 1)

	// In a real implementation, this would connect to a message broker
	// For now, we'll return an empty channel
	go func() {
		defer close(ch)
		// TODO: Implement real-time subscription logic
		// This could integrate with Redis, WebSocket, or other message brokers
		<-ctx.Done()
	}()

	return ch, nil
}

// HarvestRecordApproved handles subscription for approved harvest records
func (r *PanenResolver) HarvestRecordApproved(ctx context.Context) (<-chan *models.HarvestRecord, error) {
	ch := make(chan *models.HarvestRecord, 1)

	go func() {
		defer close(ch)
		// TODO: Implement real-time subscription logic for approved records
		<-ctx.Done()
	}()

	return ch, nil
}

// HarvestRecordRejected handles subscription for rejected harvest records
func (r *PanenResolver) HarvestRecordRejected(ctx context.Context) (<-chan *models.HarvestRecord, error) {
	ch := make(chan *models.HarvestRecord, 1)

	go func() {
		defer close(ch)
		// TODO: Implement real-time subscription logic for rejected records
		<-ctx.Done()
	}()

	return ch, nil
}