import { PrismaClient, UserRole, EmployeeType, PanenStatus, Ripeness, Quality, SyncStatus } from '@prisma/client'
import * as bcrypt from 'bcrypt'
import * as dotenv from 'dotenv'
import * as path from 'path'

// Load environment variables from the API .env file
dotenv.config({ path: path.resolve(__dirname, '../../apps/api/.env') })

const prisma = new PrismaClient()

async function main() {
  console.log('🌱 Starting standardized database seed for Agrinova Palm Oil Management System...')

  // Clean existing data (in reverse order of dependencies)
  console.log('🗑️ Cleaning existing data...')
  
  try {
    // Clean relationship tables first
    await prisma.tBS.deleteMany()
    await prisma.panenEmployee.deleteMany() 
    await prisma.panen.deleteMany()
    await prisma.employee.deleteMany()
    
    // Clean user relationships
    await prisma.areaManagerCompany.deleteMany()
    await prisma.companyAdmin.deleteMany()
    await prisma.estateAssignment.deleteMany()
    await prisma.divisiAssignment.deleteMany()
    await prisma.userEstate.deleteMany()
    await prisma.userDivisi.deleteMany()
    
    // Clean auth-related tables
    await prisma.refreshToken.deleteMany()
    await prisma.userSession.deleteMany()
    await prisma.loginAttempt.deleteMany()
    await prisma.securityEvent.deleteMany()
    await prisma.auditLog.deleteMany()
    await prisma.userActivityLog.deleteMany()
    
    // Clean users
    await prisma.user.deleteMany()
    
    // Clean organizational structure  
    await prisma.block.deleteMany()
    await prisma.divisi.deleteMany()
    await prisma.estate.deleteMany()
    await prisma.company.deleteMany()
    
    // Clean logs
    await prisma.syncLog.deleteMany()
    await prisma.notification.deleteMany()
    
  } catch (error) {
    console.warn('Some cleanup operations failed (expected for new database):', error instanceof Error ? error.message : 'Unknown error')
  }

  // ================================
  // CREATE COMPANIES (Standardized)
  // ================================
  console.log('🏢 Creating standardized companies...')
  
  const companies = await Promise.all([
    prisma.company.create({
      data: {
        code: 'AGR001',
        name: 'PT Agrinova Sentosa',
        description: 'Perusahaan perkebunan kelapa sawit terdepan di Indonesia',
        isActive: true,
        createdBy: 'system-seed',
        syncStatus: SyncStatus.SYNCED,
        syncedAt: new Date()
      }
    }),
    prisma.company.create({
      data: {
        code: 'SM001', 
        name: 'PT Sawit Makmur',
        description: 'Perusahaan perkebunan kelapa sawit dengan fokus sustainability',
        isActive: true,
        createdBy: 'system-seed',
        syncStatus: SyncStatus.SYNCED,
        syncedAt: new Date()
      }
    }),
    prisma.company.create({
      data: {
        code: 'PJ001',
        name: 'PT Palm Jaya',
        description: 'Perusahaan perkebunan kelapa sawit dengan teknologi modern',
        isActive: true,
        createdBy: 'system-seed',
        syncStatus: SyncStatus.SYNCED,
        syncedAt: new Date()
      }
    })
  ])

  const [agrinova, sawitMakmur, palmJaya] = companies
  
  console.log(`✅ Created companies:
  - ${agrinova.name} (${agrinova.code})
  - ${sawitMakmur.name} (${sawitMakmur.code}) 
  - ${palmJaya.name} (${palmJaya.code})`)

  // ================================
  // CREATE ESTATES (Aligned with mock data)
  // ================================
  console.log('🏞️ Creating estates...')

  const estates = await Promise.all([
    // PT Agrinova Sentosa Estates
    prisma.estate.create({
      data: {
        companyId: agrinova.id,
        code: 'AGR01',
        name: 'Sawit Jaya',
        description: 'Estate utama PT Agrinova Sentosa dengan luas 8000 hektar',
        location: 'Sumatera Utara, Indonesia',
        area: 8000,
        isActive: true,
        createdBy: 'system-seed',
        syncStatus: SyncStatus.SYNCED,
        syncedAt: new Date()
      }
    }),
    prisma.estate.create({
      data: {
        companyId: agrinova.id,
        code: 'AGR02',
        name: 'Sawit Indah',
        description: 'Estate kedua PT Agrinova Sentosa dengan luas 6500 hektar',
        location: 'Sumatera Selatan, Indonesia',
        area: 6500,
        isActive: true,
        createdBy: 'system-seed',
        syncStatus: SyncStatus.SYNCED,
        syncedAt: new Date()
      }
    }),
    prisma.estate.create({
      data: {
        companyId: agrinova.id,
        code: 'AGR03',
        name: 'Perkebunan Utara',
        description: 'Estate ketiga PT Agrinova Sentosa di wilayah utara',
        location: 'Aceh, Indonesia',
        area: 5200,
        isActive: true,
        createdBy: 'system-seed',
        syncStatus: SyncStatus.SYNCED,
        syncedAt: new Date()
      }
    }),
    // PT Sawit Makmur Estates
    prisma.estate.create({
      data: {
        companyId: sawitMakmur.id,
        code: 'SM01',
        name: 'Makmur Estate',
        description: 'Estate utama PT Sawit Makmur dengan produktivitas tinggi',
        location: 'Riau, Indonesia',
        area: 5500,
        isActive: true,
        createdBy: 'system-seed',
        syncStatus: SyncStatus.SYNCED,
        syncedAt: new Date()
      }
    }),
    prisma.estate.create({
      data: {
        companyId: sawitMakmur.id,
        code: 'SM02',
        name: 'Sukses Estate',
        description: 'Estate kedua PT Sawit Makmur di kawasan strategis',
        location: 'Jambi, Indonesia',
        area: 4800,
        isActive: true,
        createdBy: 'system-seed',
        syncStatus: SyncStatus.SYNCED,
        syncedAt: new Date()
      }
    }),
    // PT Palm Jaya Estates
    prisma.estate.create({
      data: {
        companyId: palmJaya.id,
        code: 'PJ01',
        name: 'Palm Central',
        description: 'Estate unggulan PT Palm Jaya dengan teknologi modern',
        location: 'Kalimantan Tengah, Indonesia',
        area: 7200,
        isActive: true,
        createdBy: 'system-seed',
        syncStatus: SyncStatus.SYNCED,
        syncedAt: new Date()
      }
    }),
    prisma.estate.create({
      data: {
        companyId: palmJaya.id,
        code: 'PJ02',
        name: 'Palm Timur',
        description: 'Estate ekspansi PT Palm Jaya dengan potensi besar',
        location: 'Kalimantan Timur, Indonesia',
        area: 5900,
        isActive: true,
        createdBy: 'system-seed',
        syncStatus: SyncStatus.SYNCED,
        syncedAt: new Date()
      }
    })
  ])

  const [sawitJaya, sawitIndah, perkebunanUtara, makmurEstate, suksesEstate, palmCentral, palmTimur] = estates

  console.log(`✅ Created ${estates.length} estates`)

  // ================================
  // CREATE DIVISIONS (Aligned with mock data)
  // ================================
  console.log('🏭 Creating divisions...')

  const divisions = await Promise.all([
    // PT Agrinova Sentosa - Sawit Jaya Estate Divisions
    prisma.divisi.create({
      data: {
        estateId: sawitJaya.id,
        code: 'DIV-A',
        name: 'Divisi A',
        description: 'Divisi utama Estate Sawit Jaya',
        area: 3200,
        isActive: true,
        createdBy: 'system-seed',
        syncStatus: SyncStatus.SYNCED,
        syncedAt: new Date()
      }
    }),
    prisma.divisi.create({
      data: {
        estateId: sawitJaya.id,
        code: 'DIV-B',
        name: 'Divisi B',
        description: 'Divisi kedua Estate Sawit Jaya',
        area: 2800,
        isActive: true,
        createdBy: 'system-seed',
        syncStatus: SyncStatus.SYNCED,
        syncedAt: new Date()
      }
    }),
    prisma.divisi.create({
      data: {
        estateId: sawitJaya.id,
        code: 'DIV-C',
        name: 'Divisi C',
        description: 'Divisi ketiga Estate Sawit Jaya',
        area: 2000,
        isActive: true,
        createdBy: 'system-seed',
        syncStatus: SyncStatus.SYNCED,
        syncedAt: new Date()
      }
    }),
    // PT Agrinova Sentosa - Sawit Indah Estate Divisions
    prisma.divisi.create({
      data: {
        estateId: sawitIndah.id,
        code: 'DIV-A',
        name: 'Divisi A',
        description: 'Divisi utama Estate Sawit Indah',
        area: 3250,
        isActive: true,
        createdBy: 'system-seed',
        syncStatus: SyncStatus.SYNCED,
        syncedAt: new Date()
      }
    }),
    prisma.divisi.create({
      data: {
        estateId: sawitIndah.id,
        code: 'DIV-B',
        name: 'Divisi B',
        description: 'Divisi kedua Estate Sawit Indah',
        area: 3250,
        isActive: true,
        createdBy: 'system-seed',
        syncStatus: SyncStatus.SYNCED,
        syncedAt: new Date()
      }
    }),
    // PT Agrinova Sentosa - Perkebunan Utara Estate Divisions
    prisma.divisi.create({
      data: {
        estateId: perkebunanUtara.id,
        code: 'DIV-A',
        name: 'Divisi A',
        description: 'Divisi strategis Estate Perkebunan Utara',
        area: 2600,
        isActive: true,
        createdBy: 'system-seed',
        syncStatus: SyncStatus.SYNCED,
        syncedAt: new Date()
      }
    }),
    // PT Sawit Makmur - Makmur Estate Divisions
    prisma.divisi.create({
      data: {
        estateId: makmurEstate.id,
        code: 'DIV-1',
        name: 'Divisi 1',
        description: 'Divisi teknologi Estate Makmur',
        area: 2750,
        isActive: true,
        createdBy: 'system-seed',
        syncStatus: SyncStatus.SYNCED,
        syncedAt: new Date()
      }
    }),
    prisma.divisi.create({
      data: {
        estateId: makmurEstate.id,
        code: 'DIV-2',
        name: 'Divisi 2',
        description: 'Divisi inovasi Estate Makmur',
        area: 2750,
        isActive: true,
        createdBy: 'system-seed',
        syncStatus: SyncStatus.SYNCED,
        syncedAt: new Date()
      }
    }),
    // PT Sawit Makmur - Sukses Estate Divisions
    prisma.divisi.create({
      data: {
        estateId: suksesEstate.id,
        code: 'DIV-1',
        name: 'Divisi 1',
        description: 'Divisi utama Estate Sukses',
        area: 2400,
        isActive: true,
        createdBy: 'system-seed',
        syncStatus: SyncStatus.SYNCED,
        syncedAt: new Date()
      }
    }),
    // PT Palm Jaya - Palm Central Estate Divisions
    prisma.divisi.create({
      data: {
        estateId: palmCentral.id,
        code: 'NORTH',
        name: 'North Division',
        description: 'Divisi utara Estate Palm Central',
        area: 3600,
        isActive: true,
        createdBy: 'system-seed',
        syncStatus: SyncStatus.SYNCED,
        syncedAt: new Date()
      }
    }),
    prisma.divisi.create({
      data: {
        estateId: palmCentral.id,
        code: 'SOUTH',
        name: 'South Division',
        description: 'Divisi selatan Estate Palm Central',
        area: 3600,
        isActive: true,
        createdBy: 'system-seed',
        syncStatus: SyncStatus.SYNCED,
        syncedAt: new Date()
      }
    }),
    // PT Palm Jaya - Palm Timur Estate Divisions
    prisma.divisi.create({
      data: {
        estateId: palmTimur.id,
        code: 'NORTH',
        name: 'North Division',
        description: 'Divisi utara Estate Palm Timur',
        area: 2950,
        isActive: true,
        createdBy: 'system-seed',
        syncStatus: SyncStatus.SYNCED,
        syncedAt: new Date()
      }
    }),
    prisma.divisi.create({
      data: {
        estateId: palmTimur.id,
        code: 'SOUTH',
        name: 'South Division',
        description: 'Divisi selatan Estate Palm Timur',
        area: 2950,
        isActive: true,
        createdBy: 'system-seed',
        syncStatus: SyncStatus.SYNCED,
        syncedAt: new Date()
      }
    })
  ])

  // For easier reference
  const [
    sawitJayaA, sawitJayaB, sawitJayaC,
    sawitIndahA, sawitIndahB,
    perkebunanUtaraA,
    makmurDiv1, makmurDiv2,
    suksesDiv1,
    palmCentralNorth, palmCentralSouth,
    palmTimurNorth, palmTimurSouth
  ] = divisions

  console.log(`✅ Created ${divisions.length} divisions`)

  // ================================
  // CREATE USERS (Standardized with proper relationships)
  // ================================
  console.log('👥 Creating users...')
  console.log(`🔐 Using JWT_SECRET from .env: ${process.env.JWT_SECRET ? 'Found' : 'Not Found'}`)

  // Hash password for all users using proper salt rounds from JWT config
  const saltRounds = process.env.BCRYPT_ROUNDS ? parseInt(process.env.BCRYPT_ROUNDS) : 12
  const defaultPassword = await bcrypt.hash('demo123', saltRounds)
  console.log(`🔒 Password hashed with ${saltRounds} salt rounds`)

  // SUPER ADMIN
  const superAdmin = await prisma.user.create({
    data: {
      companyId: agrinova.id, // Default company for super admin
      employeeId: 'SYS001',
      username: 'superadmin',
      email: 'super-admin@agrinova.com',
      phone: '081234567000',
      fullName: 'System Administrator',
      role: UserRole.super_admin,
      passwordHash: defaultPassword,
      isActive: true,
      emailVerified: true,
      emailVerifiedAt: new Date(),
      createdBy: 'system-seed',
      syncStatus: SyncStatus.SYNCED,
      syncedAt: new Date()
    }
  })

  // COMPANY ADMINS
  const companyAdmins = await Promise.all([
    // Company Admin - PT Agrinova Sentosa
    prisma.user.create({
      data: {
        companyId: agrinova.id,
        employeeId: 'CA001',
        username: 'company-admin-agrinova',
        email: 'company-admin@agrinova.com',
        phone: '081234567001',
        fullName: 'Admin PT Agrinova Sentosa',
        role: UserRole.company_admin,
        passwordHash: defaultPassword,
        isActive: true,
        emailVerified: true,
        emailVerifiedAt: new Date(),
        createdBy: superAdmin.id,
        syncStatus: SyncStatus.SYNCED,
        syncedAt: new Date()
      }
    }),
    // Company Admin - PT Sawit Makmur
    prisma.user.create({
      data: {
        companyId: sawitMakmur.id,
        employeeId: 'CA002',
        username: 'company-admin-sawit',
        email: 'company-admin-sawit@agrinova.com',
        phone: '081234567002',
        fullName: 'Admin PT Sawit Makmur',
        role: UserRole.company_admin,
        passwordHash: defaultPassword,
        isActive: true,
        emailVerified: true,
        emailVerifiedAt: new Date(),
        createdBy: superAdmin.id,
        syncStatus: SyncStatus.SYNCED,
        syncedAt: new Date()
      }
    }),
    // Company Admin - PT Palm Jaya
    prisma.user.create({
      data: {
        companyId: palmJaya.id,
        employeeId: 'CA003',
        username: 'company-admin-palm',
        email: 'company-admin-palm@agrinova.com',
        phone: '081234567003',
        fullName: 'Admin PT Palm Jaya',
        role: UserRole.company_admin,
        passwordHash: defaultPassword,
        isActive: true,
        emailVerified: true,
        emailVerifiedAt: new Date(),
        createdBy: superAdmin.id,
        syncStatus: SyncStatus.SYNCED,
        syncedAt: new Date()
      }
    })
  ])

  const [companyAdminAgrinova, companyAdminSawit, companyAdminPalm] = companyAdmins

  // Create Company Admin relationships
  await Promise.all([
    prisma.companyAdmin.create({
      data: {
        userId: companyAdminAgrinova.id,
        companyId: agrinova.id,
        canManageEstate: true,
        canManageDivisi: true,
        canManageBlocks: true,
        canManageUsers: true,
        canManageEmployees: true,
        createdBy: superAdmin.id
      }
    }),
    prisma.companyAdmin.create({
      data: {
        userId: companyAdminSawit.id,
        companyId: sawitMakmur.id,
        canManageEstate: true,
        canManageDivisi: true,
        canManageBlocks: true,
        canManageUsers: true,
        canManageEmployees: true,
        createdBy: superAdmin.id
      }
    }),
    prisma.companyAdmin.create({
      data: {
        userId: companyAdminPalm.id,
        companyId: palmJaya.id,
        canManageEstate: true,
        canManageDivisi: true,
        canManageBlocks: true,
        canManageUsers: true,
        canManageEmployees: true,
        createdBy: superAdmin.id
      }
    })
  ])

  // AREA MANAGERS with Multi-Company Assignments
  const areaManagers = await Promise.all([
    // Area Manager - Multi-company Regional Sumatera
    prisma.user.create({
      data: {
        companyId: agrinova.id, // Primary company
        employeeId: 'AM001',
        username: 'area-manager',
        email: 'area-manager@agrinova.com',
        phone: '081234567010',
        fullName: 'Rita Sari Wijaya',
        role: UserRole.area_manager,
        passwordHash: defaultPassword,
        isActive: true,
        emailVerified: true,
        emailVerifiedAt: new Date(),
        createdBy: superAdmin.id,
        syncStatus: SyncStatus.SYNCED,
        syncedAt: new Date()
      }
    }),
    // Area Manager - Multi-company Head Office
    prisma.user.create({
      data: {
        companyId: agrinova.id, // Primary company
        employeeId: 'AM002',
        username: 'area-manager-chief',
        email: 'area-manager-chief@agrinova.com',
        phone: '081234567011',
        fullName: 'Dr. Bambang Setiawan',
        role: UserRole.area_manager,
        passwordHash: defaultPassword,
        isActive: true,
        emailVerified: true,
        emailVerifiedAt: new Date(),
        createdBy: superAdmin.id,
        syncStatus: SyncStatus.SYNCED,
        syncedAt: new Date()
      }
    })
  ])

  const [areaManagerRegional, areaManagerChief] = areaManagers

  // Create Area Manager multi-company assignments
  await Promise.all([
    // Area Manager Regional - assigned to Agrinova + Sawit Makmur
    prisma.areaManagerCompany.create({
      data: {
        userId: areaManagerRegional.id,
        companyId: agrinova.id,
        canViewReports: true,
        canManageUsers: true,
        canAccessSystemLogs: false,
        canExportData: true,
        createdBy: superAdmin.id
      }
    }),
    prisma.areaManagerCompany.create({
      data: {
        userId: areaManagerRegional.id,
        companyId: sawitMakmur.id,
        canViewReports: true,
        canManageUsers: true,
        canAccessSystemLogs: false,
        canExportData: true,
        createdBy: superAdmin.id
      }
    }),
    // Area Manager Chief - assigned to all 3 companies
    prisma.areaManagerCompany.create({
      data: {
        userId: areaManagerChief.id,
        companyId: agrinova.id,
        canViewReports: true,
        canManageUsers: true,
        canAccessSystemLogs: true,
        canExportData: true,
        createdBy: superAdmin.id
      }
    }),
    prisma.areaManagerCompany.create({
      data: {
        userId: areaManagerChief.id,
        companyId: sawitMakmur.id,
        canViewReports: true,
        canManageUsers: true,
        canAccessSystemLogs: true,
        canExportData: true,
        createdBy: superAdmin.id
      }
    }),
    prisma.areaManagerCompany.create({
      data: {
        userId: areaManagerChief.id,
        companyId: palmJaya.id,
        canViewReports: true,
        canManageUsers: true,
        canAccessSystemLogs: true,
        canExportData: true,
        createdBy: superAdmin.id
      }
    })
  ])

  // MANAGERS (with reporting relationships to Area Managers)
  const managers = await Promise.all([
    // PT Agrinova Sentosa Managers
    prisma.user.create({
      data: {
        companyId: agrinova.id,
        employeeId: 'MGR001',
        username: 'manager-agrinova',
        email: 'manager-agrinova@agrinova.com',
        phone: '081234567020',
        fullName: 'Andi Setiawan',
        role: UserRole.manager,
        passwordHash: defaultPassword,
        isActive: true,
        emailVerified: true,
        emailVerifiedAt: new Date(),
        reportingToAreaManagerId: areaManagerRegional.id,
        createdBy: companyAdminAgrinova.id,
        syncStatus: SyncStatus.SYNCED,
        syncedAt: new Date()
      }
    }),
    prisma.user.create({
      data: {
        companyId: agrinova.id,
        employeeId: 'MGR002',
        username: 'manager-multi-agrinova',
        email: 'manager-multi-agrinova@agrinova.com',
        phone: '081234567021',
        fullName: 'Siti Rahayu',
        role: UserRole.manager,
        passwordHash: defaultPassword,
        isActive: true,
        emailVerified: true,
        emailVerifiedAt: new Date(),
        reportingToAreaManagerId: areaManagerRegional.id,
        createdBy: companyAdminAgrinova.id,
        syncStatus: SyncStatus.SYNCED,
        syncedAt: new Date()
      }
    }),
    // PT Sawit Makmur Manager
    prisma.user.create({
      data: {
        companyId: sawitMakmur.id,
        employeeId: 'MGR003',
        username: 'manager-sawit',
        email: 'manager-sawit@agrinova.com',
        phone: '081234567060',
        fullName: 'Ahmad Fauzi',
        role: UserRole.manager,
        passwordHash: defaultPassword,
        isActive: true,
        emailVerified: true,
        emailVerifiedAt: new Date(),
        reportingToAreaManagerId: areaManagerRegional.id,
        createdBy: companyAdminSawit.id,
        syncStatus: SyncStatus.SYNCED,
        syncedAt: new Date()
      }
    }),
    // PT Palm Jaya Manager
    prisma.user.create({
      data: {
        companyId: palmJaya.id,
        employeeId: 'MGR004',
        username: 'manager-palm',
        email: 'manager-palm@agrinova.com',
        phone: '081234567100',
        fullName: 'Yusuf Ibrahim',
        role: UserRole.manager,
        passwordHash: defaultPassword,
        isActive: true,
        emailVerified: true,
        emailVerifiedAt: new Date(),
        reportingToAreaManagerId: areaManagerChief.id,
        createdBy: companyAdminPalm.id,
        syncStatus: SyncStatus.SYNCED,
        syncedAt: new Date()
      }
    })
  ])

  const [managerAgrinova, managerMultiAgrinova, managerSawit, managerPalm] = managers

  // Create Manager estate assignments
  await Promise.all([
    // Manager Agrinova - single estate (Sawit Jaya)
    prisma.estateAssignment.create({
      data: {
        userId: managerAgrinova.id,
        estateId: sawitJaya.id,
        assignedBy: companyAdminAgrinova.id,
        isActive: true
      }
    }),
    // Manager Multi Agrinova - multiple estates (Sawit Indah + Perkebunan Utara)  
    prisma.estateAssignment.create({
      data: {
        userId: managerMultiAgrinova.id,
        estateId: sawitIndah.id,
        assignedBy: companyAdminAgrinova.id,
        isActive: true
      }
    }),
    prisma.estateAssignment.create({
      data: {
        userId: managerMultiAgrinova.id,
        estateId: perkebunanUtara.id,
        assignedBy: companyAdminAgrinova.id,
        isActive: true
      }
    }),
    // Manager Sawit - single estate (Makmur Estate)
    prisma.estateAssignment.create({
      data: {
        userId: managerSawit.id,
        estateId: makmurEstate.id,
        assignedBy: companyAdminSawit.id,
        isActive: true
      }
    }),
    // Manager Palm - single estate (Palm Central)
    prisma.estateAssignment.create({
      data: {
        userId: managerPalm.id,
        estateId: palmCentral.id,
        assignedBy: companyAdminPalm.id,
        isActive: true
      }
    })
  ])

  // ASISTEN (with division assignments)
  const asistens = await Promise.all([
    // PT Agrinova Sentosa Asisten
    prisma.user.create({
      data: {
        companyId: agrinova.id,
        employeeId: 'AST001',
        username: 'asisten-agrinova',
        email: 'asisten-agrinova@agrinova.com',
        phone: '081234567030',
        fullName: 'Sari Wulandari',
        role: UserRole.asisten,
        passwordHash: defaultPassword,
        isActive: true,
        emailVerified: true,
        emailVerifiedAt: new Date(),
        createdBy: managerAgrinova.id,
        syncStatus: SyncStatus.SYNCED,
        syncedAt: new Date()
      }
    }),
    prisma.user.create({
      data: {
        companyId: agrinova.id,
        employeeId: 'AST002',
        username: 'asisten-multi-agrinova',
        email: 'asisten-multi-agrinova@agrinova.com',
        phone: '081234567031',
        fullName: 'Dewi Kartika',
        role: UserRole.asisten,
        passwordHash: defaultPassword,
        isActive: true,
        emailVerified: true,
        emailVerifiedAt: new Date(),
        createdBy: managerAgrinova.id,
        syncStatus: SyncStatus.SYNCED,
        syncedAt: new Date()
      }
    }),
    // PT Sawit Makmur Asisten
    prisma.user.create({
      data: {
        companyId: sawitMakmur.id,
        employeeId: 'AST003',
        username: 'asisten-sawit',
        email: 'asisten-sawit@agrinova.com',
        phone: '081234567070',
        fullName: 'Rina Amelia',
        role: UserRole.asisten,
        passwordHash: defaultPassword,
        isActive: true,
        emailVerified: true,
        emailVerifiedAt: new Date(),
        createdBy: managerSawit.id,
        syncStatus: SyncStatus.SYNCED,
        syncedAt: new Date()
      }
    }),
    // PT Palm Jaya Asisten
    prisma.user.create({
      data: {
        companyId: palmJaya.id,
        employeeId: 'AST004',
        username: 'asisten-palm',
        email: 'asisten-palm@agrinova.com',
        phone: '081234567110',
        fullName: 'Maya Sari',
        role: UserRole.asisten,
        passwordHash: defaultPassword,
        isActive: true,
        emailVerified: true,
        emailVerifiedAt: new Date(),
        createdBy: managerPalm.id,
        syncStatus: SyncStatus.SYNCED,
        syncedAt: new Date()
      }
    })
  ])

  const [asistenAgrinova, asistenMultiAgrinova, asistenSawit, asistenPalm] = asistens

  // Create Asisten division assignments
  await Promise.all([
    // Asisten Agrinova - single division (Sawit Jaya Div A)
    prisma.divisiAssignment.create({
      data: {
        userId: asistenAgrinova.id,
        divisiId: sawitJayaA.id,
        assignedBy: managerAgrinova.id,
        isActive: true
      }
    }),
    // Asisten Multi Agrinova - multiple divisions (Sawit Jaya Div A + Div B)
    prisma.divisiAssignment.create({
      data: {
        userId: asistenMultiAgrinova.id,
        divisiId: sawitJayaA.id,
        assignedBy: managerAgrinova.id,
        isActive: true
      }
    }),
    prisma.divisiAssignment.create({
      data: {
        userId: asistenMultiAgrinova.id,
        divisiId: sawitJayaB.id,
        assignedBy: managerAgrinova.id,
        isActive: true
      }
    }),
    // Asisten Sawit - single division (Makmur Div 1)
    prisma.divisiAssignment.create({
      data: {
        userId: asistenSawit.id,
        divisiId: makmurDiv1.id,
        assignedBy: managerSawit.id,
        isActive: true
      }
    }),
    // Asisten Palm - single division (Palm Central North)
    prisma.divisiAssignment.create({
      data: {
        userId: asistenPalm.id,
        divisiId: palmCentralNorth.id,
        assignedBy: managerPalm.id,
        isActive: true
      }
    })
  ])

  // MANDOR (field supervisors)
  const mandors = await Promise.all([
    // PT Agrinova Sentosa Mandors
    prisma.user.create({
      data: {
        companyId: agrinova.id,
        employeeId: 'MDR001',
        username: 'mandor-agrinova',
        email: 'mandor-agrinova@agrinova.com',
        phone: '081234567040',
        fullName: 'Budi Santoso',
        role: UserRole.mandor,
        passwordHash: defaultPassword,
        isActive: true,
        emailVerified: true,
        emailVerifiedAt: new Date(),
        createdBy: asistenAgrinova.id,
        syncStatus: SyncStatus.SYNCED,
        syncedAt: new Date()
      }
    }),
    prisma.user.create({
      data: {
        companyId: agrinova.id,
        employeeId: 'MDR002',
        username: 'mandor2-agrinova',
        email: 'mandor2-agrinova@agrinova.com',
        phone: '081234567041',
        fullName: 'Joko Widodo',
        role: UserRole.mandor,
        passwordHash: defaultPassword,
        isActive: true,
        emailVerified: true,
        emailVerifiedAt: new Date(),
        createdBy: asistenMultiAgrinova.id,
        syncStatus: SyncStatus.SYNCED,
        syncedAt: new Date()
      }
    }),
    // PT Sawit Makmur Mandor
    prisma.user.create({
      data: {
        companyId: sawitMakmur.id,
        employeeId: 'MDR003',
        username: 'mandor-sawit',
        email: 'mandor-sawit@agrinova.com',
        phone: '081234567080',
        fullName: 'Eko Prasetyo',
        role: UserRole.mandor,
        passwordHash: defaultPassword,
        isActive: true,
        emailVerified: true,
        emailVerifiedAt: new Date(),
        createdBy: asistenSawit.id,
        syncStatus: SyncStatus.SYNCED,
        syncedAt: new Date()
      }
    }),
    // PT Palm Jaya Mandor
    prisma.user.create({
      data: {
        companyId: palmJaya.id,
        employeeId: 'MDR004',
        username: 'mandor-palm',
        email: 'mandor-palm@agrinova.com',
        phone: '081234567120',
        fullName: 'Dedi Kurniawan',
        role: UserRole.mandor,
        passwordHash: defaultPassword,
        isActive: true,
        emailVerified: true,
        emailVerifiedAt: new Date(),
        createdBy: asistenPalm.id,
        syncStatus: SyncStatus.SYNCED,
        syncedAt: new Date()
      }
    })
  ])

  const [mandorAgrinova, mandor2Agrinova, mandorSawit, mandorPalm] = mandors

  // SATPAM (security guards)
  const satpams = await Promise.all([
    // PT Agrinova Sentosa Satpams
    prisma.user.create({
      data: {
        companyId: agrinova.id,
        employeeId: 'SAT001',
        username: 'satpam-agrinova',
        email: 'satpam-agrinova@agrinova.com',
        phone: '081234567050',
        fullName: 'Joko Susilo',
        role: UserRole.satpam,
        passwordHash: defaultPassword,
        isActive: true,
        emailVerified: true,
        emailVerifiedAt: new Date(),
        createdBy: managerAgrinova.id,
        syncStatus: SyncStatus.SYNCED,
        syncedAt: new Date()
      }
    }),
    prisma.user.create({
      data: {
        companyId: agrinova.id,
        employeeId: 'SAT002',
        username: 'satpam2-agrinova',
        email: 'satpam2-agrinova@agrinova.com',
        phone: '081234567051',
        fullName: 'Rahmat Hidayat',
        role: UserRole.satpam,
        passwordHash: defaultPassword,
        isActive: true,
        emailVerified: true,
        emailVerifiedAt: new Date(),
        createdBy: managerMultiAgrinova.id,
        syncStatus: SyncStatus.SYNCED,
        syncedAt: new Date()
      }
    }),
    // PT Sawit Makmur Satpam
    prisma.user.create({
      data: {
        companyId: sawitMakmur.id,
        employeeId: 'SAT003',
        username: 'satpam-sawit',
        email: 'satpam-sawit@agrinova.com',
        phone: '081234567090',
        fullName: 'Agus Salim',
        role: UserRole.satpam,
        passwordHash: defaultPassword,
        isActive: true,
        emailVerified: true,
        emailVerifiedAt: new Date(),
        createdBy: managerSawit.id,
        syncStatus: SyncStatus.SYNCED,
        syncedAt: new Date()
      }
    }),
    // PT Palm Jaya Satpam
    prisma.user.create({
      data: {
        companyId: palmJaya.id,
        employeeId: 'SAT004',
        username: 'satpam-palm',
        email: 'satpam-palm@agrinova.com',
        phone: '081234567130',
        fullName: 'Hendra Gunawan',
        role: UserRole.satpam,
        passwordHash: defaultPassword,
        isActive: true,
        emailVerified: true,
        emailVerifiedAt: new Date(),
        createdBy: managerPalm.id,
        syncStatus: SyncStatus.SYNCED,
        syncedAt: new Date()
      }
    })
  ])

  const [satpamAgrinova, satpam2Agrinova, satpamSawit, satpamPalm] = satpams

  // CREATE LEGACY COMPATIBILITY USERS
  const legacyUsers = await Promise.all([
    // Legacy admin user
    prisma.user.create({
      data: {
        companyId: agrinova.id,
        employeeId: 'LEG001',
        username: 'admin',
        email: 'admin@agrinova.com',
        phone: '+628123456789',
        fullName: 'Administrator Legacy',
        role: UserRole.super_admin,
        passwordHash: defaultPassword,
        isActive: true,
        emailVerified: true,
        emailVerifiedAt: new Date(),
        createdBy: superAdmin.id,
        syncStatus: SyncStatus.SYNCED,
        syncedAt: new Date()
      }
    }),
    // Legacy company admin quick access
    prisma.user.create({
      data: {
        companyId: agrinova.id,
        employeeId: 'LEG002',
        username: 'companyadmin',
        email: 'company-admin-legacy@agrinova.com',
        phone: '+628123456779',
        fullName: 'Company Admin Legacy',
        role: UserRole.company_admin,
        passwordHash: defaultPassword,
        isActive: true,
        emailVerified: true,
        emailVerifiedAt: new Date(),
        createdBy: superAdmin.id,
        syncStatus: SyncStatus.SYNCED,
        syncedAt: new Date()
      }
    }),
    // Legacy area manager quick access
    prisma.user.create({
      data: {
        companyId: agrinova.id,
        employeeId: 'LEG003',
        username: 'areamanager',
        email: 'area-manager-legacy@agrinova.com',
        phone: '+628123456778',
        fullName: 'Area Manager Legacy',
        role: UserRole.area_manager,
        passwordHash: defaultPassword,
        isActive: true,
        emailVerified: true,
        emailVerifiedAt: new Date(),
        createdBy: superAdmin.id,
        syncStatus: SyncStatus.SYNCED,
        syncedAt: new Date()
      }
    }),
    // Legacy role-based quick access users
    prisma.user.create({
      data: {
        companyId: agrinova.id,
        employeeId: 'LEG004',
        username: 'manager',
        email: 'manager@agrinova.com',
        phone: '+628123456780',
        fullName: 'Manager Legacy',
        role: UserRole.manager,
        passwordHash: defaultPassword,
        isActive: true,
        emailVerified: true,
        emailVerifiedAt: new Date(),
        reportingToAreaManagerId: areaManagerRegional.id,
        createdBy: companyAdminAgrinova.id,
        syncStatus: SyncStatus.SYNCED,
        syncedAt: new Date()
      }
    }),
    prisma.user.create({
      data: {
        companyId: agrinova.id,
        employeeId: 'LEG005',
        username: 'asisten',
        email: 'asisten@agrinova.com',
        phone: '+628123456781',
        fullName: 'Asisten Legacy',
        role: UserRole.asisten,
        passwordHash: defaultPassword,
        isActive: true,
        emailVerified: true,
        emailVerifiedAt: new Date(),
        createdBy: managerAgrinova.id,
        syncStatus: SyncStatus.SYNCED,
        syncedAt: new Date()
      }
    }),
    prisma.user.create({
      data: {
        companyId: agrinova.id,
        employeeId: 'LEG006',
        username: 'mandor',
        email: 'mandor@agrinova.com',
        phone: '+628123456782',
        fullName: 'Mandor Legacy',
        role: UserRole.mandor,
        passwordHash: defaultPassword,
        isActive: true,
        emailVerified: true,
        emailVerifiedAt: new Date(),
        createdBy: asistenAgrinova.id,
        syncStatus: SyncStatus.SYNCED,
        syncedAt: new Date()
      }
    }),
    prisma.user.create({
      data: {
        companyId: agrinova.id,
        employeeId: 'LEG007',
        username: 'satpam',
        email: 'satpam@agrinova.com',
        phone: '+628123456783',
        fullName: 'Satpam Legacy',
        role: UserRole.satpam,
        passwordHash: defaultPassword,
        isActive: true,
        emailVerified: true,
        emailVerifiedAt: new Date(),
        createdBy: managerAgrinova.id,
        syncStatus: SyncStatus.SYNCED,
        syncedAt: new Date()
      }
    })
  ])

  const [adminLegacy, companyAdminLegacy, areaManagerLegacy, managerLegacy, asistenLegacy, mandorLegacy, satpamLegacy] = legacyUsers

  // Create legacy company admin permissions
  await prisma.companyAdmin.create({
    data: {
      userId: companyAdminLegacy.id,
      companyId: agrinova.id,
      canManageEstate: true,
      canManageDivisi: true,
      canManageBlocks: true,
      canManageUsers: true,
      canManageEmployees: true,
      createdBy: superAdmin.id
    }
  })

  // Create legacy area manager company assignment
  await prisma.areaManagerCompany.create({
    data: {
      userId: areaManagerLegacy.id,
      companyId: agrinova.id,
      canViewReports: true,
      canManageUsers: true,
      canAccessSystemLogs: true,
      canExportData: true,
      createdBy: superAdmin.id
    }
  })

  // Create legacy manager estate assignment
  await prisma.estateAssignment.create({
    data: {
      userId: managerLegacy.id,
      estateId: sawitJaya.id,
      assignedBy: companyAdminAgrinova.id,
      isActive: true
    }
  })

  // Create legacy asisten division assignment
  await prisma.divisiAssignment.create({
    data: {
      userId: asistenLegacy.id,
      divisiId: sawitJayaA.id,
      assignedBy: managerLegacy.id,
      isActive: true
    }
  })

  console.log(`✅ Created ${[superAdmin, ...companyAdmins, ...areaManagers, ...managers, ...asistens, ...mandors, ...satpams, ...legacyUsers].length} users`)

  // ================================
  // CREATE SAMPLE EMPLOYEES  
  // ================================
  console.log('👷 Creating sample employees...')

  const employees = await Promise.all([
    // PT Agrinova Sentosa Employees
    prisma.employee.create({
      data: {
        companyId: agrinova.id,
        employeeId: 'EMP001',
        fullName: 'Andi Setiawan',
        position: 'Pekerja Harian',
        department: 'Estate Sawit Jaya',
        phone: '081234567801',
        address: 'Jl. Kebun Sawit No. 1, Medan',
        hireDate: new Date('2023-01-15'),
        isActive: true,
        employeeType: EmployeeType.DAILY,
        createdBy: managerAgrinova.id,
        syncStatus: SyncStatus.SYNCED,
        syncedAt: new Date()
      }
    }),
    prisma.employee.create({
      data: {
        companyId: agrinova.id,
        employeeId: 'EMP002',
        fullName: 'Siti Rahayu',
        position: 'Pekerja Kontrak',
        department: 'Estate Sawit Jaya',
        phone: '081234567802',
        address: 'Jl. Kelapa Sawit No. 2, Medan',
        hireDate: new Date('2023-02-01'),
        isActive: true,
        employeeType: EmployeeType.CONTRACT,
        createdBy: managerAgrinova.id,
        syncStatus: SyncStatus.SYNCED,
        syncedAt: new Date()
      }
    })
  ])

  console.log(`✅ Created ${employees.length} employees`)

  // ================================
  // SUMMARY REPORT
  // ================================
  console.log('\n🎉 Database seed completed successfully!')
  console.log('\n📊 SUMMARY:')
  console.log(`  🏢 Companies: ${companies.length}`)
  console.log(`  🏞️ Estates: ${estates.length}`)
  console.log(`  🏭 Divisions: ${divisions.length}`)
  console.log(`  👤 Users: ${[superAdmin, ...companyAdmins, ...areaManagers, ...managers, ...asistens, ...mandors, ...satpams, ...legacyUsers].length}`)
  console.log(`     - Super Admin: 1`)
  console.log(`     - Company Admin: ${companyAdmins.length}`)
  console.log(`     - Area Manager: ${areaManagers.length}`)
  console.log(`     - Manager: ${managers.length}`)
  console.log(`     - Asisten: ${asistens.length}`)
  console.log(`     - Mandor: ${mandors.length}`)
  console.log(`     - Satpam: ${satpams.length}`)
  console.log(`     - Legacy Users: ${legacyUsers.length}`)
  console.log(`  👷 Employees: ${employees.length}`)

  console.log('\n🔐 DEMO CREDENTIALS FOR http://localhost:3000/login:')
  console.log('  Password for ALL users: demo123')
  console.log('')
  console.log('  👑 Super Admin:')
  console.log('    Email: super-admin@agrinova.com')
  console.log('    Username: superadmin')
  console.log('    Password: demo123')
  
  console.log('\n  👨‍💼 Company Admins:')
  console.log('    PT Agrinova: company-admin@agrinova.com / demo123')
  console.log('    PT Sawit Makmur: company-admin-sawit@agrinova.com / demo123')  
  console.log('    PT Palm Jaya: company-admin-palm@agrinova.com / demo123')

  console.log('\n  🎯 Area Managers (Multi-Company):')
  console.log('    Regional: area-manager@agrinova.com / demo123')
  console.log('    Chief: area-manager-chief@agrinova.com / demo123')

  console.log('\n  📋 Managers:')
  console.log('    Single Estate: manager-agrinova@agrinova.com / demo123')
  console.log('    Multi Estate: manager-multi-agrinova@agrinova.com / demo123')
  console.log('    Sawit Makmur: manager-sawit@agrinova.com / demo123')
  console.log('    Palm Jaya: manager-palm@agrinova.com / demo123')

  console.log('\n  👥 Asisten (Multi-Division):')
  console.log('    Agrinova: asisten-agrinova@agrinova.com / demo123')
  console.log('    Multi Agrinova: asisten-multi-agrinova@agrinova.com / demo123')
  console.log('    Sawit Makmur: asisten-sawit@agrinova.com / demo123')
  console.log('    Palm Jaya: asisten-palm@agrinova.com / demo123')

  console.log('\n  👷 Mandor:')
  console.log('    Agrinova: mandor-agrinova@agrinova.com / demo123')
  console.log('    Agrinova 2: mandor2-agrinova@agrinova.com / demo123')
  console.log('    Sawit Makmur: mandor-sawit@agrinova.com / demo123')
  console.log('    Palm Jaya: mandor-palm@agrinova.com / demo123')

  console.log('\n  🛡️ Satpam:')
  console.log('    Agrinova: satpam-agrinova@agrinova.com / demo123')
  console.log('    Agrinova 2: satpam2-agrinova@agrinova.com / demo123')
  console.log('    Sawit Makmur: satpam-sawit@agrinova.com / demo123')
  console.log('    Palm Jaya: satpam-palm@agrinova.com / demo123')

  console.log('\n  🔧 Legacy Quick Access (Username/Password):')
  console.log('    admin / demo123 (Super Admin)')
  console.log('    companyadmin / demo123 (Company Admin)')
  console.log('    areamanager / demo123 (Area Manager)')
  console.log('    manager / demo123 (Manager)')
  console.log('    asisten / demo123 (Asisten)')
  console.log('    mandor / demo123 (Mandor)')
  console.log('    satpam / demo123 (Satpam)')

  console.log('\n  🌟 Ready for Agrinova palm oil management testing!')
  console.log('  🔗 Login at: http://localhost:3000/login')

  console.log('\n✅ All data seeded successfully with proper hierarchical relationships!')
}

main()
  .then(async () => {
    await prisma.$disconnect()
  })
  .catch(async (e) => {
    console.error('❌ Error during seed:', e)
    await prisma.$disconnect()
    process.exit(1)
  })