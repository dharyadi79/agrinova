package database

import (
	"crypto/rand"
	"encoding/base64"
	"fmt"
	"log"
	"time"

	"agrinovagraphql/server/internal/graphql/generated"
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
	
	log.Println("Database seeding completed successfully")
	log.Println("All demo users have password: demo123")
	return nil
}

// seedCompanies creates demo companies
func seedCompanies(db *gorm.DB) error {
	log.Println("Seeding companies...")
	
	companies := []generated.Company{
		{
			ID:        "01234567-89ab-cdef-0123-456789abcdef", // PT Agrinova Sawit
			Nama:      "PT Agrinova Sawit Utama",
			Alamat:    stringPtr("Jl. Perkebunan No. 123, Jakarta Selatan"),
			Telepon:   stringPtr("+62-21-1234567"),
			Status:    generated.CompanyStatusActive,
			CreatedAt: time.Now(),
			UpdatedAt: time.Now(),
		},
		{
			ID:        "12345678-9abc-def0-1234-56789abcdef0", // PT Sawit Nusantara
			Nama:      "PT Sawit Nusantara",
			Alamat:    stringPtr("Jl. Industri No. 456, Medan, Sumatera Utara"),
			Telepon:   stringPtr("+62-61-7654321"),
			Status:    generated.CompanyStatusActive,
			CreatedAt: time.Now(),
			UpdatedAt: time.Now(),
		},
		{
			ID:        "23456789-abcd-ef01-2345-6789abcdef01", // PT Kelapa Sawit Riau
			Nama:      "PT Kelapa Sawit Riau",
			Alamat:    stringPtr("Jl. Plantation Raya No. 789, Pekanbaru, Riau"),
			Telepon:   stringPtr("+62-761-9876543"),
			Status:    generated.CompanyStatusActive,
			CreatedAt: time.Now(),
			UpdatedAt: time.Now(),
		},
	}
	
	for _, company := range companies {
		// Check if company exists
		var existingCompany generated.Company
		if err := db.First(&existingCompany, "id = ?", company.ID).Error; err != nil {
			if err == gorm.ErrRecordNotFound {
				// Create new company
				if err := db.Create(&company).Error; err != nil {
					return fmt.Errorf("failed to create company %s: %w", company.Nama, err)
				}
				log.Printf("Created company: %s", company.Nama)
			} else {
				return fmt.Errorf("error checking company %s: %w", company.Nama, err)
			}
		} else {
			log.Printf("Company already exists: %s", company.Nama)
		}
	}
	
	return nil
}

// seedEstatesAndDivisions creates demo estates and divisions
func seedEstatesAndDivisions(db *gorm.DB) error {
	log.Println("Seeding estates and divisions...")
	
	// Estates for PT Agrinova Sawit Utama
	estates := []generated.Estate{
		{
			ID:        "34567890-bcde-f012-3456-789abcdef012", // Estate Agrinova 1
			Nama:      "Estate Agrinova 1",
			Lokasi:    stringPtr("Kabupaten Rokan Hulu, Riau"),
			LuasHa:    float64Ptr(2500.0),
			CompanyID: "01234567-89ab-cdef-0123-456789abcdef",
			CreatedAt: time.Now(),
			UpdatedAt: time.Now(),
		},
		{
			ID:        "45678901-cdef-0123-4567-89abcdef0123", // Estate Agrinova 2
			Nama:      "Estate Agrinova 2",
			Lokasi:    stringPtr("Kabupaten Kampar, Riau"),
			LuasHa:    float64Ptr(3200.0),
			CompanyID: "01234567-89ab-cdef-0123-456789abcdef",
			CreatedAt: time.Now(),
			UpdatedAt: time.Now(),
		},
		// Estates for PT Sawit Nusantara
		{
			ID:        "56789012-def0-1234-5678-9abcdef01234", // Estate Nusantara 1
			Nama:      "Estate Nusantara 1",
			Lokasi:    stringPtr("Kabupaten Labuhan Batu, Sumatera Utara"),
			LuasHa:    float64Ptr(4100.0),
			CompanyID: "12345678-9abc-def0-1234-56789abcdef0",
			CreatedAt: time.Now(),
			UpdatedAt: time.Now(),
		},
		// Estates for PT Kelapa Sawit Riau
		{
			ID:        "67890123-ef01-2345-6789-abcdef012345", // Estate Riau 1
			Nama:      "Estate Riau 1",
			Lokasi:    stringPtr("Kabupaten Pelalawan, Riau"),
			LuasHa:    float64Ptr(2800.0),
			CompanyID: "23456789-abcd-ef01-2345-6789abcdef01",
			CreatedAt: time.Now(),
			UpdatedAt: time.Now(),
		},
	}
	
	for _, estate := range estates {
		var existingEstate generated.Estate
		if err := db.First(&existingEstate, "id = ?", estate.ID).Error; err != nil {
			if err == gorm.ErrRecordNotFound {
				if err := db.Create(&estate).Error; err != nil {
					return fmt.Errorf("failed to create estate %s: %w", estate.Nama, err)
				}
				log.Printf("Created estate: %s", estate.Nama)
			} else {
				return fmt.Errorf("error checking estate %s: %w", estate.Nama, err)
			}
		} else {
			log.Printf("Estate already exists: %s", estate.Nama)
		}
	}
	
	// Divisions for the estates
	divisions := []generated.Division{
		// Divisions for Estate Agrinova 1
		{
			ID:       "78901234-f012-3456-7890-bcdef0123456", // Divisi A
			Nama:     "Divisi A",
			Kode:     "A",
			EstateID: "34567890-bcde-f012-3456-789abcdef012",
			CreatedAt: time.Now(),
			UpdatedAt: time.Now(),
		},
		{
			ID:       "89012345-0123-4567-8901-cdef01234567", // Divisi B
			Nama:     "Divisi B",
			Kode:     "B",
			EstateID: "34567890-bcde-f012-3456-789abcdef012",
			CreatedAt: time.Now(),
			UpdatedAt: time.Now(),
		},
		// Divisions for Estate Agrinova 2
		{
			ID:       "90123456-1234-5678-9012-def012345678", // Divisi C
			Nama:     "Divisi C",
			Kode:     "C",
			EstateID: "45678901-cdef-0123-4567-89abcdef0123",
			CreatedAt: time.Now(),
			UpdatedAt: time.Now(),
		},
		// Divisions for Estate Nusantara 1
		{
			ID:       "01234567-2345-6789-0123-ef0123456789", // Divisi D
			Nama:     "Divisi D",
			Kode:     "D",
			EstateID: "56789012-def0-1234-5678-9abcdef01234",
			CreatedAt: time.Now(),
			UpdatedAt: time.Now(),
		},
		// Divisions for Estate Riau 1
		{
			ID:       "12345678-3456-7890-1234-f01234567890", // Divisi E
			Nama:     "Divisi E",
			Kode:     "E",
			EstateID: "67890123-ef01-2345-6789-abcdef012345",
			CreatedAt: time.Now(),
			UpdatedAt: time.Now(),
		},
	}
	
	for _, division := range divisions {
		var existingDivision generated.Division
		if err := db.First(&existingDivision, "id = ?", division.ID).Error; err != nil {
			if err == gorm.ErrRecordNotFound {
				if err := db.Create(&division).Error; err != nil {
					return fmt.Errorf("failed to create division %s: %w", division.Nama, err)
				}
				log.Printf("Created division: %s", division.Nama)
			} else {
				return fmt.Errorf("error checking division %s: %w", division.Nama, err)
			}
		} else {
			log.Printf("Division already exists: %s", division.Nama)
		}
	}
	
	return nil
}

// seedUsers creates demo users for all roles
func seedUsers(db *gorm.DB, hashedPassword string) error {
	log.Println("Seeding users...")
	
	users := []generated.User{
		// Super Admin
		{
			ID:        "a0000000-0000-0000-0000-000000000001",
			Username:  "superadmin",
			Nama:      "Super Administrator",
			Email:     stringPtr("superadmin@agrinova.com"),
			NoTelpon:  stringPtr("+62-812-0000-0001"),
			Role:      generated.UserRoleSuperAdmin,
			CompanyID: "01234567-89ab-cdef-0123-456789abcdef", // PT Agrinova Sawit Utama
			IsActive:  true,
			CreatedAt: time.Now(),
			UpdatedAt: time.Now(),
		},
		
		// Company Admin
		{
			ID:        "b0000000-0000-0000-0000-000000000001",
			Username:  "companyadmin",
			Nama:      "Company Administrator",
			Email:     stringPtr("companyadmin@agrinova.com"),
			NoTelpon:  stringPtr("+62-812-0000-0002"),
			Role:      generated.UserRoleCompanyAdmin,
			CompanyID: "01234567-89ab-cdef-0123-456789abcdef", // PT Agrinova Sawit Utama
			IsActive:  true,
			CreatedAt: time.Now(),
			UpdatedAt: time.Now(),
		},
		
		// Area Manager
		{
			ID:        "c0000000-0000-0000-0000-000000000001",
			Username:  "areamanager",
			Nama:      "Area Manager",
			Email:     stringPtr("areamanager@agrinova.com"),
			NoTelpon:  stringPtr("+62-812-0000-0003"),
			Role:      generated.UserRoleAreaManager,
			CompanyID: "01234567-89ab-cdef-0123-456789abcdef", // Primary company
			IsActive:  true,
			CreatedAt: time.Now(),
			UpdatedAt: time.Now(),
		},
		
		// Manager
		{
			ID:        "d0000000-0000-0000-0000-000000000001",
			Username:  "manager",
			Nama:      "Manager",
			Email:     stringPtr("manager@agrinova.com"),
			NoTelpon:  stringPtr("+62-812-0000-0004"),
			Role:      generated.UserRoleManager,
			CompanyID: "01234567-89ab-cdef-0123-456789abcdef",
			IsActive:  true,
			CreatedAt: time.Now(),
			UpdatedAt: time.Now(),
		},
		
		// Asisten
		{
			ID:        "e0000000-0000-0000-0000-000000000001",
			Username:  "asisten",
			Nama:      "Asisten",
			Email:     stringPtr("asisten@agrinova.com"),
			NoTelpon:  stringPtr("+62-812-0000-0005"),
			Role:      generated.UserRoleAsisten,
			CompanyID: "01234567-89ab-cdef-0123-456789abcdef",
			IsActive:  true,
			CreatedAt: time.Now(),
			UpdatedAt: time.Now(),
		},
		
		// Mandor
		{
			ID:        "f0000000-0000-0000-0000-000000000001",
			Username:  "mandor",
			Nama:      "Mandor",
			Email:     stringPtr("mandor@agrinova.com"),
			NoTelpon:  stringPtr("+62-812-0000-0006"),
			Role:      generated.UserRoleMandor,
			CompanyID: "01234567-89ab-cdef-0123-456789abcdef",
			IsActive:  true,
			CreatedAt: time.Now(),
			UpdatedAt: time.Now(),
		},
		
		// Satpam
		{
			ID:        "g0000000-0000-0000-0000-000000000001",
			Username:  "satpam",
			Nama:      "Satpam",
			Email:     stringPtr("satpam@agrinova.com"),
			NoTelpon:  stringPtr("+62-812-0000-0007"),
			Role:      generated.UserRoleSatpam,
			CompanyID: "01234567-89ab-cdef-0123-456789abcdef",
			IsActive:  true,
			CreatedAt: time.Now(),
			UpdatedAt: time.Now(),
		},
	}
	
	for _, user := range users {
		// Check if user exists
		var existingUser generated.User
		if err := db.First(&existingUser, "username = ?", user.Username).Error; err != nil {
			if err == gorm.ErrRecordNotFound {
				// Create a custom struct with password field
			userWithPassword := UserWithPassword{
				User:     user,
				Password: hashedPassword,
			}
				
				// Create user with password
				if err := db.Create(&userWithPassword).Error; err != nil {
					return fmt.Errorf("failed to create user %s: %w", user.Username, err)
				}
				
				log.Printf("Created user: %s (%s)", user.Username, user.Role)
			} else {
				return fmt.Errorf("error checking user %s: %w", user.Username, err)
			}
		} else {
			log.Printf("User already exists: %s", user.Username)
		}
	}
	
	return nil
}

// seedUserAssignments creates assignments for multi-assignment roles
func seedUserAssignments(db *gorm.DB) error {
	log.Println("Seeding user assignments...")
	
	// Area Manager assignments (multi-company)
	areaManagerCompanyAssignments := []generated.UserCompanyAssignment{
		{
			ID:        "h0000000-0000-0000-0000-000000000001",
			UserID:    "c0000000-0000-0000-0000-000000000001", // areamanager
			CompanyID: "01234567-89ab-cdef-0123-456789abcdef", // PT Agrinova Sawit Utama
			CreatedAt: time.Now(),
			UpdatedAt: time.Now(),
		},
		{
			ID:        "h0000000-0000-0000-0000-000000000002",
			UserID:    "c0000000-0000-0000-0000-000000000001", // areamanager
			CompanyID: "12345678-9abc-def0-1234-56789abcdef0", // PT Sawit Nusantara
			CreatedAt: time.Now(),
			UpdatedAt: time.Now(),
		},
	}
	
	// Manager assignments (multi-estate)
	managerEstateAssignments := []generated.UserEstateAssignment{
		// Manager - both estates of PT Agrinova
		{
			ID:       "i0000000-0000-0000-0000-000000000001",
			UserID:   "d0000000-0000-0000-0000-000000000001", // manager
			EstateID: "34567890-bcde-f012-3456-789abcdef012", // Estate Agrinova 1
			CreatedAt: time.Now(),
			UpdatedAt: time.Now(),
		},
		{
			ID:       "i0000000-0000-0000-0000-000000000002",
			UserID:   "d0000000-0000-0000-0000-000000000001", // manager
			EstateID: "45678901-cdef-0123-4567-89abcdef0123", // Estate Agrinova 2
			CreatedAt: time.Now(),
			UpdatedAt: time.Now(),
		},
	}
	
	// Asisten assignments (multi-division)
	assistenDivisionAssignments := []generated.UserDivisionAssignment{
		// Asisten - Divisi A and B
		{
			ID:         "j0000000-0000-0000-0000-000000000001",
			UserID:     "e0000000-0000-0000-0000-000000000001", // asisten
			DivisionID: "78901234-f012-3456-7890-bcdef0123456", // Divisi A
			CreatedAt:  time.Now(),
			UpdatedAt:  time.Now(),
		},
		{
			ID:         "j0000000-0000-0000-0000-000000000002",
			UserID:     "e0000000-0000-0000-0000-000000000001", // asisten
			DivisionID: "89012345-0123-4567-8901-cdef01234567", // Divisi B
			CreatedAt:  time.Now(),
			UpdatedAt:  time.Now(),
		},
	}
	
	// Mandor assignments (single division)
	mandorDivisionAssignments := []generated.UserDivisionAssignment{
		{
			ID:         "k0000000-0000-0000-0000-000000000001",
			UserID:     "f0000000-0000-0000-0000-000000000001", // mandor
			DivisionID: "78901234-f012-3456-7890-bcdef0123456", // Divisi A
			CreatedAt:  time.Now(),
			UpdatedAt:  time.Now(),
		},
	}
	
	// Create company assignments
	for _, assignment := range areaManagerCompanyAssignments {
		var existing generated.UserCompanyAssignment
		if err := db.First(&existing, "user_id = ? AND company_id = ?", assignment.UserID, assignment.CompanyID).Error; err != nil {
			if err == gorm.ErrRecordNotFound {
				if err := db.Create(&assignment).Error; err != nil {
					return fmt.Errorf("failed to create company assignment: %w", err)
				}
				log.Printf("Created company assignment: user %s -> company %s", assignment.UserID, assignment.CompanyID)
			} else {
				return fmt.Errorf("error checking company assignment: %w", err)
			}
		} else {
			log.Printf("Company assignment already exists: user %s -> company %s", assignment.UserID, assignment.CompanyID)
		}
	}
	
	// Create estate assignments
	for _, assignment := range managerEstateAssignments {
		var existing generated.UserEstateAssignment
		if err := db.First(&existing, "user_id = ? AND estate_id = ?", assignment.UserID, assignment.EstateID).Error; err != nil {
			if err == gorm.ErrRecordNotFound {
				if err := db.Create(&assignment).Error; err != nil {
					return fmt.Errorf("failed to create estate assignment: %w", err)
				}
				log.Printf("Created estate assignment: user %s -> estate %s", assignment.UserID, assignment.EstateID)
			} else {
				return fmt.Errorf("error checking estate assignment: %w", err)
			}
		} else {
			log.Printf("Estate assignment already exists: user %s -> estate %s", assignment.UserID, assignment.EstateID)
		}
	}
	
	// Create division assignments (both asisten and mandor)
	allDivisionAssignments := append(assistenDivisionAssignments, mandorDivisionAssignments...)
	for _, assignment := range allDivisionAssignments {
		var existing generated.UserDivisionAssignment
		if err := db.First(&existing, "user_id = ? AND division_id = ?", assignment.UserID, assignment.DivisionID).Error; err != nil {
			if err == gorm.ErrRecordNotFound {
				if err := db.Create(&assignment).Error; err != nil {
					return fmt.Errorf("failed to create division assignment: %w", err)
				}
				log.Printf("Created division assignment: user %s -> division %s", assignment.UserID, assignment.DivisionID)
			} else {
				return fmt.Errorf("error checking division assignment: %w", err)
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