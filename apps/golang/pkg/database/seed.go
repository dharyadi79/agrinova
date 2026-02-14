package database

import (
	"crypto/rand"
	"encoding/base64"
	"fmt"
	"log"
	"time"

	"agrinovagraphql/server/internal/graphql/domain/auth"
	"agrinovagraphql/server/internal/graphql/domain/master"
	mastermodels "agrinovagraphql/server/internal/master/models"

	"golang.org/x/crypto/argon2"
	"gorm.io/gorm"
)

// SeedData initializes the database with demo users and master data
func SeedData(db *gorm.DB) error {
	log.Println("Starting database seeding...")

	// Hash the demo password "demo123" using Argon2id
	hashedPassword, err := hashPassword("demo123")
	if err != nil {
		return fmt.Errorf("failed to hash demo password: %w", err)
	}

	// Create demo companies first
	if err := seedCompanies(db); err != nil {
		return fmt.Errorf("failed to seed companies: %w", err)
	}

	// Create estates and divisions
	if err := seedEstatesAndDivisions(db); err != nil {
		return fmt.Errorf("failed to seed estates and divisions: %w", err)
	}

	// Create demo users for all roles
	if err := seedUsers(db, hashedPassword); err != nil {
		return fmt.Errorf("failed to seed users: %w", err)
	}

	// Create user assignments
	if err := seedUserAssignments(db); err != nil {
		return fmt.Errorf("failed to seed user assignments: %w", err)
	}

	// Update manager relationships
	if err := seedManagerRelationships(db); err != nil {
		return fmt.Errorf("failed to seed manager relationships: %w", err)
	}

	// Seed blocks and employees for mandor sync testing
	if err := seedBlocksAndEmployees(db); err != nil {
		return fmt.Errorf("failed to seed blocks and employees: %w", err)
	}

	log.Println("Database seeding completed successfully")
	log.Println("All demo users have password: demo123")
	return nil
}

// seedCompanies creates demo companies
func seedCompanies(db *gorm.DB) error {
	log.Println("Seeding companies...")

	companies := []master.Company{
		{
			ID:          "01234567-89ab-cdef-0123-456789abcdef", // PT Agrinova Sawit
			Name:        "PT Agrinova Sawit Utama",
			CompanyCode: "ASU",
			Address:     stringPtr("Jl. Perkebunan No. 123, Jakarta Selatan"),
			Phone:       stringPtr("+62-21-1234567"),
			Status:      master.CompanyStatusActive,
			CreatedAt:   time.Now(),
			UpdatedAt:   time.Now(),
		},
		{
			ID:          "12345678-9abc-def0-1234-56789abcdef0", // PT Sawit Nusantara
			Name:        "PT Sawit Nusantara",
			CompanyCode: "PSN",
			Address:     stringPtr("Jl. Industri No. 456, Medan, Sumatera Utara"),
			Phone:       stringPtr("+62-61-7654321"),
			Status:      master.CompanyStatusActive,
			CreatedAt:   time.Now(),
			UpdatedAt:   time.Now(),
		},
		{
			ID:          "23456789-abcd-ef01-2345-6789abcdef01", // PT Kelapa Sawit Riau
			Name:        "PT Kelapa Sawit Riau",
			CompanyCode: "KSR",
			Address:     stringPtr("Jl. Plantation Raya No. 789, Pekanbaru, Riau"),
			Phone:       stringPtr("+62-761-9876543"),
			Status:      master.CompanyStatusActive,
			CreatedAt:   time.Now(),
			UpdatedAt:   time.Now(),
		},
	}

	for _, company := range companies {
		// Check if company exists
		var existingCompany master.Company
		if err := db.First(&existingCompany, "id = ?", company.ID).Error; err != nil {
			if err == gorm.ErrRecordNotFound {
				// Create new company
				if err := db.Create(&company).Error; err != nil {
					return fmt.Errorf("failed to create company %s: %w", company.Name, err)
				}
				log.Printf("Created company: %s", company.Name)
			} else {
				return fmt.Errorf("error checking company %s: %w", company.Name, err)
			}
		} else {
			log.Printf("Company already exists: %s", company.Name)
		}
	}

	return nil
}

// seedEstatesAndDivisions creates demo estates and divisions
func seedEstatesAndDivisions(db *gorm.DB) error {
	log.Println("Seeding estates and divisions...")

	// Estates for PT Agrinova Sawit Utama
	estates := []master.Estate{
		{
			ID:        "34567890-bcde-f012-3456-789abcdef012", // Estate Agrinova 1
			Name:      "Estate Agrinova 1",
			Location:  stringPtr("Kabupaten Rokan Hulu, Riau"),
			LuasHa:    float64Ptr(2500.0),
			CompanyID: "01234567-89ab-cdef-0123-456789abcdef",
			CreatedAt: time.Now(),
			UpdatedAt: time.Now(),
		},
		{
			ID:        "45678901-cdef-0123-4567-89abcdef0123", // Estate Agrinova 2
			Name:      "Estate Agrinova 2",
			Location:  stringPtr("Kabupaten Kampar, Riau"),
			LuasHa:    float64Ptr(3200.0),
			CompanyID: "01234567-89ab-cdef-0123-456789abcdef",
			CreatedAt: time.Now(),
			UpdatedAt: time.Now(),
		},
		// Estates for PT Sawit Nusantara
		{
			ID:        "56789012-def0-1234-5678-9abcdef01234", // Estate Nusantara 1
			Name:      "Estate Nusantara 1",
			Location:  stringPtr("Kabupaten Labuhan Batu, Sumatera Utara"),
			LuasHa:    float64Ptr(4100.0),
			CompanyID: "12345678-9abc-def0-1234-56789abcdef0",
			CreatedAt: time.Now(),
			UpdatedAt: time.Now(),
		},
		// Estates for PT Kelapa Sawit Riau
		{
			ID:        "67890123-ef01-2345-6789-abcdef012345", // Estate Riau 1
			Name:      "Estate Riau 1",
			Location:  stringPtr("Kabupaten Pelalawan, Riau"),
			LuasHa:    float64Ptr(2800.0),
			CompanyID: "23456789-abcd-ef01-2345-6789abcdef01",
			CreatedAt: time.Now(),
			UpdatedAt: time.Now(),
		},
	}

	for _, estate := range estates {
		var existingEstate master.Estate
		if err := db.First(&existingEstate, "id = ?", estate.ID).Error; err != nil {
			if err == gorm.ErrRecordNotFound {
				if err := db.Create(&estate).Error; err != nil {
					return fmt.Errorf("failed to create estate %s: %w", estate.Name, err)
				}
				log.Printf("Created estate: %s", estate.Name)
			} else {
				return fmt.Errorf("error checking estate %s: %w", estate.Name, err)
			}
		} else {
			log.Printf("Estate already exists: %s", estate.Name)
		}
	}

	// Divisions for the estates
	divisions := []master.Division{
		// Divisions for Estate Agrinova 1
		{
			ID:        "78901234-f012-3456-7890-bcdef0123456", // Divisi A
			Name:      "Divisi A",
			Code:      "A",
			EstateID:  "34567890-bcde-f012-3456-789abcdef012",
			CreatedAt: time.Now(),
			UpdatedAt: time.Now(),
		},
		{
			ID:        "89012345-0123-4567-8901-cdef01234567", // Divisi B
			Name:      "Divisi B",
			Code:      "B",
			EstateID:  "34567890-bcde-f012-3456-789abcdef012",
			CreatedAt: time.Now(),
			UpdatedAt: time.Now(),
		},
		// Divisions for Estate Agrinova 2
		{
			ID:        "90123456-1234-5678-9012-def012345678", // Divisi C
			Name:      "Divisi C",
			Code:      "C",
			EstateID:  "45678901-cdef-0123-4567-89abcdef0123",
			CreatedAt: time.Now(),
			UpdatedAt: time.Now(),
		},
		// Divisions for Estate Nusantara 1
		{
			ID:        "01234567-2345-6789-0123-ef0123456789", // Divisi D
			Name:      "Divisi D",
			Code:      "D",
			EstateID:  "56789012-def0-1234-5678-9abcdef01234",
			CreatedAt: time.Now(),
			UpdatedAt: time.Now(),
		},
		// Divisions for Estate Riau 1
		{
			ID:        "12345678-3456-7890-1234-f01234567890", // Divisi E
			Name:      "Divisi E",
			Code:      "E",
			EstateID:  "67890123-ef01-2345-6789-abcdef012345",
			CreatedAt: time.Now(),
			UpdatedAt: time.Now(),
		},
	}

	for _, division := range divisions {
		var existingDivision master.Division
		if err := db.First(&existingDivision, "id = ?", division.ID).Error; err != nil {
			if err == gorm.ErrRecordNotFound {
				if err := db.Create(&division).Error; err != nil {
					return fmt.Errorf("failed to create division %s: %w", division.Name, err)
				}
				log.Printf("Created division: %s", division.Name)
			} else {
				return fmt.Errorf("error checking division %s: %w", division.Name, err)
			}
		} else {
			log.Printf("Division already exists: %s", division.Name)
		}
	}

	return nil
}

// seedUsers creates demo users for all roles
func seedUsers(db *gorm.DB, hashedPassword string) error {
	log.Println("Seeding users...")

	users := []UserWithPassword{
		// Super Admin
		{
			ID:          "a0000000-0000-0000-0000-000000000001",
			Username:    "superadmin",
			Name:        "Super Administrator",
			Email:       stringPtr("superadmin@agrinova.com"),
			PhoneNumber: stringPtr("+62-812-0000-0001"),
			Role:        auth.UserRoleSuperAdmin,
			CompanyID:   "01234567-89ab-cdef-0123-456789abcdef",
			IsActive:    true,
			CreatedAt:   time.Now(),
			UpdatedAt:   time.Now(),
		},

		// Company Admin
		{
			ID:          "b0000000-0000-0000-0000-000000000001",
			Username:    "companyadmin",
			Name:        "Company Administrator",
			Email:       stringPtr("companyadmin@agrinova.com"),
			PhoneNumber: stringPtr("+62-812-0000-0002"),
			Role:        auth.UserRoleCompanyAdmin,
			CompanyID:   "01234567-89ab-cdef-0123-456789abcdef",
			IsActive:    true,
			CreatedAt:   time.Now(),
			UpdatedAt:   time.Now(),
		},

		// Area Manager
		{
			ID:          "c0000000-0000-0000-0000-000000000001",
			Username:    "areamanager",
			Name:        "Area Manager",
			Email:       stringPtr("areamanager@agrinova.com"),
			PhoneNumber: stringPtr("+62-812-0000-0003"),
			Role:        auth.UserRoleAreaManager,
			CompanyID:   "01234567-89ab-cdef-0123-456789abcdef",
			IsActive:    true,
			CreatedAt:   time.Now(),
			UpdatedAt:   time.Now(),
		},

		// Manager
		{
			ID:          "d0000000-0000-0000-0000-000000000001",
			Username:    "manager",
			Name:        "Manager",
			Email:       stringPtr("manager@agrinova.com"),
			PhoneNumber: stringPtr("+62-812-0000-0004"),
			Role:        auth.UserRoleManager,
			CompanyID:   "01234567-89ab-cdef-0123-456789abcdef",
			IsActive:    true,
			CreatedAt:   time.Now(),
			UpdatedAt:   time.Now(),
		},

		// Asisten
		{
			ID:          "e0000000-0000-0000-0000-000000000001",
			Username:    "asisten",
			Name:        "Asisten",
			Email:       stringPtr("asisten@agrinova.com"),
			PhoneNumber: stringPtr("+62-812-0000-0005"),
			Role:        auth.UserRoleAsisten,
			CompanyID:   "01234567-89ab-cdef-0123-456789abcdef",
			IsActive:    true,
			CreatedAt:   time.Now(),
			UpdatedAt:   time.Now(),
		},

		// Mandor
		{
			ID:          "f0000000-0000-0000-0000-000000000001",
			Username:    "mandor",
			Name:        "Mandor",
			Email:       stringPtr("mandor@agrinova.com"),
			PhoneNumber: stringPtr("+62-812-0000-0006"),
			Role:        auth.UserRoleMandor,
			CompanyID:   "01234567-89ab-cdef-0123-456789abcdef",
			IsActive:    true,
			CreatedAt:   time.Now(),
			UpdatedAt:   time.Now(),
		},

		// Satpam
		{
			ID:          "70000000-0000-0000-0000-000000000001",
			Username:    "satpam",
			Name:        "Satpam",
			Email:       stringPtr("satpam@agrinova.com"),
			PhoneNumber: stringPtr("+62-812-0000-0007"),
			Role:        auth.UserRoleSatpam,
			CompanyID:   "01234567-89ab-cdef-0123-456789abcdef",
			IsActive:    true,
			CreatedAt:   time.Now(),
			UpdatedAt:   time.Now(),
		},

		// Timbangan
		{
			ID:          "71000000-0000-0000-0000-000000000001",
			Username:    "timbangan",
			Name:        "Timbangan Operator",
			Email:       stringPtr("timbangan@agrinova.com"),
			PhoneNumber: stringPtr("+62-812-0000-0008"),
			Role:        auth.UserRoleTimbangan,
			CompanyID:   "01234567-89ab-cdef-0123-456789abcdef",
			IsActive:    true,
			CreatedAt:   time.Now(),
			UpdatedAt:   time.Now(),
		},

		// Grading
		{
			ID:          "72000000-0000-0000-0000-000000000001",
			Username:    "grading",
			Name:        "Grading Staff",
			Email:       stringPtr("grading@agrinova.com"),
			PhoneNumber: stringPtr("+62-812-0000-0009"),
			Role:        auth.UserRoleGrading,
			CompanyID:   "01234567-89ab-cdef-0123-456789abcdef",
			IsActive:    true,
			CreatedAt:   time.Now(),
			UpdatedAt:   time.Now(),
		},
	}

	for _, user := range users {
		// Set the password
		user.Password = hashedPassword

		// Check if user exists (checking via UserWithPassword table mapping 'users')
		var existingUser UserWithPassword
		if err := db.First(&existingUser, "username = ?", user.Username).Error; err != nil {
			if err == gorm.ErrRecordNotFound {
				// Create user with password
				if err := db.Create(&user).Error; err != nil {
					return fmt.Errorf("failed to create user %s: %w", user.Username, err)
				}

				log.Printf("Created user: %s (%s)", user.Username, user.Role)
			} else {
				return fmt.Errorf("error checking user %s: %w", user.Username, err)
			}
		} else {
			log.Printf("User already exists: %s - Updating password to Argon2", user.Username)
			// Force update password and fields
			if err := db.Model(&existingUser).Updates(map[string]interface{}{
				"password": hashedPassword,
				// We could update other fields here if needed, but primarily password
			}).Error; err != nil {
				return fmt.Errorf("failed to update password for user %s: %w", user.Username, err)
			}
		}
	}

	return nil
}

// seedUserAssignments creates assignments for multi-assignment roles
func seedUserAssignments(db *gorm.DB) error {
	log.Println("Seeding user assignments...")

	// Area Manager assignments (multi-company)
	areaManagerCompanyAssignments := []mastermodels.UserCompanyAssignment{
		{
			ID:         "80000000-0000-0000-0000-000000000001",
			UserID:     "c0000000-0000-0000-0000-000000000001",            // areamanager
			CompanyID:  "01234567-89ab-cdef-0123-456789abcdef",            // PT Agrinova Sawit Utama
			AssignedBy: stringPtr("a0000000-0000-0000-0000-000000000001"), // superadmin
			IsActive:   true,
			CreatedAt:  time.Now(),
			UpdatedAt:  time.Now(),
		},
		{
			ID:         "80000000-0000-0000-0000-000000000002",
			UserID:     "c0000000-0000-0000-0000-000000000001",            // areamanager
			CompanyID:  "12345678-9abc-def0-1234-56789abcdef0",            // PT Sawit Nusantara
			AssignedBy: stringPtr("a0000000-0000-0000-0000-000000000001"), // superadmin
			IsActive:   true,
			CreatedAt:  time.Now(),
			UpdatedAt:  time.Now(),
		},
		// Super Admin
		{
			ID:         "80000000-0000-0000-0000-000000000003",
			UserID:     "a0000000-0000-0000-0000-000000000001",            // superadmin
			CompanyID:  "01234567-89ab-cdef-0123-456789abcdef",            // PT Agrinova Sawit Utama
			AssignedBy: stringPtr("a0000000-0000-0000-0000-000000000001"), // self
			IsActive:   true,
			CreatedAt:  time.Now(),
			UpdatedAt:  time.Now(),
		},
		// Company Admin
		{
			ID:         "80000000-0000-0000-0000-000000000004",
			UserID:     "b0000000-0000-0000-0000-000000000001",            // companyadmin
			CompanyID:  "01234567-89ab-cdef-0123-456789abcdef",            // PT Agrinova Sawit Utama
			AssignedBy: stringPtr("a0000000-0000-0000-0000-000000000001"), // superadmin
			IsActive:   true,
			CreatedAt:  time.Now(),
			UpdatedAt:  time.Now(),
		},
		// Manager
		{
			ID:         "80000000-0000-0000-0000-000000000005",
			UserID:     "d0000000-0000-0000-0000-000000000001",            // manager
			CompanyID:  "01234567-89ab-cdef-0123-456789abcdef",            // PT Agrinova Sawit Utama
			AssignedBy: stringPtr("a0000000-0000-0000-0000-000000000001"), // superadmin
			IsActive:   true,
			CreatedAt:  time.Now(),
			UpdatedAt:  time.Now(),
		},
		// Asisten
		{
			ID:         "80000000-0000-0000-0000-000000000006",
			UserID:     "e0000000-0000-0000-0000-000000000001",            // asisten
			CompanyID:  "01234567-89ab-cdef-0123-456789abcdef",            // PT Agrinova Sawit Utama
			AssignedBy: stringPtr("a0000000-0000-0000-0000-000000000001"), // superadmin
			IsActive:   true,
			CreatedAt:  time.Now(),
			UpdatedAt:  time.Now(),
		},
		// Mandor
		{
			ID:         "80000000-0000-0000-0000-000000000007",
			UserID:     "f0000000-0000-0000-0000-000000000001",            // mandor
			CompanyID:  "01234567-89ab-cdef-0123-456789abcdef",            // PT Agrinova Sawit Utama
			AssignedBy: stringPtr("a0000000-0000-0000-0000-000000000001"), // superadmin
			IsActive:   true,
			CreatedAt:  time.Now(),
			UpdatedAt:  time.Now(),
		},
		// Satpam
		{
			ID:         "80000000-0000-0000-0000-000000000008",
			UserID:     "70000000-0000-0000-0000-000000000001",            // satpam
			CompanyID:  "01234567-89ab-cdef-0123-456789abcdef",            // PT Agrinova Sawit Utama
			AssignedBy: stringPtr("a0000000-0000-0000-0000-000000000001"), // superadmin
			IsActive:   true,
			CreatedAt:  time.Now(),
			UpdatedAt:  time.Now(),
		},
		// Timbangan
		{
			ID:         "80000000-0000-0000-0000-000000000009",
			UserID:     "71000000-0000-0000-0000-000000000001",            // timbangan
			CompanyID:  "01234567-89ab-cdef-0123-456789abcdef",            // PT Agrinova Sawit Utama
			AssignedBy: stringPtr("a0000000-0000-0000-0000-000000000001"), // superadmin
			IsActive:   true,
			CreatedAt:  time.Now(),
			UpdatedAt:  time.Now(),
		},
		// Grading
		{
			ID:         "80000000-0000-0000-0000-000000000010",
			UserID:     "72000000-0000-0000-0000-000000000001",            // grading
			CompanyID:  "01234567-89ab-cdef-0123-456789abcdef",            // PT Agrinova Sawit Utama
			AssignedBy: stringPtr("a0000000-0000-0000-0000-000000000001"), // superadmin
			IsActive:   true,
			CreatedAt:  time.Now(),
			UpdatedAt:  time.Now(),
		},
	}

	// Manager assignments (multi-estate)
	managerEstateAssignments := []mastermodels.UserEstateAssignment{
		// Manager - both estates of PT Agrinova
		{
			ID:         "90000000-0000-0000-0000-000000000001",
			UserID:     "d0000000-0000-0000-0000-000000000001",            // manager
			EstateID:   "34567890-bcde-f012-3456-789abcdef012",            // Estate Agrinova 1
			AssignedBy: stringPtr("a0000000-0000-0000-0000-000000000001"), // superadmin
			IsActive:   true,
			CreatedAt:  time.Now(),
			UpdatedAt:  time.Now(),
		},
		{
			ID:         "90000000-0000-0000-0000-000000000002",
			UserID:     "d0000000-0000-0000-0000-000000000001",            // manager
			EstateID:   "45678901-cdef-0123-4567-89abcdef0123",            // Estate Agrinova 2
			AssignedBy: stringPtr("a0000000-0000-0000-0000-000000000001"), // superadmin
			IsActive:   true,
			CreatedAt:  time.Now(),
			UpdatedAt:  time.Now(),
		},
	}

	// Asisten assignments (multi-division)
	assistenDivisionAssignments := []mastermodels.UserDivisionAssignment{
		// Asisten - Divisi A and B
		{
			ID:         "a1000000-0000-0000-0000-000000000001",
			UserID:     "e0000000-0000-0000-0000-000000000001",            // asisten
			DivisionID: "78901234-f012-3456-7890-bcdef0123456",            // Divisi A
			AssignedBy: stringPtr("a0000000-0000-0000-0000-000000000001"), // superadmin
			IsActive:   true,
			CreatedAt:  time.Now(),
			UpdatedAt:  time.Now(),
		},
		{
			ID:         "a1000000-0000-0000-0000-000000000002",
			UserID:     "e0000000-0000-0000-0000-000000000001",            // asisten
			DivisionID: "89012345-0123-4567-8901-cdef01234567",            // Divisi B
			AssignedBy: stringPtr("a0000000-0000-0000-0000-000000000001"), // superadmin
			IsActive:   true,
			CreatedAt:  time.Now(),
			UpdatedAt:  time.Now(),
		},
	}

	// Mandor assignments (single division)
	mandorDivisionAssignments := []mastermodels.UserDivisionAssignment{
		{
			ID:         "b1000000-0000-0000-0000-000000000001",
			UserID:     "f0000000-0000-0000-0000-000000000001",            // mandor
			DivisionID: "78901234-f012-3456-7890-bcdef0123456",            // Divisi A
			AssignedBy: stringPtr("a0000000-0000-0000-0000-000000000001"), // superadmin
			IsActive:   true,
			CreatedAt:  time.Now(),
			UpdatedAt:  time.Now(),
		},
	}

	// Create company assignments - only for users that exist
	for _, assignment := range areaManagerCompanyAssignments {
		// Check if user exists first
		var userExists int64
		if err := db.Table("users").Where("id = ?", assignment.UserID).Count(&userExists).Error; err != nil {
			log.Printf("Warning: Could not check user %s: %v", assignment.UserID, err)
			continue
		}
		if userExists == 0 {
			log.Printf("Skipping company assignment: user %s does not exist", assignment.UserID)
			continue
		}

		var existing mastermodels.UserCompanyAssignment
		if err := db.First(&existing, "user_id = ? AND company_id = ?", assignment.UserID, assignment.CompanyID).Error; err != nil {
			if err == gorm.ErrRecordNotFound {
				if err := db.Create(&assignment).Error; err != nil {
					log.Printf("Warning: failed to create company assignment: %v", err)
					continue
				}
				log.Printf("Created company assignment: user %s -> company %s", assignment.UserID, assignment.CompanyID)
			} else {
				log.Printf("Warning: error checking company assignment: %v", err)
			}
		} else {
			log.Printf("Company assignment already exists: user %s -> company %s", assignment.UserID, assignment.CompanyID)
		}
	}

	// Create estate assignments - only for users that exist
	for _, assignment := range managerEstateAssignments {
		// Check if user exists first
		var userExists int64
		if err := db.Table("users").Where("id = ?", assignment.UserID).Count(&userExists).Error; err != nil {
			log.Printf("Warning: Could not check user %s: %v", assignment.UserID, err)
			continue
		}
		if userExists == 0 {
			log.Printf("Skipping estate assignment: user %s does not exist", assignment.UserID)
			continue
		}

		var existing mastermodels.UserEstateAssignment
		if err := db.First(&existing, "user_id = ? AND estate_id = ?", assignment.UserID, assignment.EstateID).Error; err != nil {
			if err == gorm.ErrRecordNotFound {
				if err := db.Create(&assignment).Error; err != nil {
					log.Printf("Warning: failed to create estate assignment: %v", err)
					continue
				}
				log.Printf("Created estate assignment: user %s -> estate %s", assignment.UserID, assignment.EstateID)
			} else {
				log.Printf("Warning: error checking estate assignment: %v", err)
			}
		} else {
			log.Printf("Estate assignment already exists: user %s -> estate %s", assignment.UserID, assignment.EstateID)
		}
	}

	// Create division assignments (both asisten and mandor) - only for users that exist
	allDivisionAssignments := append(assistenDivisionAssignments, mandorDivisionAssignments...)
	for _, assignment := range allDivisionAssignments {
		// Check if user exists first
		var userExists int64
		if err := db.Table("users").Where("id = ?", assignment.UserID).Count(&userExists).Error; err != nil {
			log.Printf("Warning: Could not check user %s: %v", assignment.UserID, err)
			continue
		}
		if userExists == 0 {
			log.Printf("Skipping division assignment: user %s does not exist", assignment.UserID)
			continue
		}

		var existing mastermodels.UserDivisionAssignment
		if err := db.First(&existing, "user_id = ? AND division_id = ?", assignment.UserID, assignment.DivisionID).Error; err != nil {
			if err == gorm.ErrRecordNotFound {
				if err := db.Create(&assignment).Error; err != nil {
					log.Printf("Warning: failed to create division assignment: %v", err)
					continue
				}
				log.Printf("Created division assignment: user %s -> division %s", assignment.UserID, assignment.DivisionID)
			} else {
				log.Printf("Warning: error checking division assignment: %v", err)
			}
		} else {
			log.Printf("Division assignment already exists: user %s -> division %s", assignment.UserID, assignment.DivisionID)
		}
	}

	return nil
}

// Helper functions
func stringPtr(s string) *string {
	return &s
}

func float64Ptr(f float64) *float64 {
	return &f
}

func int32Ptr(i int32) *int32 {
	return &i
}

// hashPassword generates a secure hash of the password using Argon2id
// This is a simplified version that matches the PasswordService parameters
func hashPassword(password string) (string, error) {
	// Argon2id parameters (matching PasswordService defaults)
	memory := uint32(64 * 1024) // 64MB
	iterations := uint32(3)     // 3 iterations
	parallelism := uint8(2)     // 2 threads
	saltLength := uint32(16)    // 16 bytes salt
	keyLength := uint32(32)     // 32 bytes key

	// Generate a random salt
	salt, err := generateRandomBytes(saltLength)
	if err != nil {
		return "", fmt.Errorf("failed to generate salt: %w", err)
	}

	// Generate the hash using Argon2id
	hash := argon2.IDKey([]byte(password), salt, iterations, memory, parallelism, keyLength)

	// Encode salt and hash to base64
	b64Salt := base64.RawStdEncoding.EncodeToString(salt)
	b64Hash := base64.RawStdEncoding.EncodeToString(hash)

	// Return the encoded hash in the format:
	// $argon2id$v=19$m=65536,t=3,p=2$salt$hash
	encodedHash := fmt.Sprintf("$argon2id$v=%d$m=%d,t=%d,p=%d$%s$%s",
		argon2.Version, memory, iterations, parallelism, b64Salt, b64Hash)

	return encodedHash, nil
}

// generateRandomBytes generates cryptographically secure random bytes
func generateRandomBytes(n uint32) ([]byte, error) {
	b := make([]byte, n)
	_, err := rand.Read(b)
	if err != nil {
		return nil, err
	}
	return b, nil
}

// seedManagerRelationships updates manager_id for users to establish proper hierarchy
// Hierarchy: Mandor -> Asisten, Asisten -> Manager, Manager -> AreaManager, Satpam -> Manager
func seedManagerRelationships(db *gorm.DB) error {
	log.Println("Seeding manager relationships...")

	// Manager relationships mapping: user_id -> manager_id
	// Based on the seeded user IDs:
	// - Mandor (f0000000...) -> Asisten (e0000000...)
	// - Asisten (e0000000...) -> Manager (d0000000...)
	// - Manager (d0000000...) -> Area Manager (c0000000...)
	// - Satpam (70000000...) -> Manager (d0000000...)
	managerRelationships := []struct {
		UserID      string
		ManagerID   string
		Username    string
		ManagerName string
	}{
		{
			UserID:      "f0000000-0000-0000-0000-000000000001", // mandor
			ManagerID:   "e0000000-0000-0000-0000-000000000001", // asisten
			Username:    "mandor",
			ManagerName: "Asisten",
		},
		{
			UserID:      "e0000000-0000-0000-0000-000000000001", // asisten
			ManagerID:   "d0000000-0000-0000-0000-000000000001", // manager
			Username:    "asisten",
			ManagerName: "Manager",
		},
		{
			UserID:      "d0000000-0000-0000-0000-000000000001", // manager
			ManagerID:   "c0000000-0000-0000-0000-000000000001", // areamanager
			Username:    "manager",
			ManagerName: "Area Manager",
		},
		{
			UserID:      "70000000-0000-0000-0000-000000000001", // satpam
			ManagerID:   "d0000000-0000-0000-0000-000000000001", // manager
			Username:    "satpam",
			ManagerName: "Manager",
		},
	}

	for _, rel := range managerRelationships {
		// Update user's manager_id
		result := db.Exec("UPDATE users SET manager_id = ? WHERE id = ?", rel.ManagerID, rel.UserID)
		if result.Error != nil {
			return fmt.Errorf("failed to update manager for user %s: %w", rel.Username, result.Error)
		}
		log.Printf("Set manager for %s -> %s", rel.Username, rel.ManagerName)
	}

	return nil
}

// seedBlocksAndEmployees creates blocks and employees for mandor sync testing
func seedBlocksAndEmployees(db *gorm.DB) error {
	log.Println("Seeding blocks and employees...")

	// Blocks for Divisi A (assigned to mandor)
	// Division A ID: 78901234-f012-3456-7890-bcdef0123456
	blocks := []master.Block{
		{
			ID:           "b1010101-0101-0101-0101-010101010101",
			BlockCode:    "A-01",
			Name:         "Blok A-01",
			LuasHa:       float64Ptr(25.5),
			CropType:     stringPtr("Kelapa Sawit"),
			PlantingYear: int32Ptr(2018),
			DivisionID:   "78901234-f012-3456-7890-bcdef0123456", // Divisi A
			IsActive:     true,
			CreatedAt:    time.Now(),
			UpdatedAt:    time.Now(),
		},
		{
			ID:           "b1010101-0101-0101-0101-010101010102",
			BlockCode:    "A-02",
			Name:         "Blok A-02",
			LuasHa:       float64Ptr(30.0),
			CropType:     stringPtr("Kelapa Sawit"),
			PlantingYear: int32Ptr(2019),
			DivisionID:   "78901234-f012-3456-7890-bcdef0123456", // Divisi A
			IsActive:     true,
			CreatedAt:    time.Now(),
			UpdatedAt:    time.Now(),
		},
		{
			ID:           "b1010101-0101-0101-0101-010101010103",
			BlockCode:    "A-03",
			Name:         "Blok A-03",
			LuasHa:       float64Ptr(28.0),
			CropType:     stringPtr("Kelapa Sawit"),
			PlantingYear: int32Ptr(2020),
			DivisionID:   "78901234-f012-3456-7890-bcdef0123456", // Divisi A
			IsActive:     true,
			CreatedAt:    time.Now(),
			UpdatedAt:    time.Now(),
		},
		{
			ID:           "b1010101-0101-0101-0101-010101010104",
			BlockCode:    "A-04",
			Name:         "Blok A-04 (Tidak Aktif)",
			LuasHa:       float64Ptr(20.0),
			CropType:     stringPtr("Kelapa Sawit"),
			PlantingYear: int32Ptr(2015),
			DivisionID:   "78901234-f012-3456-7890-bcdef0123456", // Divisi A
			IsActive:     false,                                  // Inactive block - should not appear in sync
			CreatedAt:    time.Now(),
			UpdatedAt:    time.Now(),
		},
		// Blocks for Divisi B (NOT assigned to mandor - for testing access control)
		{
			ID:           "b2020202-0202-0202-0202-020202020201",
			BlockCode:    "B-01",
			Name:         "Blok B-01",
			LuasHa:       float64Ptr(22.0),
			CropType:     stringPtr("Kelapa Sawit"),
			PlantingYear: int32Ptr(2019),
			DivisionID:   "89012345-0123-4567-8901-cdef01234567", // Divisi B
			IsActive:     true,
			CreatedAt:    time.Now(),
			UpdatedAt:    time.Now(),
		},
	}

	for _, block := range blocks {
		var existingBlock master.Block
		if err := db.First(&existingBlock, "id = ?", block.ID).Error; err != nil {
			if err == gorm.ErrRecordNotFound {
				if err := db.Create(&block).Error; err != nil {
					return fmt.Errorf("failed to create block %s: %w", block.Name, err)
				}
				log.Printf("Created block: %s (%s)", block.Name, block.BlockCode)
			} else {
				return fmt.Errorf("error checking block %s: %w", block.Name, err)
			}
		} else {
			log.Printf("Block already exists: %s", block.Name)
		}
	}

	// Employees for PT Agrinova Sawit Utama
	// Company ID: 01234567-89ab-cdef-0123-456789abcdef
	// Some employees assigned to Divisi A, some without division
	divisiAID := "78901234-f012-3456-7890-bcdef0123456"

	type EmployeeData struct {
		ID         string
		NIK        string
		Name       string
		Role       string
		CompanyID  string
		DivisionID *string
		IsActive   bool
	}

	employees := []EmployeeData{
		// Employees assigned to Divisi A (mandor's division)
		{
			ID:         "e1010101-0101-0101-0101-010101010101",
			NIK:        "EMP-001",
			Name:       "Ahmad Sudirman",
			Role:       "HARVESTER",
			CompanyID:  "01234567-89ab-cdef-0123-456789abcdef",
			DivisionID: &divisiAID,
			IsActive:   true,
		},
		{
			ID:         "e1010101-0101-0101-0101-010101010102",
			NIK:        "EMP-002",
			Name:       "Budi Santoso",
			Role:       "HARVESTER",
			CompanyID:  "01234567-89ab-cdef-0123-456789abcdef",
			DivisionID: &divisiAID,
			IsActive:   true,
		},
		{
			ID:         "e1010101-0101-0101-0101-010101010103",
			NIK:        "EMP-003",
			Name:       "Candra Wijaya",
			Role:       "HARVESTER",
			CompanyID:  "01234567-89ab-cdef-0123-456789abcdef",
			DivisionID: &divisiAID,
			IsActive:   true,
		},
		{
			ID:         "e1010101-0101-0101-0101-010101010104",
			NIK:        "EMP-004",
			Name:       "Dedi Kurniawan",
			Role:       "DRIVER",
			CompanyID:  "01234567-89ab-cdef-0123-456789abcdef",
			DivisionID: &divisiAID,
			IsActive:   true,
		},
		{
			ID:         "e1010101-0101-0101-0101-010101010105",
			NIK:        "EMP-005",
			Name:       "Eko Prasetyo (Tidak Aktif)",
			Role:       "HARVESTER",
			CompanyID:  "01234567-89ab-cdef-0123-456789abcdef",
			DivisionID: &divisiAID,
			IsActive:   false, // Inactive - should not appear in sync
		},
		// Employees without division assignment (company-wide)
		{
			ID:         "e1010101-0101-0101-0101-010101010106",
			NIK:        "EMP-006",
			Name:       "Fajar Hidayat",
			Role:       "HARVESTER",
			CompanyID:  "01234567-89ab-cdef-0123-456789abcdef",
			DivisionID: nil, // No division - available company-wide
			IsActive:   true,
		},
		{
			ID:         "e1010101-0101-0101-0101-010101010107",
			NIK:        "EMP-007",
			Name:       "Gunawan Setiawan",
			Role:       "DRIVER",
			CompanyID:  "01234567-89ab-cdef-0123-456789abcdef",
			DivisionID: nil,
			IsActive:   true,
		},
		// Employee from different company (should NOT appear for mandor)
		{
			ID:         "e2020202-0202-0202-0202-020202020201",
			NIK:        "PSN-001",
			Name:       "Hendra Saputra",
			Role:       "HARVESTER",
			CompanyID:  "12345678-9abc-def0-1234-56789abcdef0", // PT Sawit Nusantara
			DivisionID: nil,
			IsActive:   true,
		},
	}

	for _, emp := range employees {
		var existingEmployee struct{ ID string }
		if err := db.Table("employees").Select("id").Where("id = ?", emp.ID).First(&existingEmployee).Error; err != nil {
			if err == gorm.ErrRecordNotFound {
				// Insert using raw SQL to handle nullable division_id
				if emp.DivisionID != nil {
					if err := db.Exec(`
						INSERT INTO employees (id, nik, name, role, company_id, division_id, is_active, created_at, updated_at)
						VALUES (?, ?, ?, ?, ?, ?, ?, NOW(), NOW())
					`, emp.ID, emp.NIK, emp.Name, emp.Role, emp.CompanyID, *emp.DivisionID, emp.IsActive).Error; err != nil {
						return fmt.Errorf("failed to create employee %s: %w", emp.Name, err)
					}
				} else {
					if err := db.Exec(`
						INSERT INTO employees (id, nik, name, role, company_id, division_id, is_active, created_at, updated_at)
						VALUES (?, ?, ?, ?, ?, NULL, ?, NOW(), NOW())
					`, emp.ID, emp.NIK, emp.Name, emp.Role, emp.CompanyID, emp.IsActive).Error; err != nil {
						return fmt.Errorf("failed to create employee %s: %w", emp.Name, err)
					}
				}
				log.Printf("Created employee: %s (%s) - %s", emp.Name, emp.NIK, emp.Role)
			} else {
				return fmt.Errorf("error checking employee %s: %w", emp.Name, err)
			}
		} else {
			log.Printf("Employee already exists: %s", emp.Name)
		}
	}

	log.Println("Blocks and employees seeding completed")
	return nil
}
