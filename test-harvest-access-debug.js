/**
 * Debug script to test current harvest records access control
 */

const fetch = require('node-fetch');

async function main() {
    console.log("=== HARVEST ACCESS CONTROL DEBUG ===\n");

    // Test login first to get session cookies
    console.log("1. Testing webLogin mutation...");
    const loginResponse = await fetch('http://localhost:8080/graphql', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({
            query: `
                mutation webLogin($input: WebLoginInput!) {
                    webLogin(input: $input) {
                        success
                        user {
                            id
                            username
                            role
                        }
                        sessionId
                    }
                }
            `,
            variables: {
                input: {
                    identifier: "mandor",
                    password: "demo123"
                }
            }
        })
    });

    const loginData = await loginResponse.json();
    console.log("Login response:", JSON.stringify(loginData, null, 2));

    if (loginData.errors) {
        console.error("Login failed:", loginData.errors);
        return;
    }

    // Extract cookies from login response
    const cookies = loginResponse.headers.get('set-cookie');
    console.log("\nCookies set:", cookies);

    // Test harvestRecords query with authentication
    console.log("\n2. Testing harvestRecords query...");
    const harvestResponse = await fetch('http://localhost:8080/graphql', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Cookie': cookies || ''
        },
        body: JSON.stringify({
            query: `
                query harvestRecords {
                    harvestRecords {
                        id
                        tanggal
                        mandorId
                        blockId
                        karyawan
                        beratTbs
                        jumlahJanjang
                        status
                        mandor {
                            id
                            username
                        }
                        block {
                            id
                            nama
                            division {
                                id
                                nama
                                estate {
                                    id
                                    nama
                                }
                            }
                        }
                    }
                }
            `
        })
    });

    const harvestData = await harvestResponse.json();
    console.log("Harvest response:", JSON.stringify(harvestData, null, 2));

    if (harvestData.errors) {
        console.error("\n❌ HARVEST QUERY FAILED:");
        harvestData.errors.forEach((error, index) => {
            console.error(`Error ${index + 1}:`, error.message);
            console.error("Path:", error.path);
        });
    } else {
        console.log("\n✅ HARVEST QUERY SUCCESSFUL");
        console.log("Records returned:", harvestData.data.harvestRecords.length);
    }

    // Test simple harvestRecords query without problematic fields
    console.log("\n3. Testing simplified harvestRecords query (no block.division)...");
    const simpleHarvestResponse = await fetch('http://localhost:8080/graphql', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Cookie': cookies || ''
        },
        body: JSON.stringify({
            query: `
                query harvestRecords {
                    harvestRecords {
                        id
                        tanggal
                        mandorId
                        blockId
                        karyawan
                        beratTbs
                        jumlahJanjang
                        status
                        mandor {
                            id
                            username
                        }
                        block {
                            id
                            nama
                        }
                    }
                }
            `
        })
    });

    const simpleHarvestData = await simpleHarvestResponse.json();
    console.log("Simple harvest response:", JSON.stringify(simpleHarvestData, null, 2));

    if (simpleHarvestData.errors) {
        console.error("\n❌ SIMPLE HARVEST QUERY FAILED:");
        simpleHarvestData.errors.forEach((error, index) => {
            console.error(`Error ${index + 1}:`, error.message);
            console.error("Path:", error.path);
        });
    } else {
        console.log("\n✅ SIMPLE HARVEST QUERY SUCCESSFUL");
        console.log("Records returned:", simpleHarvestData.data.harvestRecords.length);
    }
}

main().catch(console.error);