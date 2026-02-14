package main

import (
	"log"

	"agrinovagraphql/server/pkg/config"

	"gorm.io/driver/postgres"
	"gorm.io/gorm"
)

func main() {
	// Load configuration
	cfg, err := config.Load()
	if err != nil {
		log.Fatalf("Failed to load configuration: %v", err)
	}

	// Connect to database
	db, err := gorm.Open(postgres.Open(cfg.Database.DSN()), &gorm.Config{})
	if err != nil {
		log.Fatalf("Failed to connect to database: %v", err)
	}

	// List all employees
	type Employee struct {
		ID   string
		Name string
		Nik  string // map from nik column
	}
	var employees []Employee
	if err := db.Table("employees").Find(&employees).Error; err != nil {
		log.Printf("Error listing employees: %v", err)
	} else {
		log.Printf("Total employees in table: %d", len(employees))
		for _, e := range employees {
			log.Printf(" - %s (%s)", e.Name, e.Nik)
		}
	}

	// List all blocks
	type Block struct {
		ID        string
		Name      string
		KodeBlok  string `gorm:"column:kode_blok"`
		BlockCode string `gorm:"column:block_code"`
	}
	var blocks []Block
	// Check if kode_blok exists
	if err := db.Table("blocks").Select("id, name, kode_blok").Find(&blocks).Error; err != nil {
		log.Printf("kode_blok query failed: %v", err)
		// Try block_code
		if err := db.Table("blocks").Select("id, name, block_code").Find(&blocks).Error; err != nil {
			log.Printf("block_code query failed: %v", err)
		} else {
			log.Printf("Found blocks using block_code:")
		}
	} else {
		log.Printf("Found blocks using kode_blok:")
	}

	for _, b := range blocks {
		code := b.KodeBlok
		if code == "" {
			code = b.BlockCode
		}
		log.Printf(" - %s (Code: %s)", b.Name, code)
	}
}
