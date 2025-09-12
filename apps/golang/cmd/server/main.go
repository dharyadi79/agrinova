package main

import (
	"net/http"
	"strconv"
	"time"

	// GraphQL and service imports
	authServices "agrinovagraphql/server/internal/auth/services"
	"agrinovagraphql/server/internal/graphql/generated"
	"agrinovagraphql/server/internal/middleware"

	// Shared and pkg imports
	"agrinovagraphql/server/internal/graphql/resolvers"
	"agrinovagraphql/server/pkg/database"
	"agrinovagraphql/server/pkg/config"
	"agrinovagraphql/server/pkg/logger"

	// WebSocket imports
	websocketServices "agrinovagraphql/server/internal/websocket/services"
	websocketResolvers "agrinovagraphql/server/internal/websocket/resolvers"

	"github.com/99designs/gqlgen/graphql/handler"
	"github.com/99designs/gqlgen/graphql/handler/extension"
	"github.com/99designs/gqlgen/graphql/handler/transport"
	"github.com/99designs/gqlgen/graphql/playground"
	"github.com/gin-gonic/gin"
	"github.com/gorilla/websocket"
)

func main() {
	// Initialize logger
	log := logger.New()
	log.Info("Starting Agrinova GraphQL Server...")

	// Load configuration
	cfg, err := config.Load()
	if err != nil {
		log.Fatal("Failed to load configuration: %v", err)
	}

	// Set Gin mode
	gin.SetMode(cfg.Server.GinMode)

	// Connect to database
	dbConfig := &database.DatabaseConfig{
		Host:     cfg.Database.Host,
		Port:     strconv.Itoa(cfg.Database.Port),
		User:     cfg.Database.User,
		Password: cfg.Database.Password,
		DBName:   cfg.Database.Name,
		SSLMode:  "disable",
	}
	dbService, err := database.Connect(dbConfig)
	if err != nil {
		log.Fatal("Failed to connect to database: %v", err)
	}
	_ = dbService // Use the database service as needed

	// GraphQL schema will be loaded automatically by gqlgen

	// Initialize services for GraphQL
	services := initializeServices(cfg)

	// Initialize WebSocket services
	connectionManager := websocketServices.NewConnectionManager()
	wsHandler := websocketServices.NewWebSocketHandler(connectionManager, services.auth.jwt, services.auth.user)
	subscriptionResolver := websocketResolvers.NewSubscriptionResolver(wsHandler)
	eventBroadcaster := websocketServices.NewEventBroadcaster(database.GetDB(), wsHandler)

	// Note: GraphQL resolvers are now implemented directly in the resolver package
	
	// Setup Gin router
	router := gin.New()

	// Global middleware
	router.Use(gin.Logger())
	router.Use(gin.Recovery())
	router.Use(corsMiddleware(cfg.CORS.AllowedOrigins))
	router.Use(securityHeadersMiddleware())

	// CSRF Protection middleware (TODO: Implement CSRF middleware)
	// csrfConfig := middleware.DefaultCSRFConfig(
	// 	[]byte(cfg.Auth.CSRFSecret),
	// 	cfg.Auth.CookieDomain,
	// 	cfg.Auth.SecureCookies,
	// )
	// csrfMiddleware := middleware.NewCSRFMiddleware(csrfConfig)
	// router.Use(csrfMiddleware.GraphQLMiddleware())

	// Health check endpoint
	router.GET("/health", func(c *gin.Context) {
		c.JSON(200, gin.H{
			"status":  "ok",
			"service": "agrinova-graphql",
			"version": "1.0.0",
		})
	})

	// Initialize main GraphQL resolver with all services
	resolver := resolvers.NewResolver(
		database.GetDB(), // Pass database connection
		services.auth.jwt,
		services.auth.cookie,
		services.auth.user,
		services.auth.password,
		services.auth.device,
		services.auth.platform,
		services.auth.rateLimit,
		services.auth.securityLogging,
	)
	
	// Add WebSocket subscription resolver to main resolver
	resolver.WebSocketSubscriptionResolver = subscriptionResolver
	
	// Add event broadcaster to resolver
	resolver.EventBroadcaster = eventBroadcaster
	
	// Initialize WebAuth middleware for GraphQL context
	webAuthMiddleware := middleware.NewWebAuthMiddleware(
		services.auth.webAuth,
		services.auth.cookie,
		log,
	)
	
	// Create GraphQL executable schema using gqlgen with WebSocket support
	srv := handler.New(generated.NewExecutableSchema(generated.Config{Resolvers: resolver}))
	
	// Enable introspection for development (playground)
	srv.Use(extension.Introspection{})
	
	// Add WebSocket transport for GraphQL subscriptions
	srv.AddTransport(transport.Websocket{
		Upgrader: websocket.Upgrader{
			CheckOrigin: func(r *http.Request) bool {
				// In production, implement proper origin checking
				return true
			},
		},
	})
	
	// Add other transports
	srv.AddTransport(transport.Options{})
	srv.AddTransport(transport.GET{})
	srv.AddTransport(transport.POST{})
	
	// GraphQL endpoints with HTTP context middleware
	router.POST(cfg.Server.GraphQLEndpoint, 
		webAuthMiddleware.GraphQLContextMiddleware(),
		gin.WrapH(srv),
	)
	router.GET(cfg.Server.GraphQLEndpoint, 
		webAuthMiddleware.GraphQLContextMiddleware(),
		gin.WrapH(srv),
	)
	
	// WebSocket endpoint for direct WebSocket connections (non-GraphQL)
	router.GET("/ws", wsHandler.HandleWebSocket)
	
	// GraphQL playground endpoint  
	router.GET("/playground", gin.WrapH(playground.Handler("GraphQL playground", cfg.Server.GraphQLEndpoint)))

	// Note: REST API endpoints have been removed in favor of pure GraphQL implementation
	// All authentication and business logic is now handled through GraphQL mutations and queries

	// Start server
	port := ":" + strconv.Itoa(cfg.Server.Port)
	log.Info("🚀 GraphQL Server running on http://localhost%s", port)
	log.Info("📊 GraphQL Playground available at http://localhost%s/playground", port)
	log.Info("🔌 WebSocket endpoint available at ws://localhost%s/ws", port)
	log.Info("⚡ GraphQL Subscriptions available at ws://localhost%s%s", port, cfg.Server.GraphQLEndpoint)
	log.Info("🏥 Health check available at http://localhost%s/health", port)

	if err := router.Run(port); err != nil {
		log.Fatal("Failed to start server: %v", err)
	}
}

// Services contains all authentication services for GraphQL
type Services struct {
	auth struct {
		jwt             *authServices.JWTService
		cookie          *authServices.CookieService
		device          *authServices.DeviceService
		platform        *authServices.PlatformDetectionService
		user            *authServices.UserService
		password        *authServices.PasswordService
		rateLimit       *authServices.RateLimitService
		securityLogging *authServices.SecurityLoggingService
		webAuth         *authServices.WebAuthService
	}
}

// initializeServices creates and configures all domain services
func initializeServices(cfg *config.Config) *Services {
	services := &Services{}

	// Initialize auth services with Viper configuration
	jwtConfig := authServices.JWTConfig{
		AccessTokenSecret:    cfg.Auth.JWTAccessSecret,
		RefreshTokenSecret:   cfg.Auth.JWTRefreshSecret,
		OfflineTokenSecret:   cfg.Auth.JWTOfflineSecret,
		Issuer:               cfg.Auth.JWTIssuer,
		AccessTokenDuration:  cfg.Auth.AccessTokenDuration,
		RefreshTokenDuration: cfg.Auth.RefreshTokenDuration,
		OfflineTokenDuration: cfg.Auth.OfflineTokenDuration,
		WebSessionDuration:   cfg.Auth.WebSessionDuration,
	}
	services.auth.jwt = authServices.NewJWTService(jwtConfig)

	// Initialize device service with Viper configuration
	deviceConfig := authServices.DeviceConfig{
		MaxDevicesPerUser: cfg.Auth.MaxDevicesPerUser,
		DeviceSecret:      cfg.Auth.DeviceSecret,
		AutoTrustDuration: 7 * 24 * time.Hour, // TODO: Make this configurable
		RequireManualAuth: cfg.Auth.RequireManualAuth,
	}
	services.auth.device = authServices.NewDeviceService(deviceConfig)

	// Initialize cookie service with Viper configuration
	cookieConfig := authServices.CookieConfig{
		Domain:            cfg.Auth.CookieDomain,
		SecureCookies:     cfg.Auth.SecureCookies,
		SameSiteStrict:    cfg.Auth.SameSiteStrict,
		CSRFSecret:        []byte(cfg.Auth.CSRFSecret),
		SessionDuration:   cfg.Auth.WebSessionDuration,
		CSRFTokenDuration: 24 * time.Hour, // TODO: Make this configurable
	}
	services.auth.cookie = authServices.NewCookieService(services.auth.jwt, cookieConfig)

	services.auth.platform = authServices.NewPlatformDetectionService()
	services.auth.user = authServices.NewUserService()
	// Initialize password service with secure Argon2 defaults
	// Using Argon2id which is more secure than bcrypt
	services.auth.password = authServices.NewPasswordService()

	// Initialize rate limiting service with configuration
	rateLimitConfig := authServices.RateLimitConfig{
		MaxLoginAttempts:      5,
		MaxRefreshAttempts:    10,
		LoginWindowDuration:   15 * time.Minute,
		RefreshWindowDuration: 5 * time.Minute,
		LockoutDuration:       30 * time.Minute,
	}
	services.auth.rateLimit = authServices.NewRateLimitServiceWithConfig(rateLimitConfig)

	// Initialize security logging service with configuration
	securityLoggingConfig := authServices.SecurityLoggingConfig{
		EnableDetailed: true,
		RetentionDays:  90,
		AsyncLogging:   true,
		AlertThresholds: map[authServices.SecurityEventType]int{
			authServices.EventLoginFailure:           5,
			authServices.EventBruteForceDetected:     1,
			authServices.EventSuspiciousActivity:     3,
			authServices.EventInputValidationFailure: 10,
			authServices.EventRateLimitExceeded:      1,
		},
	}
	services.auth.securityLogging = authServices.NewSecurityLoggingService(securityLoggingConfig)

	// Initialize web auth service for cookie-based authentication
	services.auth.webAuth = authServices.NewWebAuthService(database.GetDB(), services.auth.cookie, services.auth.password, services.auth.user, nil)

	return services
}

// GraphQL handlers are now provided by gqlgen

// corsMiddleware adds CORS headers (same as original)
func corsMiddleware(allowedOrigins []string) gin.HandlerFunc {
	return func(c *gin.Context) {
		origin := c.Request.Header.Get("Origin")

		allowed := false
		for _, allowedOrigin := range allowedOrigins {
			if origin == allowedOrigin {
				allowed = true
				break
			}
		}

		if allowed {
			c.Header("Access-Control-Allow-Origin", origin)
		}

		c.Header("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS")
		c.Header("Access-Control-Allow-Headers", "Origin, Content-Type, Content-Length, Accept-Encoding, X-CSRF-Token, Authorization, accept, origin, Cache-Control, X-Requested-With")
		c.Header("Access-Control-Allow-Credentials", "true")

		if c.Request.Method == "OPTIONS" {
			c.AbortWithStatus(204)
			return
		}

		c.Next()
	}
}

// securityHeadersMiddleware adds comprehensive security headers
func securityHeadersMiddleware() gin.HandlerFunc {
	return func(c *gin.Context) {
		// Prevent MIME type sniffing
		c.Header("X-Content-Type-Options", "nosniff")

		// Prevent clickjacking
		c.Header("X-Frame-Options", "DENY")

		// XSS protection
		c.Header("X-XSS-Protection", "1; mode=block")

		// HSTS (HTTP Strict Transport Security)
		c.Header("Strict-Transport-Security", "max-age=31536000; includeSubDomains; preload")

		// Content Security Policy for GraphQL API
		csp := "default-src 'self'; " +
			"script-src 'self' 'unsafe-inline' 'unsafe-eval' cdn.jsdelivr.net; " +
			"style-src 'self' 'unsafe-inline' cdn.jsdelivr.net; " +
			"img-src 'self' data: cdn.jsdelivr.net; " +
			"font-src 'self' cdn.jsdelivr.net; " +
			"connect-src 'self'; " +
			"frame-ancestors 'none'; " +
			"base-uri 'self'; " +
			"object-src 'none'"
		c.Header("Content-Security-Policy", csp)

		// Referrer Policy
		c.Header("Referrer-Policy", "strict-origin-when-cross-origin")

		// Permissions Policy (formerly Feature Policy)
		c.Header("Permissions-Policy", "camera=(), microphone=(), geolocation=(), payment=()")

		// Remove server information
		c.Header("Server", "")

		c.Next()
	}
}