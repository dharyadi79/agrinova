// Script to fix missing user assignments for Mandor role
const fetch = require('node-fetch');

const API_URL = 'http://localhost:8080/graphql';

// Cookie store for authentication
let cookieStore = '';

function fetchWithCookies(url, options = {}) {
    const headers = {
        ...options.headers,
        'Cookie': cookieStore,
        'Content-Type': 'application/json',
    };

    return fetch(url, {
        ...options,
        headers,
    }).then(response => {
        const setCookieHeader = response.headers.get('set-cookie');
        if (setCookieHeader) {
            cookieStore += setCookieHeader.split(';')[0] + '; ';
        }
        return response;
    });
}

// Login as super admin to create assignments
async function loginAsSuperAdmin() {
    console.log('=== Logging in as Super Admin ===');
    try {
        const response = await fetchWithCookies(API_URL, {
            method: 'POST',
            body: JSON.stringify({
                query: `mutation {
                    webLogin(input: {
                        identifier: "superadmin"
                        password: "demo123"
                    }) {
                        success
                        user {
                            id
                            username
                            role
                        }
                        message
                    }
                }`
            })
        });

        const result = await response.json();
        if (result.data?.webLogin?.success) {
            console.log('✅ Super Admin login successful');
            return true;
        } else {
            console.log('❌ Super Admin login failed:', result.errors);
            return false;
        }
    } catch (error) {
        console.error('Super Admin login error:', error.message);
        return false;
    }
}

// Function to directly execute SQL via Go script or manual approach
async function createAssignments() {
    console.log('\n=== Creating User Assignments ===');

    try {
        // We'll create a direct Go script to insert the missing assignments
        console.log('Creating Go script to add user assignments...');

        const goScript = `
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
    db, err := sql.Open("postgres", "host=localhost port=5432 user=postgres password=postgres dbname=agrinova_go sslmode=disable")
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
    estateQuery := \`INSERT INTO user_estate_assignments (id, user_id, estate_id, is_active, assigned_by, assigned_at, created_at, updated_at)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
        ON CONFLICT (user_id, estate_id) DO NOTHING\`

    _, err = db.Exec(estateQuery,
        "i0000000-0000-0000-0000-000000000004", // ID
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
    divisionQuery := \`INSERT INTO user_division_assignments (id, user_id, division_id, is_active, assigned_by, assigned_at, created_at, updated_at)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
        ON CONFLICT (user_id, division_id) DO NOTHING\`

    _, err = db.Exec(divisionQuery,
        "k0000000-0000-0000-0000-000000000001", // ID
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
        "i0000000-0000-0000-0000-000000000003", // ID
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
        {"j0000000-0000-0000-0000-000000000001", "e0000000-0000-0000-0000-000000000001", "78901234-f012-3456-7890-bcdef0123456"}, // Divisi A
        {"j0000000-0000-0000-0000-000000000002", "e0000000-0000-0000-0000-000000000001", "89012345-0123-4567-8901-cdef01234567"}, // Divisi B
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
            fmt.Printf("✅ Asisten division assignment created for %s\\n", assignment.divisionId)
        }
    }

    fmt.Println("\\n🎉 User assignments created successfully!")

    // Verify the assignments were created
    fmt.Println("\\n=== Verifying Assignments ===")

    var mandorAssignments int
    err = db.QueryRow("SELECT COUNT(*) FROM user_estate_assignments WHERE user_id = 'f0000000-0000-0000-0000-000000000001'").Scan(&mandorAssignments)
    if err != nil {
        log.Printf("Failed to verify Mandor assignments: %v", err)
    } else {
        fmt.Printf("Mandor estate assignments: %d\\n", mandorAssignments)
    }

    var asistenAssignments int
    err = db.QueryRow("SELECT COUNT(*) FROM user_division_assignments WHERE user_id = 'e0000000-0000-0000-0000-000000000001'").Scan(&asistenAssignments)
    if err != nil {
        log.Printf("Failed to verify Asisten assignments: %v", err)
    } else {
        fmt.Printf("Asisten division assignments: %d\\n", asistenAssignments)
    }
}
`;

        // Write the Go script to a file
        const fs = require('fs');
        fs.writeFileSync('fix-assignments.go', goScript);

        console.log('✅ Go script created: fix-assignments.go');
        console.log('\n📝 To fix the assignments, run:');
        console.log('cd /mnt/e/agrinova/apps/golang');
        console.log('go run ../../fix-assignments.go');

        return true;

    } catch (error) {
        console.error('Failed to create assignments script:', error.message);
        return false;
    }
}

// Alternative: Test if we can access some data without assignments
async function testMinimalAccess() {
    console.log('\n=== Testing Minimal Access ===');

    // Login as Mandor again to fresh cookies
    try {
        const response = await fetchWithCookies(API_URL, {
            method: 'POST',
            body: JSON.stringify({
                query: `mutation {
                    webLogin(input: {
                        identifier: "mandor"
                        password: "demo123"
                    }) {
                        success
                        user {
                            id
                            username
                            role
                        }
                    }
                }`
            })
        });

        const result = await response.json();
        if (result.data?.webLogin?.success) {
            console.log('✅ Mandor re-login successful');
        }
    } catch (error) {
        console.error('Mandor re-login failed:', error.message);
    }

    // Test myAssignments query (if available)
    try {
        const response = await fetchWithCookies(API_URL, {
            method: 'POST',
            body: JSON.stringify({
                query: `query {
                    myAssignments {
                        divisions {
                            id
                            nama
                            kode
                            estate {
                                id
                                nama
                            }
                        }
                        estates {
                            id
                            nama
                        }
                        companies {
                            id
                            nama
                        }
                    }
                }`
            })
        });

        const result = await response.json();
        console.log('My Assignments Status:', response.status);

        if (result.data?.myAssignments) {
            console.log('✅ My Assignments found:');
            console.log('  Divisions:', result.data.myAssignments.divisions?.length || 0);
            console.log('  Estates:', result.data.myAssignments.estates?.length || 0);
            console.log('  Companies:', result.data.myAssignments.companies?.length || 0);
        } else {
            console.log('❌ My Assignments query failed:', result.errors);
        }
    } catch (error) {
        console.error('My Assignments query error:', error.message);
    }
}

// Main function
async function main() {
    console.log('🔧 Fixing Mandor User Assignments\n');

    // Test current state
    await testMinimalAccess();

    // Create the fix script
    const scriptCreated = await createAssignments();

    if (scriptCreated) {
        console.log('\n🎯 Next Steps:');
        console.log('1. Run the Go script to create missing assignments');
        console.log('2. Test the frontend again');
        console.log('3. The harvest dashboard should work properly');
    }
}

main().catch(console.error);