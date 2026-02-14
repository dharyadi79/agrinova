
package main

import (
    "database/sql"
    "fmt"
    "log"
    "time"

    _ "github.com/lib/pq"
)

func main() {
    // Database connection
    db, err := sql.Open("postgres", "host=localhost port=5432 user=agrinova password=itBOSS dbname=agrinova_go sslmode=disable")
    if err != nil {
        log.Fatal("Failed to connect to database:", err)
    }
    defer db.Close()

    // Check if connection works
    if err := db.Ping(); err != nil {
        log.Fatal("Failed to ping database:", err)
    }

    fmt.Println("✅ Connected to database")

    // Insert Mandor estate assignment
    estateQuery := `INSERT INTO user_estate_assignments (id, user_id, estate_id, is_active, assigned_by, assigned_at, created_at, updated_at)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`

    _, err = db.Exec(estateQuery,
        "a0000000-0000-0000-0000-000000000004", // ID
        "f0000000-0000-0000-0000-000000000001", // Mandor user ID
        "34567890-bcde-f012-3456-789abcdef012", // Estate Agrinova 1 ID
        true,                                   // is_active
        "a0000000-0000-0000-0000-000000000001", // Super Admin assigned
        time.Now(),                             // assigned_at
        time.Now(),                             // created_at
        time.Now(),                             // updated_at
    )

    if err != nil {
        log.Printf("Failed to insert estate assignment: %v", err)
    } else {
        fmt.Println("✅ Mandor estate assignment created")
    }

    // Insert Mandor division assignment
    divisionQuery := `INSERT INTO user_division_assignments (id, user_id, division_id, is_active, assigned_by, assigned_at, created_at, updated_at)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`

    _, err = db.Exec(divisionQuery,
        "b0000000-0000-0000-0000-000000000001", // ID
        "f0000000-0000-0000-0000-000000000001", // Mandor user ID
        "78901234-f012-3456-7890-bcdef0123456", // Divisi A ID
        true,                                   // is_active
        "a0000000-0000-0000-0000-000000000001", // Super Admin assigned
        time.Now(),                             // assigned_at
        time.Now(),                             // created_at
        time.Now(),                             // updated_at
    )

    if err != nil {
        log.Printf("Failed to insert division assignment: %v", err)
    } else {
        fmt.Println("✅ Mandor division assignment created")
    }

    // Insert Asisten estate assignment
    _, err = db.Exec(estateQuery,
        "a0000000-0000-0000-0000-000000000003", // ID
        "e0000000-0000-0000-0000-000000000001", // Asisten user ID
        "34567890-bcde-f012-3456-789abcdef012", // Estate Agrinova 1 ID
        true,                                   // is_active
        "a0000000-0000-0000-0000-000000000001", // Super Admin assigned
        time.Now(),                             // assigned_at
        time.Now(),                             // created_at
        time.Now(),                             // updated_at
    )

    if err != nil {
        log.Printf("Failed to insert Asisten estate assignment: %v", err)
    } else {
        fmt.Println("✅ Asisten estate assignment created")
    }

    // Insert Asisten division assignments
    divisionAssignments := []struct {
        id         string
        userId     string
        divisionId string
    }{
        {"c0000000-0000-0000-0000-000000000001", "e0000000-0000-0000-0000-000000000001", "78901234-f012-3456-7890-bcdef0123456"}, // Divisi A
        {"c0000000-0000-0000-0000-000000000002", "e0000000-0000-0000-0000-000000000001", "89012345-0123-4567-8901-cdef01234567"}, // Divisi B
    }

    for _, assignment := range divisionAssignments {
        _, err = db.Exec(divisionQuery,
            assignment.id,
            assignment.userId,
            assignment.divisionId,
            true,                                   // is_active
            "a0000000-0000-0000-0000-000000000001", // Super Admin assigned
            time.Now(),                             // assigned_at
            time.Now(),                             // created_at
            time.Now(),                             // updated_at
        )

        if err != nil {
            log.Printf("Failed to insert Asisten division assignment %s: %v", assignment.divisionId, err)
        } else {
            fmt.Printf("✅ Asisten division assignment created for %s\n", assignment.divisionId)
        }
    }

    fmt.Println("\n🎉 User assignments created successfully!")

    // Verify the assignments were created
    fmt.Println("\n=== Verifying Assignments ===")

    var mandorAssignments int
    err = db.QueryRow("SELECT COUNT(*) FROM user_estate_assignments WHERE user_id = 'f0000000-0000-0000-0000-000000000001'").Scan(&mandorAssignments)
    if err != nil {
        log.Printf("Failed to verify Mandor assignments: %v", err)
    } else {
        fmt.Printf("Mandor estate assignments: %d\n", mandorAssignments)
    }

    var asistenAssignments int
    err = db.QueryRow("SELECT COUNT(*) FROM user_division_assignments WHERE user_id = 'e0000000-0000-0000-0000-000000000001'").Scan(&asistenAssignments)
    if err != nil {
        log.Printf("Failed to verify Asisten assignments: %v", err)
    } else {
        fmt.Printf("Asisten division assignments: %d\n", asistenAssignments)
    }
}
