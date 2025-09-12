package main

import (
	"fmt"
	"log"
	"os"

	"agrinovagraphql/server/pkg/config"
	"agrinovagraphql/server/pkg/database"
	"gorm.io/driver/postgres"
	"gorm.io/gorm"
)

func main() {
	log.Println("Agrinova Demo Data Seeder")
	log.Println("========================")
	
	// Load configuration
	cfg, err := config.Load()
	if err != nil {
		log.Fatalf("Failed to load configuration: %v", err)
	}
	
	// Connect to database
	log.Printf("Connecting to database: %s", cfg.Database.Host)
	db, err := gorm.Open(postgres.Open(cfg.Database.DSN()), &gorm.Config{})
	if err != nil {
		log.Fatalf("Failed to connect to database: %v", err)
	}
	
	// Get underlying SQL DB for ping test
	sqlDB, err := db.DB()
	if err != nil {
		log.Fatalf("Failed to get underlying SQL DB: %v", err)
	}
	defer sqlDB.Close()
	
	// Test connection
	if err := sqlDB.Ping(); err != nil {
		log.Fatalf("Failed to ping database: %v", err)
	}
	log.Println("Database connection established successfully")
	
	// Run migrations first
	log.Println("Running database migrations...")
	if err := database.AutoMigrate(db); err != nil {
		log.Fatalf("Failed to run migrations: %v", err)
	}
	
	// Create indexes
	if err := database.CreateIndexes(db); err != nil {
		log.Fatalf("Failed to create indexes: %v", err)
	}
	
	// Check if we should force reseed
	forceReseed := false
	if len(os.Args) > 1 && os.Args[1] == "--force" {
		forceReseed = true
		log.Println("Force reseed mode enabled - existing data will be updated")
	}
	
	// Run seeding
	if forceReseed {
		log.Println("WARNING: Force reseed mode is enabled")
		fmt.Print("Are you sure you want to continue? This may overwrite existing data (y/N): ")
		var response string
		fmt.Scanln(&response)
		if response != "y" && response != "Y" {
			log.Println("Seeding cancelled by user")
			return
		}
	}
	
	if err := database.SeedData(db); err != nil {
		log.Fatalf("Failed to seed data: %v", err)
	}
	
	// Print summary
	log.Println("")
	log.Println("🎉 Database seeding completed successfully!")
	log.Println("")
	log.Println("Demo users created with password: demo123")
	log.Println("")
	log.Println("Available users by role:")
	log.Println("  Super Admin:")
	log.Println("    - superadmin (System administrator)")
	log.Println("")
	log.Println("  Company Admin:")
	log.Println("    - companyadmin1 (PT Agrinova Sawit Utama)")
	log.Println("    - companyadmin2 (PT Sawit Nusantara)")
	log.Println("")
	log.Println("  Area Manager:")
	log.Println("    - areamanager1 (Multi-company access)")
	log.Println("")
	log.Println("  Manager:")
	log.Println("    - manager1 (PT Agrinova - Estate 1 & 2)")
	log.Println("    - manager2 (PT Nusantara - Estate 1)")
	log.Println("")
	log.Println("  Asisten:")
	log.Println("    - asisten1 (Divisi A & B)")
	log.Println("    - asisten2 (Divisi C)")
	log.Println("")
	log.Println("  Mandor:")
	log.Println("    - mandor1 (Divisi A)")
	log.Println("    - mandor2 (Divisi B)")
	log.Println("    - mandor3 (Divisi C)")
	log.Println("")
	log.Println("  Satpam:")
	log.Println("    - satpam1 (Gate Agrinova 1)")
	log.Println("    - satpam2 (Gate Agrinova 2)")
	log.Println("    - satpam3 (Gate Nusantara)")
	log.Println("")
	log.Println("You can now test the GraphQL authentication at:")
	log.Println("  http://localhost:8080/playground")
	log.Println("")
	log.Println("Example login mutation:")
	log.Println("  mutation {")
	log.Println("    login(input: {")
	log.Println("      identifier: \"superadmin\"")
	log.Println("      password: \"demo123\"")
	log.Println("      platform: WEB")
	log.Println("    }) {")
	log.Println("      accessToken")
	log.Println("      user { username nama role }")
	log.Println("    }")
	log.Println("  }")
}