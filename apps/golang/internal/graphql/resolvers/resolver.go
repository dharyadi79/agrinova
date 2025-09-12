package resolvers

import (
	"gorm.io/gorm"
	
	"agrinovagraphql/server/internal/graphql/generated"
	authServices "agrinovagraphql/server/internal/auth/services"
	authResolvers "agrinovagraphql/server/internal/auth/resolvers"
	masterServices "agrinovagraphql/server/internal/master/services"
	masterResolvers "agrinovagraphql/server/internal/master/resolvers"
	masterRepositories "agrinovagraphql/server/internal/master/repositories"
	panenResolvers "agrinovagraphql/server/internal/panen/resolvers"
	gateCheckResolvers "agrinovagraphql/server/internal/gatecheck/resolvers"
	websocketResolvers "agrinovagraphql/server/internal/websocket/resolvers"
)

// This file will not be regenerated automatically.
//
// It serves as dependency injection for your app, add any dependencies you require here.

type Resolver struct {
	db *gorm.DB
	
	// Services
	RoleHierarchyService *authServices.RoleHierarchyService
	
	// Domain resolvers
	AuthResolver      *authResolvers.AuthResolver
	MasterResolver    *masterResolvers.MasterResolver
	PanenResolver     *panenResolvers.PanenResolver
	GateCheckResolver *gateCheckResolvers.GateCheckResolver
	
	// WebSocket resolver
	WebSocketSubscriptionResolver *websocketResolvers.SubscriptionResolver
	
	// Event broadcaster (can be injected later)
	EventBroadcaster interface{
		OnHarvestRecordCreated(record *generated.HarvestRecord)
		OnHarvestRecordApproved(record *generated.HarvestRecord)
		OnHarvestRecordRejected(record *generated.HarvestRecord)
		OnGateCheckCreated(record *generated.GateCheckRecord)
		OnGateCheckCompleted(record *generated.GateCheckRecord)
	}
}

// NewResolver creates a new resolver with all domain resolvers initialized
func NewResolver(
	db *gorm.DB,
	jwtService *authServices.JWTService,
	cookieService *authServices.CookieService,
	userService *authServices.UserService,
	passwordService *authServices.PasswordService,
	deviceService *authServices.DeviceService,
	platformService *authServices.PlatformDetectionService,
	rateLimitService *authServices.RateLimitService,
	securityLoggingService *authServices.SecurityLoggingService,
) *Resolver {
	// Initialize master domain
	masterRepository := masterRepositories.NewMasterRepository(db)
	masterService := masterServices.NewMasterService(masterRepository, db)
	
	// Initialize role hierarchy service
	roleHierarchyService := authServices.NewRoleHierarchyService()
	
	// Initialize domain services
	authService := authServices.NewAuthService(db, jwtService, cookieService, userService, passwordService, deviceService, masterService)
	
	// Initialize web auth service
	webAuthService := authServices.NewWebAuthService(db, cookieService, passwordService, userService, masterService)
	
	// Initialize web auth resolver
	webAuthResolver := authResolvers.NewWebAuthResolver(webAuthService, authService, cookieService, passwordService, userService, securityLoggingService)
	
	masterResolver := masterResolvers.NewMasterResolver(masterService)
	
	// Initialize panen (harvest) domain
	panenResolver := panenResolvers.NewPanenResolver(db)
	
	// Initialize gatecheck domain
	gateCheckResolver := gateCheckResolvers.NewGateCheckResolver(db)
	
	return &Resolver{
		db:                   db,
		RoleHierarchyService: roleHierarchyService,
		AuthResolver:         authResolvers.NewAuthResolver(authService, webAuthResolver, jwtService, cookieService, userService, passwordService, deviceService, platformService, rateLimitService, securityLoggingService),
		MasterResolver:       masterResolver,
		PanenResolver:        panenResolver,
		GateCheckResolver:    gateCheckResolver,
	}
}
