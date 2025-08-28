import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { PrismaService } from '../../src/infrastructure/database/prisma.service';
import { AppModule } from '../../src/app.module';
import * as request from 'supertest';
import { JwtService } from '@nestjs/jwt';
import { PanenStatus } from '@prisma/client';
import { UserRole } from '../../src/types/user-roles.enum';

describe('Harvest Integration Tests', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let jwtService: JwtService;
  
  // Test data
  let testCompany: any;
  let testEstate: any;
  let testDivisi: any;
  let testBlock: any;
  let testMandor: any;
  let testAsisten: any;
  let testEmployees: any[];
  let mandorToken: string;
  let asistenToken: string;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }));
    
    prisma = app.get<PrismaService>(PrismaService);
    jwtService = app.get<JwtService>(JwtService);

    await app.init();
    
    // Setup test data
    await setupTestData();
  });

  afterAll(async () => {
    await cleanupTestData();
    await prisma.$disconnect();
    await app.close();
  });

  afterEach(async () => {
    // Clean up created harvest data after each test
    await prisma.tbs.deleteMany({
      where: {
        panen: {
          mandorId: testMandor.id
        }
      }
    });
    
    await prisma.panen.deleteMany({
      where: {
        mandorId: testMandor.id
      }
    });
  });

  async function setupTestData() {
    // Create test company
    testCompany = await prisma.company.create({
      data: {
        id: 'test-company-123',
        name: 'Test Company',
        code: 'TEST',
        address: 'Test Address',
        phone: '+1234567890',
        email: 'test@company.com',
        isActive: true,
      }
    });

    // Create test estate
    testEstate = await prisma.estate.create({
      data: {
        id: 'test-estate-123',
        name: 'Test Estate',
        code: 'TE',
        companyId: testCompany.id,
        address: 'Estate Address',
        isActive: true,
      }
    });

    // Create test divisi
    testDivisi = await prisma.divisi.create({
      data: {
        id: 'test-divisi-123',
        name: 'Test Divisi',
        estateId: testEstate.id,
        isActive: true,
      }
    });

    // Create test block
    testBlock = await prisma.block.create({
      data: {
        id: 'test-block-123',
        name: 'Block A1',
        afdeling: 'A',
        divisiId: testDivisi.id,
        isActive: true,
      }
    });

    // Create test users
    testMandor = await prisma.user.create({
      data: {
        id: 'test-mandor-123',
        email: 'mandor@test.com',
        username: 'mandor@test.com',
        fullName: 'Test Mandor',
        role: UserRole.MANDOR,
        companyId: testCompany.id,
        password: '$2b$10$hashedpassword', // In real tests, use proper hash
        isActive: true,
      }
    });

    testAsisten = await prisma.user.create({
      data: {
        id: 'test-asisten-123',
        email: 'asisten@test.com',
        username: 'asisten@test.com',
        fullName: 'Test Asisten',
        role: UserRole.ASISTEN,
        companyId: testCompany.id,
        password: '$2b$10$hashedpassword',
        isActive: true,
      }
    });

    // Create divisi assignments
    await prisma.divisiAssignment.create({
      data: {
        id: 'mandor-assignment-123',
        userId: testMandor.id,
        divisiId: testDivisi.id,
        isActive: true,
      }
    });

    await prisma.divisiAssignment.create({
      data: {
        id: 'asisten-assignment-123',
        userId: testAsisten.id,
        divisiId: testDivisi.id,
        isActive: true,
      }
    });

    // Create test employees
    testEmployees = await Promise.all([
      prisma.employee.create({
        data: {
          id: 'test-emp-123',
          employeeId: 'EMP001',
          name: 'Employee 1',
          companyId: testCompany.id,
          isActive: true,
        }
      }),
      prisma.employee.create({
        data: {
          id: 'test-emp-456',
          employeeId: 'EMP002',
          name: 'Employee 2',
          companyId: testCompany.id,
          isActive: true,
        }
      })
    ]);

    // Generate JWT tokens
    mandorToken = jwtService.sign({
      sub: testMandor.id,
      username: testMandor.username,
      role: testMandor.role,
      companyId: testMandor.companyId,
    });

    asistenToken = jwtService.sign({
      sub: testAsisten.id,
      username: testAsisten.username,
      role: testAsisten.role,
      companyId: testAsisten.companyId,
    });
  }

  async function cleanupTestData() {
    // Delete in reverse dependency order
    await prisma.tbs.deleteMany({ where: { panen: { mandorId: testMandor.id } } });
    await prisma.panen.deleteMany({ where: { mandorId: testMandor.id } });
    await prisma.divisiAssignment.deleteMany({
      where: { userId: { in: [testMandor.id, testAsisten.id] } }
    });
    await prisma.employee.deleteMany({ where: { companyId: testCompany.id } });
    await prisma.user.deleteMany({ where: { companyId: testCompany.id } });
    await prisma.block.deleteMany({ where: { divisiId: testDivisi.id } });
    await prisma.divisi.deleteMany({ where: { estateId: testEstate.id } });
    await prisma.estate.deleteMany({ where: { companyId: testCompany.id } });
    await prisma.company.deleteMany({ where: { id: testCompany.id } });
  }

  describe('POST /api/v1/panen/upload', () => {
    it('should successfully create harvest', async () => {
      const harvestData = {
        blockId: testBlock.id,
        harvestDate: '2024-08-24',
        employees: [
          {
            employeeId: testEmployees[0].id,
            tbsCount: 10,
            tbsWeight: 250.5
          },
          {
            employeeId: testEmployees[1].id,
            tbsCount: 15,
            tbsWeight: 375.0
          }
        ],
        totalTbs: 25,
        totalWeight: 625.5,
        notes: 'Integration test harvest',
        coordinates: {
          latitude: -6.2088,
          longitude: 106.8456
        }
      };

      const response = await request(app.getHttpServer())
        .post('/api/v1/panen/upload')
        .set('Authorization', `Bearer ${mandorToken}`)
        .send(harvestData)
        .expect(201);

      expect(response.body).toMatchObject({
        id: expect.any(String),
        panenNumber: expect.stringMatching(/^PAN-\d{8}-[A-Z0-9]{6}$/),
        status: PanenStatus.PENDING,
        totalTbs: 25,
        totalWeight: 625.5,
        mandorId: testMandor.id,
        blockId: testBlock.id
      });

      // Verify data was created in database
      const createdHarvest = await prisma.panen.findUnique({
        where: { id: response.body.id },
        include: { tbs: true }
      });

      expect(createdHarvest).toBeTruthy();
      expect(createdHarvest.tbs).toHaveLength(2);
      expect(createdHarvest.coordinates).toBe(JSON.stringify(harvestData.coordinates));
    });

    it('should fail without authentication', async () => {
      const harvestData = {
        blockId: testBlock.id,
        harvestDate: '2024-08-24',
        employees: [],
        totalTbs: 0,
        totalWeight: 0
      };

      await request(app.getHttpServer())
        .post('/api/v1/panen/upload')
        .send(harvestData)
        .expect(401);
    });

    it('should validate required fields', async () => {
      const incompleteData = {
        blockId: testBlock.id,
        // Missing required fields
      };

      const response = await request(app.getHttpServer())
        .post('/api/v1/panen/upload')
        .set('Authorization', `Bearer ${mandorToken}`)
        .send(incompleteData)
        .expect(400);

      expect(response.body.message).toContain('validation failed');
    });

    it('should fail with invalid employee', async () => {
      const harvestData = {
        blockId: testBlock.id,
        harvestDate: '2024-08-24',
        employees: [
          {
            employeeId: 'invalid-employee-id',
            tbsCount: 10,
            tbsWeight: 250.5
          }
        ],
        totalTbs: 10,
        totalWeight: 250.5
      };

      await request(app.getHttpServer())
        .post('/api/v1/panen/upload')
        .set('Authorization', `Bearer ${mandorToken}`)
        .send(harvestData)
        .expect(400);
    });

    it('should fail with unauthorized block access', async () => {
      // Create another block that mandor doesn't have access to
      const unauthorizedDivisi = await prisma.divisi.create({
        data: {
          id: 'unauthorized-divisi',
          name: 'Unauthorized Divisi',
          estateId: testEstate.id,
          isActive: true,
        }
      });

      const unauthorizedBlock = await prisma.block.create({
        data: {
          id: 'unauthorized-block',
          name: 'Unauthorized Block',
          afdeling: 'B',
          divisiId: unauthorizedDivisi.id,
          isActive: true,
        }
      });

      const harvestData = {
        blockId: unauthorizedBlock.id,
        harvestDate: '2024-08-24',
        employees: [
          {
            employeeId: testEmployees[0].id,
            tbsCount: 10,
            tbsWeight: 250.5
          }
        ],
        totalTbs: 10,
        totalWeight: 250.5
      };

      await request(app.getHttpServer())
        .post('/api/v1/panen/upload')
        .set('Authorization', `Bearer ${mandorToken}`)
        .send(harvestData)
        .expect(404);

      // Cleanup
      await prisma.block.delete({ where: { id: unauthorizedBlock.id } });
      await prisma.divisi.delete({ where: { id: unauthorizedDivisi.id } });
    });
  });

  describe('GET /api/v1/panen/approvals/pending', () => {
    beforeEach(async () => {
      // Create test harvest for approval tests
      await prisma.panen.create({
        data: {
          id: 'test-harvest-pending',
          panenNumber: 'PAN-20240824-TEST01',
          blockId: testBlock.id,
          mandorId: testMandor.id,
          harvestDate: new Date('2024-08-24'),
          totalTbs: 20,
          totalWeight: 500,
          status: PanenStatus.PENDING,
          syncStatus: 'SYNCED',
          version: 1,
        }
      });
    });

    it('should return pending approvals for asisten', async () => {
      const response = await request(app.getHttpServer())
        .get('/api/v1/panen/approvals/pending')
        .set('Authorization', `Bearer ${asistenToken}`)
        .expect(200);

      expect(response.body.approvals).toHaveLength(1);
      expect(response.body.approvals[0]).toMatchObject({
        id: 'test-harvest-pending',
        panenNumber: 'PAN-20240824-TEST01',
        totalTbs: 20,
        totalWeight: 500,
        mandor: {
          id: testMandor.id,
          fullName: testMandor.fullName
        }
      });

      expect(response.body.pagination).toMatchObject({
        page: 1,
        limit: 20,
        total: 1,
        pages: 1
      });
    });

    it('should return empty for unauthorized user', async () => {
      // Create user without divisi assignment
      const unauthorizedUser = await prisma.user.create({
        data: {
          id: 'unauthorized-asisten',
          email: 'unauthorized@test.com',
          username: 'unauthorized@test.com',
          fullName: 'Unauthorized Asisten',
          role: UserRole.ASISTEN,
          companyId: testCompany.id,
          password: '$2b$10$hashedpassword',
          isActive: true,
        }
      });

      const unauthorizedToken = jwtService.sign({
        sub: unauthorizedUser.id,
        username: unauthorizedUser.username,
        role: unauthorizedUser.role,
        companyId: unauthorizedUser.companyId,
      });

      await request(app.getHttpServer())
        .get('/api/v1/panen/approvals/pending')
        .set('Authorization', `Bearer ${unauthorizedToken}`)
        .expect(403);

      // Cleanup
      await prisma.user.delete({ where: { id: unauthorizedUser.id } });
    });
  });

  describe('PATCH /api/v1/panen/:id/approve', () => {
    let testHarvest: any;

    beforeEach(async () => {
      testHarvest = await prisma.panen.create({
        data: {
          id: 'test-harvest-approve',
          panenNumber: 'PAN-20240824-APPRV',
          blockId: testBlock.id,
          mandorId: testMandor.id,
          harvestDate: new Date('2024-08-24'),
          totalTbs: 30,
          totalWeight: 750,
          status: PanenStatus.PENDING,
          syncStatus: 'SYNCED',
          version: 1,
        }
      });
    });

    it('should successfully approve harvest', async () => {
      const approvalData = {
        approvalNotes: 'Approved by integration test',
        adjustments: {
          tbsCount: 28,
          tbsWeight: 700,
          reason: 'Minor adjustment after field verification'
        }
      };

      const response = await request(app.getHttpServer())
        .patch(`/api/v1/panen/${testHarvest.id}/approve`)
        .set('Authorization', `Bearer ${asistenToken}`)
        .send(approvalData)
        .expect(200);

      expect(response.body).toMatchObject({
        success: true,
        harvestId: testHarvest.id
      });

      // Verify database was updated
      const updatedHarvest = await prisma.panen.findUnique({
        where: { id: testHarvest.id }
      });

      expect(updatedHarvest.status).toBe(PanenStatus.APPROVED);
      expect(updatedHarvest.approvedBy).toBe(testAsisten.id);
      expect(updatedHarvest.approvalNotes).toBe(approvalData.approvalNotes);
      expect(updatedHarvest.totalTbs).toBe(28);
      expect(updatedHarvest.totalWeight).toBe(700);
      expect(updatedHarvest.version).toBe(2);

      // Verify approval record was created
      const approvalRecord = await prisma.panenApproval.findFirst({
        where: { panenId: testHarvest.id }
      });

      expect(approvalRecord).toBeTruthy();
      expect(approvalRecord.status).toBe(PanenStatus.APPROVED);
      expect(approvalRecord.asistenId).toBe(testAsisten.id);
    });

    it('should fail to approve already approved harvest', async () => {
      // First approve the harvest
      await prisma.panen.update({
        where: { id: testHarvest.id },
        data: {
          status: PanenStatus.APPROVED,
          approvedBy: testAsisten.id
        }
      });

      const approvalData = {
        approvalNotes: 'Trying to approve again'
      };

      await request(app.getHttpServer())
        .patch(`/api/v1/panen/${testHarvest.id}/approve`)
        .set('Authorization', `Bearer ${asistenToken}`)
        .send(approvalData)
        .expect(400);
    });

    it('should fail to approve non-existent harvest', async () => {
      const approvalData = {
        approvalNotes: 'Approving non-existent harvest'
      };

      await request(app.getHttpServer())
        .patch('/api/v1/panen/non-existent-id/approve')
        .set('Authorization', `Bearer ${asistenToken}`)
        .send(approvalData)
        .expect(404);
    });
  });

  describe('Real-time notifications and events', () => {
    it('should trigger notifications on harvest creation', async () => {
      // This would test WebSocket notifications and event handling
      // For now, we can at least verify the harvest is created
      const harvestData = {
        blockId: testBlock.id,
        harvestDate: '2024-08-24',
        employees: [
          {
            employeeId: testEmployees[0].id,
            tbsCount: 5,
            tbsWeight: 125
          }
        ],
        totalTbs: 5,
        totalWeight: 125,
        notes: 'Test for notifications'
      };

      const response = await request(app.getHttpServer())
        .post('/api/v1/panen/upload')
        .set('Authorization', `Bearer ${mandorToken}`)
        .send(harvestData)
        .expect(201);

      // In a full integration test, we would:
      // 1. Connect WebSocket client as asisten
      // 2. Verify notification was received
      // 3. Check notification was stored in database
      // 4. Verify Firebase push notification was sent (mocked)

      expect(response.body.status).toBe(PanenStatus.PENDING);
    });
  });

  describe('Performance and concurrency', () => {
    it('should handle concurrent harvest creation', async () => {
      const harvestRequests = Array.from({ length: 5 }, (_, i) => ({
        blockId: testBlock.id,
        harvestDate: '2024-08-24',
        employees: [
          {
            employeeId: testEmployees[0].id,
            tbsCount: i + 1,
            tbsWeight: (i + 1) * 25
          }
        ],
        totalTbs: i + 1,
        totalWeight: (i + 1) * 25,
        notes: `Concurrent test ${i + 1}`
      }));

      // Send all requests concurrently
      const promises = harvestRequests.map(data =>
        request(app.getHttpServer())
          .post('/api/v1/panen/upload')
          .set('Authorization', `Bearer ${mandorToken}`)
          .send(data)
      );

      const responses = await Promise.all(promises);

      // All should succeed
      responses.forEach(response => {
        expect(response.status).toBe(201);
        expect(response.body.panenNumber).toMatch(/^PAN-\d{8}-[A-Z0-9]{6}$/);
      });

      // Verify all were created with unique panen numbers
      const panenNumbers = responses.map(r => r.body.panenNumber);
      const uniquePanenNumbers = new Set(panenNumbers);
      expect(uniquePanenNumbers.size).toBe(5);

      // Verify in database
      const createdHarvests = await prisma.panen.findMany({
        where: {
          id: { in: responses.map(r => r.body.id) }
        }
      });
      expect(createdHarvests).toHaveLength(5);
    });
  });
});