package database

import (
	"fmt"
	"log"

	"gorm.io/gorm"
	
	"agrinovagraphql/server/internal/graphql/generated"
	authmodels "agrinovagraphql/server/internal/auth/models"
	gatecheckmodels "agrinovagraphql/server/internal/gatecheck/models"
)

// AutoMigrate runs all database migrations with proper GORM models
func AutoMigrate(db *gorm.DB) error {
	log.Println("Running database migrations...")

	// Import generated models for migration
	// Use GORM AutoMigrate for proper schema generation
	if err := db.AutoMigrate(
		// Core business models (hierarchical order)
		&generated.CompanyWithGORM{},
		&generated.UserWithGORM{},
		&generated.EstateWithGORM{},
		&generated.DivisionWithGORM{},
		&generated.BlockWithGORM{},
		&generated.HarvestRecordWithGORM{},
		
		// Multi-assignment models
		&generated.UserEstateAssignmentWithGORM{},
		&generated.UserDivisionAssignmentWithGORM{},
		&generated.UserCompanyAssignmentWithGORM{},
		
		// Authentication models
		&authmodels.UserSession{},
		&authmodels.DeviceBinding{},
		&authmodels.JWTToken{},
		&authmodels.SecurityEvent{},
		&authmodels.LoginAttempt{},
		
		// Gate check models
		&gatecheckmodels.GateCheckRecord{},
		&gatecheckmodels.QRToken{},
		&gatecheckmodels.GuestLog{},
		&gatecheckmodels.GateCheckPhoto{},
	); err != nil {
		return fmt.Errorf("failed to auto-migrate tables: %w", err)
	}

	// Create legacy table structure for backward compatibility
	if err := db.Exec(`
		CREATE TABLE IF NOT EXISTS companies (
			id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
			nama VARCHAR(255) NOT NULL,
			alamat TEXT,
			telepon VARCHAR(20),
			status VARCHAR(20) DEFAULT 'ACTIVE',
			created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
			updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
			deleted_at TIMESTAMP WITH TIME ZONE
		)
	`).Error; err != nil {
		return fmt.Errorf("failed to create companies table: %w", err)
	}
	
	if err := db.Exec(`
		CREATE TABLE IF NOT EXISTS users (
			id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
			username TEXT,
			nama TEXT,
			email TEXT,
			no_telpon TEXT,
			password TEXT NOT NULL,
			role TEXT,
			company_id UUID NOT NULL,
			is_active BOOLEAN DEFAULT true,
			created_at TIMESTAMP WITH TIME ZONE,
			updated_at TIMESTAMP WITH TIME ZONE,
			deleted_at TIMESTAMP WITH TIME ZONE
		)
	`).Error; err != nil {
		return fmt.Errorf("failed to create users table: %w", err)
	}
	
	if err := db.Exec(`
		CREATE TABLE IF NOT EXISTS estates (
			id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
			nama TEXT,
			lokasi TEXT,
			luas_ha DECIMAL,
			company_id UUID NOT NULL,
			created_at TIMESTAMP WITH TIME ZONE,
			updated_at TIMESTAMP WITH TIME ZONE,
			deleted_at TIMESTAMP WITH TIME ZONE
		)
	`).Error; err != nil {
		return fmt.Errorf("failed to create estates table: %w", err)
	}
	
	if err := db.Exec(`
		CREATE TABLE IF NOT EXISTS divisions (
			id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
			nama TEXT,
			kode TEXT,
			estate_id UUID NOT NULL,
			created_at TIMESTAMP WITH TIME ZONE,
			updated_at TIMESTAMP WITH TIME ZONE,
			deleted_at TIMESTAMP WITH TIME ZONE
		)
	`).Error; err != nil {
		return fmt.Errorf("failed to create divisions table: %w", err)
	}
	
	if err := db.Exec(`
		CREATE TABLE IF NOT EXISTS blocks (
			id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
			nama TEXT,
			kode TEXT,
			division_id UUID NOT NULL,
			luas_ha DECIMAL,
			created_at TIMESTAMP WITH TIME ZONE,
			updated_at TIMESTAMP WITH TIME ZONE,
			deleted_at TIMESTAMP WITH TIME ZONE
		)
	`).Error; err != nil {
		return fmt.Errorf("failed to create blocks table: %w", err)
	}
	
	if err := db.Exec(`
		CREATE TABLE IF NOT EXISTS harvest_records (
			id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
			tanggal TIMESTAMP WITH TIME ZONE,
			mandor_id UUID NOT NULL,
			block_id UUID NOT NULL,
			karyawan TEXT,
			berat_tbs DECIMAL,
			jumlah_janjang INTEGER,
			status TEXT,
			approved_by UUID,
			approved_at TIMESTAMP WITH TIME ZONE,
			rejected_reason TEXT,
			created_at TIMESTAMP WITH TIME ZONE,
			updated_at TIMESTAMP WITH TIME ZONE
		)
	`).Error; err != nil {
		return fmt.Errorf("failed to create harvest_records table: %w", err)
	}
	
	if err := db.Exec(`
		CREATE TABLE IF NOT EXISTS gate_check_records (
			id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
			tanggal TIMESTAMP WITH TIME ZONE,
			satpam_id UUID NOT NULL,
			nopol_kendaraan TEXT,
			nama_sopir TEXT,
			nama_pks TEXT,
			berat_masuk DECIMAL,
			berat_keluar DECIMAL,
			berat_bersih DECIMAL,
			intent TEXT,
			status TEXT,
			approved_by UUID,
			approved_at TIMESTAMP WITH TIME ZONE,
			rejected_reason TEXT,
			created_at TIMESTAMP WITH TIME ZONE,
			updated_at TIMESTAMP WITH TIME ZONE
		)
	`).Error; err != nil {
		return fmt.Errorf("failed to create gate_check_records table: %w", err)
	}
	
	// Assignment models
	if err := db.Exec(`
		CREATE TABLE IF NOT EXISTS user_estate_assignments (
			id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
			user_id UUID NOT NULL,
			estate_id UUID NOT NULL,
			is_active BOOLEAN DEFAULT true,
			assigned_by UUID NOT NULL,
			assigned_at TIMESTAMP WITH TIME ZONE,
			created_at TIMESTAMP WITH TIME ZONE,
			updated_at TIMESTAMP WITH TIME ZONE
		)
	`).Error; err != nil {
		return fmt.Errorf("failed to create user_estate_assignments table: %w", err)
	}
	
	if err := db.Exec(`
		CREATE TABLE IF NOT EXISTS user_division_assignments (
			id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
			user_id UUID NOT NULL,
			division_id UUID NOT NULL,
			is_active BOOLEAN DEFAULT true,
			assigned_by UUID NOT NULL,
			assigned_at TIMESTAMP WITH TIME ZONE,
			created_at TIMESTAMP WITH TIME ZONE,
			updated_at TIMESTAMP WITH TIME ZONE
		)
	`).Error; err != nil {
		return fmt.Errorf("failed to create user_division_assignments table: %w", err)
	}
	
	if err := db.Exec(`
		CREATE TABLE IF NOT EXISTS user_company_assignments (
			id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
			user_id UUID NOT NULL,
			company_id UUID NOT NULL,
			is_active BOOLEAN DEFAULT true,
			assigned_by UUID NOT NULL,
			assigned_at TIMESTAMP WITH TIME ZONE,
			created_at TIMESTAMP WITH TIME ZONE,
			updated_at TIMESTAMP WITH TIME ZONE
		)
	`).Error; err != nil {
		return fmt.Errorf("failed to create user_company_assignments table: %w", err)
	}
	
	// Authentication and security models
	if err := db.Exec(`
		CREATE TABLE IF NOT EXISTS user_sessions (
			id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
			user_id UUID NOT NULL,
			device_id TEXT,
			session_token TEXT UNIQUE NOT NULL,
			refresh_token TEXT,
			platform VARCHAR(20) NOT NULL,
			device_info JSON,
			ip_address TEXT,
			user_agent TEXT,
			last_activity TIMESTAMP WITH TIME ZONE NOT NULL,
			expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
			is_active BOOLEAN DEFAULT true,
			login_method VARCHAR(20) NOT NULL,
			security_flags JSON,
			created_at TIMESTAMP WITH TIME ZONE,
			updated_at TIMESTAMP WITH TIME ZONE,
			deleted_at TIMESTAMP WITH TIME ZONE
		)
	`).Error; err != nil {
		return fmt.Errorf("failed to create user_sessions table: %w", err)
	}
	
	if err := db.Exec(`
		CREATE TABLE IF NOT EXISTS device_bindings (
			id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
			user_id UUID NOT NULL,
			device_id TEXT NOT NULL,
			device_fingerprint TEXT NOT NULL,
			platform TEXT NOT NULL,
			trust_level TEXT DEFAULT 'UNTRUSTED',
			is_trusted BOOLEAN DEFAULT false,
			is_authorized BOOLEAN DEFAULT false,
			last_seen_at TIMESTAMP WITH TIME ZONE,
			created_at TIMESTAMP WITH TIME ZONE,
			updated_at TIMESTAMP WITH TIME ZONE
		)
	`).Error; err != nil {
		return fmt.Errorf("failed to create device_bindings table: %w", err)
	}
	
	if err := db.Exec(`
		CREATE TABLE IF NOT EXISTS jwt_tokens (
			id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
			user_id UUID NOT NULL,
			device_id TEXT NOT NULL,
			token_type VARCHAR(20) NOT NULL,
			token_hash TEXT UNIQUE NOT NULL,
			refresh_hash TEXT UNIQUE,
			offline_hash TEXT UNIQUE,
			expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
			refresh_expires_at TIMESTAMP WITH TIME ZONE,
			offline_expires_at TIMESTAMP WITH TIME ZONE,
			is_revoked BOOLEAN DEFAULT false,
			revoked_at TIMESTAMP WITH TIME ZONE,
			last_used_at TIMESTAMP WITH TIME ZONE,
			created_at TIMESTAMP WITH TIME ZONE,
			updated_at TIMESTAMP WITH TIME ZONE,
			deleted_at TIMESTAMP WITH TIME ZONE
		)
	`).Error; err != nil {
		return fmt.Errorf("failed to create jwt_tokens table: %w", err)
	}

	// Add migration for existing user_sessions table to ensure all columns exist
	if err := db.Exec(`
		DO $$
		BEGIN
			-- Add session_token column if not exists
			IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='user_sessions' AND column_name='session_token') THEN
				ALTER TABLE user_sessions ADD COLUMN session_token TEXT UNIQUE;
			END IF;
			
			-- Add refresh_token column if not exists
			IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='user_sessions' AND column_name='refresh_token') THEN
				ALTER TABLE user_sessions ADD COLUMN refresh_token TEXT;
			END IF;
			
			-- Add platform column if not exists
			IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='user_sessions' AND column_name='platform') THEN
				ALTER TABLE user_sessions ADD COLUMN platform VARCHAR(20);
			END IF;
			
			-- Add device_info column if not exists
			IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='user_sessions' AND column_name='device_info') THEN
				ALTER TABLE user_sessions ADD COLUMN device_info JSON;
			END IF;
			
			-- Add last_activity column if not exists
			IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='user_sessions' AND column_name='last_activity') THEN
				ALTER TABLE user_sessions ADD COLUMN last_activity TIMESTAMP WITH TIME ZONE;
			END IF;
			
			-- Add login_method column if not exists
			IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='user_sessions' AND column_name='login_method') THEN
				ALTER TABLE user_sessions ADD COLUMN login_method VARCHAR(20);
			END IF;
			
			-- Add security_flags column if not exists
			IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='user_sessions' AND column_name='security_flags') THEN
				ALTER TABLE user_sessions ADD COLUMN security_flags JSON;
			END IF;
			
			-- Add deleted_at column if not exists
			IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='user_sessions' AND column_name='deleted_at') THEN
				ALTER TABLE user_sessions ADD COLUMN deleted_at TIMESTAMP WITH TIME ZONE;
			END IF;
		END $$;
	`).Error; err != nil {
		log.Printf("Note: User sessions table migration may have issues: %v", err)
	}

	// Add migration for existing jwt_tokens table to ensure all columns exist
	if err := db.Exec(`
		DO $$
		BEGIN
			-- Add refresh_hash column if not exists
			IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='jwt_tokens' AND column_name='refresh_hash') THEN
				ALTER TABLE jwt_tokens ADD COLUMN refresh_hash TEXT UNIQUE;
			END IF;
			
			-- Add offline_hash column if not exists
			IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='jwt_tokens' AND column_name='offline_hash') THEN
				ALTER TABLE jwt_tokens ADD COLUMN offline_hash TEXT UNIQUE;
			END IF;
			
			-- Add refresh_expires_at column if not exists
			IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='jwt_tokens' AND column_name='refresh_expires_at') THEN
				ALTER TABLE jwt_tokens ADD COLUMN refresh_expires_at TIMESTAMP WITH TIME ZONE;
			END IF;
			
			-- Add offline_expires_at column if not exists
			IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='jwt_tokens' AND column_name='offline_expires_at') THEN
				ALTER TABLE jwt_tokens ADD COLUMN offline_expires_at TIMESTAMP WITH TIME ZONE;
			END IF;
			
			-- Add revoked_at column if not exists
			IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='jwt_tokens' AND column_name='revoked_at') THEN
				ALTER TABLE jwt_tokens ADD COLUMN revoked_at TIMESTAMP WITH TIME ZONE;
			END IF;
			
			-- Add last_used_at column if not exists
			IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='jwt_tokens' AND column_name='last_used_at') THEN
				ALTER TABLE jwt_tokens ADD COLUMN last_used_at TIMESTAMP WITH TIME ZONE;
			END IF;
			
			-- Add deleted_at column if not exists
			IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='jwt_tokens' AND column_name='deleted_at') THEN
				ALTER TABLE jwt_tokens ADD COLUMN deleted_at TIMESTAMP WITH TIME ZONE;
			END IF;
		END $$;
	`).Error; err != nil {
		log.Printf("Note: JWT tokens table migration may have issues: %v", err)
	}
	
	// Add migration for existing security_events table to ensure all columns exist
	if err := db.Exec(`
		DO $$
		BEGIN
			-- Add details column if not exists
			IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='security_events' AND column_name='details') THEN
				ALTER TABLE security_events ADD COLUMN details JSON;
			END IF;
			
			-- Add deleted_at column if not exists
			IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='security_events' AND column_name='deleted_at') THEN
				ALTER TABLE security_events ADD COLUMN deleted_at TIMESTAMP WITH TIME ZONE;
			END IF;
		END $$;
	`).Error; err != nil {
		log.Printf("Note: Security events table migration may have issues: %v", err)
	}
	
	if err := db.Exec(`
		CREATE TABLE IF NOT EXISTS security_events (
			id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
			user_id UUID NOT NULL,
			event_type VARCHAR(50) NOT NULL,
			details JSON,
			ip_address TEXT,
			user_agent TEXT,
			device_id VARCHAR(255),
			severity VARCHAR(10) NOT NULL,
			is_resolved BOOLEAN DEFAULT false,
			resolved_by UUID,
			resolved_at TIMESTAMP WITH TIME ZONE,
			created_at TIMESTAMP WITH TIME ZONE,
			updated_at TIMESTAMP WITH TIME ZONE,
			deleted_at TIMESTAMP WITH TIME ZONE
		)
	`).Error; err != nil {
		return fmt.Errorf("failed to create security_events table: %w", err)
	}
	
	if err := db.Exec(`
		CREATE TABLE IF NOT EXISTS login_attempts (
			id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
			username TEXT NOT NULL,
			ip_address TEXT,
			user_agent TEXT,
			is_successful BOOLEAN DEFAULT false,
			failure_reason TEXT,
			attempted_at TIMESTAMP WITH TIME ZONE
		)
	`).Error; err != nil {
		return fmt.Errorf("failed to create login_attempts table: %w", err)
	}
	
	// Add foreign key constraints after all tables are created
	// Company foreign keys
	if err := db.Exec("ALTER TABLE users ADD CONSTRAINT fk_companies_users FOREIGN KEY (company_id) REFERENCES companies(id)").Error; err != nil {
		log.Printf("Note: Foreign key constraint for users may already exist: %v", err)
	}
	
	if err := db.Exec("ALTER TABLE estates ADD CONSTRAINT fk_companies_estates FOREIGN KEY (company_id) REFERENCES companies(id)").Error; err != nil {
		log.Printf("Note: Foreign key constraint for estates may already exist: %v", err)
	}
	
	// Estate foreign keys
	if err := db.Exec("ALTER TABLE divisions ADD CONSTRAINT fk_estates_divisions FOREIGN KEY (estate_id) REFERENCES estates(id)").Error; err != nil {
		log.Printf("Note: Foreign key constraint for divisions may already exist: %v", err)
	}
	
	if err := db.Exec("ALTER TABLE user_estate_assignments ADD CONSTRAINT fk_user_estate_assignments_user FOREIGN KEY (user_id) REFERENCES users(id)").Error; err != nil {
		log.Printf("Note: Foreign key constraint for user_estate_assignments user may already exist: %v", err)
	}
	
	if err := db.Exec("ALTER TABLE user_estate_assignments ADD CONSTRAINT fk_user_estate_assignments_estate FOREIGN KEY (estate_id) REFERENCES estates(id)").Error; err != nil {
		log.Printf("Note: Foreign key constraint for user_estate_assignments estate may already exist: %v", err)
	}
	
	// Division foreign keys
	if err := db.Exec("ALTER TABLE blocks ADD CONSTRAINT fk_divisions_blocks FOREIGN KEY (division_id) REFERENCES divisions(id)").Error; err != nil {
		log.Printf("Note: Foreign key constraint for blocks may already exist: %v", err)
	}
	
	if err := db.Exec("ALTER TABLE user_division_assignments ADD CONSTRAINT fk_user_division_assignments_user FOREIGN KEY (user_id) REFERENCES users(id)").Error; err != nil {
		log.Printf("Note: Foreign key constraint for user_division_assignments user may already exist: %v", err)
	}
	
	if err := db.Exec("ALTER TABLE user_division_assignments ADD CONSTRAINT fk_user_division_assignments_division FOREIGN KEY (division_id) REFERENCES divisions(id)").Error; err != nil {
		log.Printf("Note: Foreign key constraint for user_division_assignments division may already exist: %v", err)
	}
	
	// Block foreign keys
	if err := db.Exec("ALTER TABLE harvest_records ADD CONSTRAINT fk_harvest_records_block FOREIGN KEY (block_id) REFERENCES blocks(id)").Error; err != nil {
		log.Printf("Note: Foreign key constraint for harvest_records block may already exist: %v", err)
	}
	
	// User foreign keys
	if err := db.Exec("ALTER TABLE harvest_records ADD CONSTRAINT fk_harvest_records_mandor FOREIGN KEY (mandor_id) REFERENCES users(id)").Error; err != nil {
		log.Printf("Note: Foreign key constraint for harvest_records mandor may already exist: %v", err)
	}
	
	if err := db.Exec("ALTER TABLE gate_check_records ADD CONSTRAINT fk_gate_check_records_satpam FOREIGN KEY (satpam_id) REFERENCES users(id)").Error; err != nil {
		log.Printf("Note: Foreign key constraint for gate_check_records satpam may already exist: %v", err)
	}
	
	if err := db.Exec("ALTER TABLE user_company_assignments ADD CONSTRAINT fk_user_company_assignments_user FOREIGN KEY (user_id) REFERENCES users(id)").Error; err != nil {
		log.Printf("Note: Foreign key constraint for user_company_assignments user may already exist: %v", err)
	}
	
	if err := db.Exec("ALTER TABLE user_company_assignments ADD CONSTRAINT fk_user_company_assignments_company FOREIGN KEY (company_id) REFERENCES companies(id)").Error; err != nil {
		log.Printf("Note: Foreign key constraint for user_company_assignments company may already exist: %v", err)
	}
	
	if err := db.Exec("ALTER TABLE user_sessions ADD CONSTRAINT fk_user_sessions_user FOREIGN KEY (user_id) REFERENCES users(id)").Error; err != nil {
		log.Printf("Note: Foreign key constraint for user_sessions may already exist: %v", err)
	}
	
	if err := db.Exec("ALTER TABLE device_bindings ADD CONSTRAINT fk_device_bindings_user FOREIGN KEY (user_id) REFERENCES users(id)").Error; err != nil {
		log.Printf("Note: Foreign key constraint for device_bindings may already exist: %v", err)
	}
	
	if err := db.Exec("ALTER TABLE jwt_tokens ADD CONSTRAINT fk_jwt_tokens_user FOREIGN KEY (user_id) REFERENCES users(id)").Error; err != nil {
		log.Printf("Note: Foreign key constraint for jwt_tokens may already exist: %v", err)
	}
	
	if err := db.Exec("ALTER TABLE security_events ADD CONSTRAINT fk_security_events_user FOREIGN KEY (user_id) REFERENCES users(id)").Error; err != nil {
		log.Printf("Note: Foreign key constraint for security_events may already exist: %v", err)
	}
	
	// Create indexes
	log.Println("Creating database indexes...")
	
	// Company indexes
	db.Exec("CREATE INDEX IF NOT EXISTS idx_companies_deleted_at ON companies(deleted_at)")
	
	// User indexes
	db.Exec("CREATE INDEX IF NOT EXISTS idx_users_username ON users(username)")
	db.Exec("CREATE INDEX IF NOT EXISTS idx_users_email ON users(email)")
	db.Exec("CREATE INDEX IF NOT EXISTS idx_users_company_role ON users(company_id, role)")
	db.Exec("CREATE INDEX IF NOT EXISTS idx_users_active ON users(is_active)")
	db.Exec("CREATE INDEX IF NOT EXISTS idx_users_deleted_at ON users(deleted_at)")
	
	// Estate indexes
	db.Exec("CREATE INDEX IF NOT EXISTS idx_estates_company_id ON estates(company_id)")
	db.Exec("CREATE INDEX IF NOT EXISTS idx_estates_deleted_at ON estates(deleted_at)")
	
	// Division indexes
	db.Exec("CREATE INDEX IF NOT EXISTS idx_divisions_estate_id ON divisions(estate_id)")
	db.Exec("CREATE INDEX IF NOT EXISTS idx_divisions_deleted_at ON divisions(deleted_at)")
	
	// Block indexes
	db.Exec("CREATE INDEX IF NOT EXISTS idx_blocks_division_id ON blocks(division_id)")
	db.Exec("CREATE INDEX IF NOT EXISTS idx_blocks_deleted_at ON blocks(deleted_at)")
	
	// Harvest record indexes
	db.Exec("CREATE INDEX IF NOT EXISTS idx_harvest_records_mandor_id ON harvest_records(mandor_id)")
	db.Exec("CREATE INDEX IF NOT EXISTS idx_harvest_records_block_id ON harvest_records(block_id)")
	db.Exec("CREATE INDEX IF NOT EXISTS idx_harvest_records_status ON harvest_records(status)")
	db.Exec("CREATE INDEX IF NOT EXISTS idx_harvest_records_tanggal ON harvest_records(tanggal)")
	
	// Gate check record indexes
	db.Exec("CREATE INDEX IF NOT EXISTS idx_gate_check_records_satpam_id ON gate_check_records(satpam_id)")
	db.Exec("CREATE INDEX IF NOT EXISTS idx_gate_check_records_status ON gate_check_records(status)")
	db.Exec("CREATE INDEX IF NOT EXISTS idx_gate_check_records_intent ON gate_check_records(intent)")
	
	// Assignment indexes
	db.Exec("CREATE INDEX IF NOT EXISTS idx_user_estate_assignments_user_id ON user_estate_assignments(user_id)")
	db.Exec("CREATE INDEX IF NOT EXISTS idx_user_estate_assignments_estate_id ON user_estate_assignments(estate_id)")
	db.Exec("CREATE INDEX IF NOT EXISTS idx_user_division_assignments_user_id ON user_division_assignments(user_id)")
	db.Exec("CREATE INDEX IF NOT EXISTS idx_user_division_assignments_division_id ON user_division_assignments(division_id)")
	db.Exec("CREATE INDEX IF NOT EXISTS idx_user_company_assignments_user_id ON user_company_assignments(user_id)")
	db.Exec("CREATE INDEX IF NOT EXISTS idx_user_company_assignments_company_id ON user_company_assignments(company_id)")
	
	// Session indexes
	db.Exec("CREATE INDEX IF NOT EXISTS idx_user_sessions_user_device ON user_sessions(user_id, device_id)")
	db.Exec("CREATE INDEX IF NOT EXISTS idx_user_sessions_active ON user_sessions(is_active)")
	db.Exec("CREATE INDEX IF NOT EXISTS idx_user_sessions_expires_at ON user_sessions(expires_at)")
	
	// Device binding indexes
	db.Exec("CREATE INDEX IF NOT EXISTS idx_device_bindings_user_id ON device_bindings(user_id)")
	db.Exec("CREATE INDEX IF NOT EXISTS idx_device_bindings_device_id ON device_bindings(device_id)")
	db.Exec("CREATE INDEX IF NOT EXISTS idx_device_bindings_authorized ON device_bindings(is_authorized)")
	db.Exec("CREATE INDEX IF NOT EXISTS idx_device_bindings_trusted ON device_bindings(is_trusted)")
	
	// JWT Token indexes
	db.Exec("CREATE INDEX IF NOT EXISTS idx_jwt_tokens_user_device ON jwt_tokens(user_id, device_id)")
	db.Exec("CREATE INDEX IF NOT EXISTS idx_jwt_tokens_hash ON jwt_tokens(token_hash)")
	db.Exec("CREATE INDEX IF NOT EXISTS idx_jwt_tokens_revoked ON jwt_tokens(is_revoked)")
	db.Exec("CREATE INDEX IF NOT EXISTS idx_jwt_tokens_expires_at ON jwt_tokens(expires_at)")
	db.Exec("CREATE INDEX IF NOT EXISTS idx_jwt_tokens_refresh_hash ON jwt_tokens(refresh_hash)")
	db.Exec("CREATE INDEX IF NOT EXISTS idx_jwt_tokens_offline_hash ON jwt_tokens(offline_hash)")
	db.Exec("CREATE INDEX IF NOT EXISTS idx_jwt_tokens_refresh_expires_at ON jwt_tokens(refresh_expires_at)")
	db.Exec("CREATE INDEX IF NOT EXISTS idx_jwt_tokens_offline_expires_at ON jwt_tokens(offline_expires_at)")
	db.Exec("CREATE INDEX IF NOT EXISTS idx_jwt_tokens_deleted_at ON jwt_tokens(deleted_at)")
	
	// Security event indexes
	db.Exec("CREATE INDEX IF NOT EXISTS idx_security_events_user_id ON security_events(user_id)")
	db.Exec("CREATE INDEX IF NOT EXISTS idx_security_events_type ON security_events(event_type)")
	db.Exec("CREATE INDEX IF NOT EXISTS idx_security_events_severity ON security_events(severity)")
	db.Exec("CREATE INDEX IF NOT EXISTS idx_security_events_resolved ON security_events(is_resolved)")
	
	// Login attempt indexes
	db.Exec("CREATE INDEX IF NOT EXISTS idx_login_attempts_username ON login_attempts(username)")
	db.Exec("CREATE INDEX IF NOT EXISTS idx_login_attempts_ip ON login_attempts(ip_address)")
	db.Exec("CREATE INDEX IF NOT EXISTS idx_login_attempts_successful ON login_attempts(is_successful)")
	db.Exec("CREATE INDEX IF NOT EXISTS idx_login_attempts_attempted_at ON login_attempts(attempted_at)")

	log.Println("Database migrations completed successfully")
	return nil
}

// CreateIndexes creates additional database indexes for better performance
func CreateIndexes(db *gorm.DB) error {
	log.Println("Creating database indexes...")

	// User indexes
	db.Exec("CREATE INDEX IF NOT EXISTS idx_users_username ON users(username)")
	db.Exec("CREATE INDEX IF NOT EXISTS idx_users_email ON users(email)")
	db.Exec("CREATE INDEX IF NOT EXISTS idx_users_company_role ON users(company_id, role)")
	db.Exec("CREATE INDEX IF NOT EXISTS idx_users_active ON users(is_active)")

	// Session indexes
	db.Exec("CREATE INDEX IF NOT EXISTS idx_user_sessions_user_device ON user_sessions(user_id, device_id)")
	db.Exec("CREATE INDEX IF NOT EXISTS idx_user_sessions_active ON user_sessions(is_active)")
	db.Exec("CREATE INDEX IF NOT EXISTS idx_user_sessions_expires_at ON user_sessions(expires_at)")

	// JWT Token indexes
	db.Exec("CREATE INDEX IF NOT EXISTS idx_jwt_tokens_user_device ON jwt_tokens(user_id, device_id)")
	db.Exec("CREATE INDEX IF NOT EXISTS idx_jwt_tokens_hash ON jwt_tokens(token_hash)")
	db.Exec("CREATE INDEX IF NOT EXISTS idx_jwt_tokens_revoked ON jwt_tokens(is_revoked)")
	db.Exec("CREATE INDEX IF NOT EXISTS idx_jwt_tokens_expires_at ON jwt_tokens(expires_at)")
	db.Exec("CREATE INDEX IF NOT EXISTS idx_jwt_tokens_refresh_hash ON jwt_tokens(refresh_hash)")
	db.Exec("CREATE INDEX IF NOT EXISTS idx_jwt_tokens_offline_hash ON jwt_tokens(offline_hash)")
	db.Exec("CREATE INDEX IF NOT EXISTS idx_jwt_tokens_refresh_expires_at ON jwt_tokens(refresh_expires_at)")
	db.Exec("CREATE INDEX IF NOT EXISTS idx_jwt_tokens_offline_expires_at ON jwt_tokens(offline_expires_at)")
	db.Exec("CREATE INDEX IF NOT EXISTS idx_jwt_tokens_deleted_at ON jwt_tokens(deleted_at)")

	// Device binding indexes
	db.Exec("CREATE INDEX IF NOT EXISTS idx_device_bindings_user_id ON device_bindings(user_id)")
	db.Exec("CREATE INDEX IF NOT EXISTS idx_device_bindings_device_id ON device_bindings(device_id)")
	db.Exec("CREATE INDEX IF NOT EXISTS idx_device_bindings_authorized ON device_bindings(is_authorized)")
	db.Exec("CREATE INDEX IF NOT EXISTS idx_device_bindings_trusted ON device_bindings(is_trusted)")

	// Login attempt indexes
	db.Exec("CREATE INDEX IF NOT EXISTS idx_login_attempts_username ON login_attempts(username)")
	db.Exec("CREATE INDEX IF NOT EXISTS idx_login_attempts_ip ON login_attempts(ip_address)")
	db.Exec("CREATE INDEX IF NOT EXISTS idx_login_attempts_successful ON login_attempts(is_successful)")
	db.Exec("CREATE INDEX IF NOT EXISTS idx_login_attempts_attempted_at ON login_attempts(attempted_at)")

	// Security event indexes
	db.Exec("CREATE INDEX IF NOT EXISTS idx_security_events_user_id ON security_events(user_id)")
	db.Exec("CREATE INDEX IF NOT EXISTS idx_security_events_type ON security_events(event_type)")
	db.Exec("CREATE INDEX IF NOT EXISTS idx_security_events_severity ON security_events(severity)")
	db.Exec("CREATE INDEX IF NOT EXISTS idx_security_events_resolved ON security_events(is_resolved)")

	// Business data indexes
	db.Exec("CREATE INDEX IF NOT EXISTS idx_harvest_records_mandor_id ON harvest_records(mandor_id)")
	db.Exec("CREATE INDEX IF NOT EXISTS idx_harvest_records_block_id ON harvest_records(block_id)")
	db.Exec("CREATE INDEX IF NOT EXISTS idx_harvest_records_status ON harvest_records(status)")
	db.Exec("CREATE INDEX IF NOT EXISTS idx_harvest_records_tanggal ON harvest_records(tanggal)")

	db.Exec("CREATE INDEX IF NOT EXISTS idx_gate_check_records_satpam_id ON gate_check_records(satpam_id)")
	db.Exec("CREATE INDEX IF NOT EXISTS idx_gate_check_records_status ON gate_check_records(status)")
	db.Exec("CREATE INDEX IF NOT EXISTS idx_gate_check_records_intent ON gate_check_records(intent)")

	log.Println("Database indexes created successfully")
	return nil
}
