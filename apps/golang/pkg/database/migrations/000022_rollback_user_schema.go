package migrations

import (
	"log"

	"gorm.io/gorm"
)

// Migration000022RollbackUserSchema restores name/phone to the users table
// and removes the corresponding columns from user_company_assignments.
//
// Background: Migration 000017 moved name/phone from users to
// user_company_assignments, but GORM AutoMigrate kept recreating the columns
// on the users table (from the User struct), causing 000017 to re-run on
// every startup and overwrite profile data with empty strings.
//
// This migration is idempotent and safe to run multiple times.
func Migration000022RollbackUserSchema(db *gorm.DB) error {
	log.Println("Running migration: 000022_rollback_user_schema")

	// 1. Ensure users table has nama and no_telpon columns
	//    (GORM AutoMigrate should already create them from the User struct,
	//     but we add them explicitly for safety.)
	if err := db.Exec(`
		ALTER TABLE users
		ADD COLUMN IF NOT EXISTS nama VARCHAR(255),
		ADD COLUMN IF NOT EXISTS no_telpon VARCHAR(50);
	`).Error; err != nil {
		return err
	}

	// 2. Restore data from user_company_assignments back to users
	//    Only update if the users columns are empty/null and assignments have data.
	if err := db.Exec(`
		UPDATE users u
		SET
			nama = COALESCE(NULLIF(u.nama, ''), uca.name, u.nama),
			no_telpon = COALESCE(NULLIF(u.no_telpon, ''), uca.phone, u.no_telpon)
		FROM user_company_assignments uca
		WHERE uca.user_id = u.id
		  AND uca.is_active = true
		  AND (uca.name IS NOT NULL OR uca.phone IS NOT NULL);
	`).Error; err != nil {
		log.Printf("Warning: Could not restore user profile data from assignments: %v", err)
		// Non-fatal: assignments table might not have name/phone columns
	}

	// 3. Drop name/phone columns from user_company_assignments (cleanup)
	if err := db.Exec(`
		ALTER TABLE user_company_assignments
		DROP COLUMN IF EXISTS name,
		DROP COLUMN IF EXISTS phone;
	`).Error; err != nil {
		log.Printf("Warning: Could not drop name/phone from user_company_assignments: %v", err)
	}

	log.Println("Migration 000022 completed: name/phone restored to users table")
	return nil
}
