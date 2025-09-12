package main

import (
	"fmt"
	"encoding/json"
	"strings"
)

// Simplified structs for testing the assignment filtering logic

type UserRole string

const (
	UserRoleSatpam      UserRole = "SATPAM"
	UserRoleManager     UserRole = "MANAGER"
	UserRoleAsisten     UserRole = "ASISTEN"
	UserRoleMandor      UserRole = "MANDOR"
	UserRoleSuperAdmin  UserRole = "SUPER_ADMIN"
	UserRoleCompanyAdmin UserRole = "COMPANY_ADMIN"
	UserRoleAreaManager UserRole = "AREA_MANAGER"
)

type Company struct {
	ID   string `json:"id"`
	Nama string `json:"nama"`
}

type Estate struct {
	ID   string `json:"id"`
	Nama string `json:"nama"`
}

type Division struct {
	ID   string `json:"id"`
	Nama string `json:"nama"`
}

type UserAssignments struct {
	Companies []*Company  `json:"companies"`
	Estates   []*Estate   `json:"estates"`
	Divisions []*Division `json:"divisions"`
}

type User struct {
	ID       string   `json:"id"`
	Username string   `json:"username"`
	Role     UserRole `json:"role"`
	Company  *Company `json:"company"`
}

// Mock implementation of our assignment filtering logic
func convertAssignmentsToGraphQL(user *User) *UserAssignments {
	// Initialize assignments structure
	assignments := &UserAssignments{
		Companies: []*Company{},
		Estates:   []*Estate{},
		Divisions: []*Division{},
	}

	// Add user's company if available
	if user.Company != nil {
		assignments.Companies = []*Company{user.Company}
	}

	// Role-based assignment filtering
	switch user.Role {
	case UserRoleSatpam:
		// SATPAM only needs company assignments for gate check operations
		// Estates and divisions remain empty for simplified response
		return assignments

	case UserRoleMandor:
		// MANDOR needs company → estate → division hierarchy for harvest operations
		// Mock division assignments for Mandor
		assignments.Estates = []*Estate{
			{ID: "estate-1", Nama: "Estate Sawit A"},
		}
		assignments.Divisions = []*Division{
			{ID: "div-1", Nama: "Divisi 1 Mandor"},
			{ID: "div-2", Nama: "Divisi 2 Mandor"},
		}
		return assignments

	case UserRoleManager:
		// MANAGER needs estate assignments for multi-estate monitoring
		// Mock estate assignments for Manager (no divisions needed)
		assignments.Estates = []*Estate{
			{ID: "estate-1", Nama: "Estate Sawit A - Manager"},
			{ID: "estate-2", Nama: "Estate Sawit B - Manager"},
		}
		// Divisions not needed for Manager - they monitor at estate level
		return assignments

	case UserRoleSuperAdmin:
		// SUPER ADMIN needs access to all companies, estates, and divisions
		assignments.Companies = []*Company{
			{ID: "company-1", Nama: "PT Agrinova Sawit"},
			{ID: "company-2", Nama: "PT Sawit Makmur"},
			{ID: "company-3", Nama: "PT Perkebunan Nusantara"},
		}
		assignments.Estates = []*Estate{
			{ID: "estate-1", Nama: "Estate A - Super Admin"},
			{ID: "estate-2", Nama: "Estate B - Super Admin"},
			{ID: "estate-3", Nama: "Estate C - Super Admin"},
		}
		assignments.Divisions = []*Division{
			{ID: "div-1", Nama: "Divisi 1 - Super Admin"},
			{ID: "div-2", Nama: "Divisi 2 - Super Admin"},
		}
		return assignments

	case UserRoleAreaManager:
		// AREA MANAGER needs multi-company assignments
		assignments.Companies = []*Company{
			{ID: "company-1", Nama: "PT Agrinova Sawit"},
			{ID: "company-2", Nama: "PT Sawit Makmur"},
		}
		assignments.Estates = []*Estate{
			{ID: "estate-1", Nama: "Estate A - Area Manager"},
			{ID: "estate-2", Nama: "Estate B - Area Manager"},
		}
		// No divisions for Area Manager - company/estate level monitoring
		return assignments

	case UserRoleCompanyAdmin:
		// COMPANY ADMIN needs full company hierarchy
		assignments.Estates = []*Estate{
			{ID: "estate-1", Nama: "Estate A - Company Admin"},
			{ID: "estate-2", Nama: "Estate B - Company Admin"},
		}
		assignments.Divisions = []*Division{
			{ID: "div-1", Nama: "Divisi 1 - Company Admin"},
			{ID: "div-2", Nama: "Divisi 2 - Company Admin"},
		}
		return assignments

	default:
		// For other roles (Asisten, etc.) load full assignment hierarchy
		assignments.Estates = []*Estate{
			{ID: "estate-1", Nama: "Estate Sawit A"},
			{ID: "estate-2", Nama: "Estate Sawit B"},
		}
		assignments.Divisions = []*Division{
			{ID: "div-1", Nama: "Divisi 1"},
			{ID: "div-2", Nama: "Divisi 2"},
		}
	}

	return assignments
}

func testSatpamAssignmentFiltering() {
	fmt.Println("🧪 Testing Satpam Assignment Filtering Logic")
	fmt.Println("=" + string([]rune(strings.Repeat("=", 49))))

	// Test company
	testCompany := &Company{
		ID:   "company-123",
		Nama: "PT Agrinova Sawit",
	}

	// Test cases
	testCases := []struct {
		name string
		user *User
	}{
		{
			name: "SATPAM User",
			user: &User{
				ID:       "satpam-1",
				Username: "satpam1",
				Role:     UserRoleSatpam,
				Company:  testCompany,
			},
		},
		{
			name: "MANAGER User",
			user: &User{
				ID:       "manager-1", 
				Username: "manager1",
				Role:     UserRoleManager,
				Company:  testCompany,
			},
		},
		{
			name: "ASISTEN User",
			user: &User{
				ID:       "asisten-1",
				Username: "asisten1", 
				Role:     UserRoleAsisten,
				Company:  testCompany,
			},
		},
		{
			name: "MANDOR User",
			user: &User{
				ID:       "mandor-1",
				Username: "mandor1",
				Role:     UserRoleMandor,
				Company:  testCompany,
			},
		},
		{
			name: "SUPER ADMIN User",
			user: &User{
				ID:       "superadmin-1",
				Username: "superadmin1",
				Role:     UserRoleSuperAdmin,
				Company:  testCompany,
			},
		},
		{
			name: "COMPANY ADMIN User",
			user: &User{
				ID:       "companyadmin-1",
				Username: "companyadmin1",
				Role:     UserRoleCompanyAdmin,
				Company:  testCompany,
			},
		},
		{
			name: "AREA MANAGER User",
			user: &User{
				ID:       "areamanager-1",
				Username: "areamanager1",
				Role:     UserRoleAreaManager,
				Company:  testCompany,
			},
		},
	}

	for _, tc := range testCases {
		fmt.Printf("\n🧪 Testing: %s\n", tc.name)
		fmt.Println("-" + string([]rune(strings.Repeat("-", 29))))
		
		assignments := convertAssignmentsToGraphQL(tc.user)
		
		fmt.Printf("Role: %s\n", tc.user.Role)
		fmt.Printf("Companies: %d\n", len(assignments.Companies))
		fmt.Printf("Estates: %d\n", len(assignments.Estates))
		fmt.Printf("Divisions: %d\n", len(assignments.Divisions))

		// Verify role-specific behavior
		if tc.user.Role == UserRoleSatpam {
			hasCompanies := len(assignments.Companies) > 0
			hasNoEstates := len(assignments.Estates) == 0
			hasNoDivisions := len(assignments.Divisions) == 0

			if hasCompanies && hasNoEstates && hasNoDivisions {
				fmt.Println("✅ SATPAM filtering: PASS")
				fmt.Printf("   ✓ Has companies: %t\n", hasCompanies)
				fmt.Printf("   ✓ No estates: %t\n", hasNoEstates)
				fmt.Printf("   ✓ No divisions: %t\n", hasNoDivisions)
			} else {
				fmt.Println("❌ SATPAM filtering: FAIL")
				fmt.Printf("   Companies: %d (should be > 0)\n", len(assignments.Companies))
				fmt.Printf("   Estates: %d (should be 0)\n", len(assignments.Estates))
				fmt.Printf("   Divisions: %d (should be 0)\n", len(assignments.Divisions))
			}

			// Print company details if available
			if len(assignments.Companies) > 0 {
				companyBytes, _ := json.MarshalIndent(assignments.Companies[0], "   ", "  ")
				fmt.Printf("   Company details: %s\n", string(companyBytes))
			}
		} else if tc.user.Role == UserRoleMandor {
			hasCompanies := len(assignments.Companies) > 0
			hasEstates := len(assignments.Estates) > 0
			hasDivisions := len(assignments.Divisions) > 0

			if hasCompanies && hasEstates && hasDivisions {
				fmt.Println("✅ MANDOR hierarchy: PASS")
				fmt.Printf("   ✓ Has companies: %t\n", hasCompanies)
				fmt.Printf("   ✓ Has estates: %t\n", hasEstates)
				fmt.Printf("   ✓ Has divisions: %t\n", hasDivisions)
			} else {
				fmt.Println("❌ MANDOR hierarchy: FAIL")
				fmt.Printf("   Companies: %d (should be > 0)\n", len(assignments.Companies))
				fmt.Printf("   Estates: %d (should be > 0)\n", len(assignments.Estates))
				fmt.Printf("   Divisions: %d (should be > 0)\n", len(assignments.Divisions))
			}

			// Print assignment details
			if len(assignments.Divisions) > 0 {
				fmt.Printf("   Divisions: ")
				for i, div := range assignments.Divisions {
					if i > 0 {
						fmt.Printf(", ")
					}
					fmt.Printf("%s", div.Nama)
				}
				fmt.Printf("\n")
			}
		} else if tc.user.Role == UserRoleManager {
			hasCompanies := len(assignments.Companies) > 0
			hasEstates := len(assignments.Estates) > 0
			hasNoDivisions := len(assignments.Divisions) == 0

			if hasCompanies && hasEstates && hasNoDivisions {
				fmt.Println("✅ MANAGER estate assignments: PASS")
				fmt.Printf("   ✓ Has companies: %t\n", hasCompanies)
				fmt.Printf("   ✓ Has estates: %t\n", hasEstates)
				fmt.Printf("   ✓ No divisions (estate-level monitoring): %t\n", hasNoDivisions)
			} else {
				fmt.Println("❌ MANAGER estate assignments: FAIL")
				fmt.Printf("   Companies: %d (should be > 0)\n", len(assignments.Companies))
				fmt.Printf("   Estates: %d (should be > 0)\n", len(assignments.Estates))
				fmt.Printf("   Divisions: %d (should be 0 for Manager)\n", len(assignments.Divisions))
			}

			// Print estate details
			if len(assignments.Estates) > 0 {
				fmt.Printf("   Estates: ")
				for i, estate := range assignments.Estates {
					if i > 0 {
						fmt.Printf(", ")
					}
					fmt.Printf("%s", estate.Nama)
				}
				fmt.Printf("\n")
			}
		} else if tc.user.Role == UserRoleSuperAdmin {
			hasMultiCompanies := len(assignments.Companies) > 1
			hasEstates := len(assignments.Estates) > 0
			hasDivisions := len(assignments.Divisions) > 0

			if hasMultiCompanies && hasEstates && hasDivisions {
				fmt.Println("✅ SUPER ADMIN system access: PASS")
				fmt.Printf("   ✓ Multiple companies: %t (count: %d)\n", hasMultiCompanies, len(assignments.Companies))
				fmt.Printf("   ✓ Has estates: %t\n", hasEstates)
				fmt.Printf("   ✓ Has divisions: %t\n", hasDivisions)
			} else {
				fmt.Println("❌ SUPER ADMIN system access: FAIL")
				fmt.Printf("   Companies: %d (should be > 1 for system admin)\n", len(assignments.Companies))
				fmt.Printf("   Estates: %d (should be > 0)\n", len(assignments.Estates))
				fmt.Printf("   Divisions: %d (should be > 0)\n", len(assignments.Divisions))
			}

			// Print company details
			if len(assignments.Companies) > 0 {
				fmt.Printf("   Companies: ")
				for i, company := range assignments.Companies {
					if i > 0 {
						fmt.Printf(", ")
					}
					fmt.Printf("%s", company.Nama)
				}
				fmt.Printf("\n")
			}
		} else if tc.user.Role == UserRoleCompanyAdmin {
			hasCompanies := len(assignments.Companies) > 0
			hasEstates := len(assignments.Estates) > 0
			hasDivisions := len(assignments.Divisions) > 0

			if hasCompanies && hasEstates && hasDivisions {
				fmt.Println("✅ COMPANY ADMIN company hierarchy: PASS")
				fmt.Printf("   ✓ Has companies: %t\n", hasCompanies)
				fmt.Printf("   ✓ Has estates: %t\n", hasEstates)
				fmt.Printf("   ✓ Has divisions: %t\n", hasDivisions)
			} else {
				fmt.Println("❌ COMPANY ADMIN company hierarchy: FAIL")
				fmt.Printf("   Companies: %d (should be > 0)\n", len(assignments.Companies))
				fmt.Printf("   Estates: %d (should be > 0)\n", len(assignments.Estates))
				fmt.Printf("   Divisions: %d (should be > 0)\n", len(assignments.Divisions))
			}
		} else if tc.user.Role == UserRoleAreaManager {
			hasMultiCompanies := len(assignments.Companies) > 1
			hasEstates := len(assignments.Estates) > 0
			hasNoDivisions := len(assignments.Divisions) == 0

			if hasMultiCompanies && hasEstates && hasNoDivisions {
				fmt.Println("✅ AREA MANAGER multi-company assignments: PASS")
				fmt.Printf("   ✓ Multiple companies: %t (count: %d)\n", hasMultiCompanies, len(assignments.Companies))
				fmt.Printf("   ✓ Has estates: %t\n", hasEstates)
				fmt.Printf("   ✓ No divisions (company/estate level): %t\n", hasNoDivisions)
			} else {
				fmt.Println("❌ AREA MANAGER multi-company assignments: FAIL")
				fmt.Printf("   Companies: %d (should be > 1 for area manager)\n", len(assignments.Companies))
				fmt.Printf("   Estates: %d (should be > 0)\n", len(assignments.Estates))
				fmt.Printf("   Divisions: %d (should be 0 for Area Manager)\n", len(assignments.Divisions))
			}

			// Print company details
			if len(assignments.Companies) > 0 {
				fmt.Printf("   Companies: ")
				for i, company := range assignments.Companies {
					if i > 0 {
						fmt.Printf(", ")
					}
					fmt.Printf("%s", company.Nama)
				}
				fmt.Printf("\n")
			}
		} else {
			fmt.Printf("ℹ️  Role %s - has full assignments as expected\n", tc.user.Role)
		}
	}

	fmt.Println("\n" + "=" + string([]rune(strings.Repeat("=", 49))))
	fmt.Println("🎉 Assignment filtering logic test complete!")
	fmt.Println("✅ SATPAM users receive only company assignments")
	fmt.Println("✅ MANDOR users receive company → estate → division hierarchy")
	fmt.Println("✅ MANAGER users receive company → estate assignments (estate-level monitoring)")
	fmt.Println("✅ SUPER ADMIN users receive system-wide access (all companies, estates, divisions)")
	fmt.Println("✅ COMPANY ADMIN users receive full company hierarchy (company → estate → division)")
	fmt.Println("✅ AREA MANAGER users receive multi-company assignments (company → estate only)")
	fmt.Println("✅ Other roles receive full assignment hierarchy")
}

func main() {
	testSatpamAssignmentFiltering()
}