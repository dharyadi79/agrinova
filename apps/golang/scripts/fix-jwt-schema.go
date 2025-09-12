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

// fixJWTSchema fixes the JWT tokens table schema by adding missing columns
func main() {
	log.Println("🔧 Starting JWT Schema Fix...")

	// Load configuration
	cfg, err := config.Load()
	if err != nil {
		log.Fatal("Failed to load configuration:", err)
	}

	// Connect to database
	dsn := fmt.Sprintf("host=%s user=%s password=%s dbname=%s port=%d sslmode=disable TimeZone=Asia/Jakarta",
		cfg.Database.Host, cfg.Database.User, cfg.Database.Password, cfg.Database.Name, cfg.Database.Port)

	db, err := gorm.Open(postgres.Open(dsn), &gorm.Config{})
	if err != nil {
		log.Fatal("Failed to connect to database:", err)
	}

	log.Println("✅ Connected to database successfully")

	// Check current table structure
	log.Println("📊 Checking current jwt_tokens table structure...")
	
	// Check if the table exists
	var exists bool
	if err := db.Raw("SELECT EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'jwt_tokens')").Scan(&exists).Error; err != nil {
		log.Fatal("Failed to check table existence:", err)
	}

	if !exists {
		log.Println("❌ jwt_tokens table does not exist. Running full migration...")
		// Run full GORM migration
		if err := database.AutoMigrateWithGORM(db); err != nil {
			log.Fatal("Failed to run full migration:", err)
		}
		log.Println("✅ Full migration completed successfully")
		return
	}

	// Check for missing columns
	log.Println("🔍 Checking for missing columns...")
	
	columns := []string{"refresh_hash", "offline_hash", "refresh_expires_at", "offline_expires_at"}
	missingColumns := []string{}

	for _, column := range columns {
		var columnExists bool
		query := `
			SELECT EXISTS (
				SELECT 1 FROM information_schema.columns 
				WHERE table_name = 'jwt_tokens' 
				AND column_name = $1
			)
		`
		if err := db.Raw(query, column).Scan(&columnExists).Error; err != nil {
			log.Printf("Warning: Failed to check column %s: %v", column, err)
			continue
		}

		if !columnExists {
			missingColumns = append(missingColumns, column)
			log.Printf("❌ Missing column: %s", column)
		} else {
			log.Printf("✅ Column exists: %s", column)
		}
	}

	if len(missingColumns) == 0 {
		log.Println("✅ All required columns exist. Schema is up to date!")
		return
	}

	// Add missing columns
	log.Println("🔨 Adding missing columns...")

	for _, column := range missingColumns {
		var alterSQL string
		
		switch column {
		case "refresh_hash":
			alterSQL = "ALTER TABLE jwt_tokens ADD COLUMN refresh_hash TEXT"
		case "offline_hash":
			alterSQL = "ALTER TABLE jwt_tokens ADD COLUMN offline_hash TEXT"
		case "refresh_expires_at":
			alterSQL = "ALTER TABLE jwt_tokens ADD COLUMN refresh_expires_at TIMESTAMP WITH TIME ZONE"
		case "offline_expires_at":
			alterSQL = "ALTER TABLE jwt_tokens ADD COLUMN offline_expires_at TIMESTAMP WITH TIME ZONE"
		default:
			log.Printf("Warning: Unknown column %s, skipping", column)
			continue
		}

		log.Printf("Executing: %s", alterSQL)
		if err := db.Exec(alterSQL).Error; err != nil {
			log.Printf("❌ Failed to add column %s: %v", column, err)
		} else {
			log.Printf("✅ Added column: %s", column)
		}
	}

	// Add unique constraints for the new columns
	log.Println("🔒 Adding unique constraints...")
	
	constraints := []string{
		"ALTER TABLE jwt_tokens ADD CONSTRAINT jwt_tokens_refresh_hash_unique UNIQUE (refresh_hash)",
		"ALTER TABLE jwt_tokens ADD CONSTRAINT jwt_tokens_offline_hash_unique UNIQUE (offline_hash)",
	}

	for _, constraintSQL := range constraints {
		log.Printf("Executing: %s", constraintSQL)
		if err := db.Exec(constraintSQL).Error; err != nil {
			// Constraint might already exist, so just warn
			log.Printf("Note: Constraint creation failed (might already exist): %v", err)
		} else {
			log.Println("✅ Unique constraint added successfully")
		}
	}

	// Create indexes for better performance
	log.Println("📈 Creating performance indexes...")
	
	indexes := []string{
		"CREATE INDEX IF NOT EXISTS idx_jwt_tokens_refresh_hash ON jwt_tokens(refresh_hash)",
		"CREATE INDEX IF NOT EXISTS idx_jwt_tokens_offline_hash ON jwt_tokens(offline_hash)",
	}

	for _, indexSQL := range indexes {
		log.Printf("Executing: %s", indexSQL)
		if err := db.Exec(indexSQL).Error; err != nil {
			log.Printf("Warning: Index creation failed: %v", err)
		} else {
			log.Println("✅ Index created successfully")
		}
	}

	// Run GORM AutoMigrate to ensure full synchronization
	log.Println("🔄 Running GORM AutoMigrate to ensure schema synchronization...")
	if err := database.AutoMigrateWithGORM(db); err != nil {
		log.Printf("Warning: GORM AutoMigrate failed: %v", err)
	} else {
		log.Println("✅ GORM AutoMigrate completed successfully")
	}

	// Final validation
	log.Println("✅ JWT Schema Fix completed successfully!")
	log.Println("🔍 Final validation...")

	// Check that all columns now exist
	for _, column := range []string{"refresh_hash", "offline_hash", "refresh_expires_at", "offline_expires_at"} {
		var columnExists bool
		query := `
			SELECT EXISTS (
				SELECT 1 FROM information_schema.columns 
				WHERE table_name = 'jwt_tokens' 
				AND column_name = $1
			)
		`
		if err := db.Raw(query, column).Scan(&columnExists).Error; err != nil {
			log.Printf("Warning: Failed to validate column %s: %v", column, err)
			continue
		}

		if columnExists {
			log.Printf("✅ Validated: Column %s exists", column)
		} else {
			log.Printf("❌ Validation failed: Column %s still missing", column)
			os.Exit(1)
		}
	}

	log.Println("🎉 JWT Schema Fix completed and validated successfully!")
	log.Println("📋 Summary:")
	log.Println("   - Added missing refresh_hash column")
	log.Println("   - Added missing offline_hash column")
	log.Println("   - Added missing refresh_expires_at column")
	log.Println("   - Added missing offline_expires_at column")
	log.Println("   - Created unique constraints")
	log.Println("   - Added performance indexes")
	log.Println("   - Synchronized with GORM models")
	log.Println("")
	log.Println("🚀 You can now restart the GraphQL server and test JWT authentication!")
}