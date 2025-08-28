import { Test, TestingModule } from '@nestjs/testing';
import { EventBus } from '@nestjs/cqrs';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { CreateHarvestHandler } from './create-harvest.handler';
import { CreateHarvestCommand } from '../commands/create-harvest.command';
import { UnitOfWork } from '../../core/database/unit-of-work.service';
import { LoggingCoreService } from '../../core/logging/logging-core.service';
import { HarvestCreatedEvent } from '../events/harvest-created.event';
import { PanenStatus } from '@prisma/client';

describe('CreateHarvestHandler', () => {
  let handler: CreateHarvestHandler;
  let unitOfWork: jest.Mocked<UnitOfWork>;
  let loggingService: jest.Mocked<LoggingCoreService>;
  let eventBus: jest.Mocked<EventBus>;

  // Mock transaction manager
  const mockTx = {
    block: {
      findFirst: jest.fn(),
    },
    employee: {
      findMany: jest.fn(),
    },
    panen: {
      create: jest.fn(),
    },
    tBS: {
      createMany: jest.fn(),
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CreateHarvestHandler,
        {
          provide: UnitOfWork,
          useValue: {
            transaction: jest.fn(),
          },
        },
        {
          provide: LoggingCoreService,
          useValue: {
            auditLog: jest.fn(),
          },
        },
        {
          provide: EventBus,
          useValue: {
            publish: jest.fn(),
          },
        },
      ],
    }).compile();

    handler = module.get<CreateHarvestHandler>(CreateHarvestHandler);
    unitOfWork = module.get(UnitOfWork);
    loggingService = module.get(LoggingCoreService);
    eventBus = module.get(EventBus);

    // Setup transaction mock
    unitOfWork.transaction.mockImplementation((callback) => callback(mockTx as any));
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('execute', () => {
    const validCommand = new CreateHarvestCommand(
      'block-123',
      'mandor-123',
      new Date('2024-08-24'),
      [
        {
          employeeId: 'emp-123',
          tbsCount: 10,
          tbsWeight: 250.5,
        },
        {
          employeeId: 'emp-456',
          tbsCount: 15,
          tbsWeight: 375.0,
        },
      ],
      25,
      625.5,
      'Test harvest notes'
    );

    const mockBlock = {
      id: 'block-123',
      name: 'Block A1',
      divisi: {
        id: 'divisi-123',
        estate: {
          id: 'estate-123',
          companyId: 'company-123',
          company: {
            id: 'company-123',
            name: 'PT Agrinova',
          },
        },
      },
    };

    const mockEmployees = [
      {
        id: 'emp-123',
        name: 'Employee 1',
        isActive: true,
        companyId: 'company-123',
      },
      {
        id: 'emp-456',
        name: 'Employee 2',
        isActive: true,
        companyId: 'company-123',
      },
    ];

    it('should successfully create harvest with valid data', async () => {
      // Arrange
      mockTx.block.findFirst.mockResolvedValue(mockBlock);
      mockTx.employee.findMany.mockResolvedValue(mockEmployees);
      mockTx.panen.create.mockResolvedValue({
        id: 'harvest-123',
        panenNumber: 'PAN-20240824-ABC123',
        ...validCommand,
      });
      mockTx.tBS.createMany.mockResolvedValue({ count: 2 });

      // Act
      const result = await handler.execute(validCommand);

      // Assert
      expect(result).toEqual({
        harvestId: 'harvest-123',
        panenNumber: expect.stringMatching(/^PAN-\d{8}-[A-Z0-9]{6}$/),
      });

      expect(mockTx.block.findFirst).toHaveBeenCalledWith({
        where: {
          id: 'block-123',
          divisi: {
            assignments: {
              some: {
                userId: 'mandor-123',
                isActive: true,
              },
            },
          },
        },
        include: expect.any(Object),
      });

      expect(mockTx.employee.findMany).toHaveBeenCalledWith({
        where: {
          id: { in: ['emp-123', 'emp-456'] },
          isActive: true,
          companyId: 'company-123',
        },
      });

      expect(mockTx.panen.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          blockId: 'block-123',
          mandorId: 'mandor-123',
          harvestDate: validCommand.harvestDate,
          totalTBS: 25,
          totalWeight: 625.5,
          status: PanenStatus.PENDING,
          syncStatus: 'SYNCED',
          version: 1,
        }),
      });

      expect(mockTx.tBS.createMany).toHaveBeenCalledWith({
        data: expect.arrayContaining([
          expect.objectContaining({
            employeeId: 'emp-123',
            tbsCount: 10,
            tbsWeight: 250.5,
          }),
          expect.objectContaining({
            employeeId: 'emp-456',
            tbsCount: 15,
            tbsWeight: 375.0,
          }),
        ]),
      });

      expect(loggingService.auditLog).toHaveBeenCalledWith({
        action: 'CREATE_HARVEST',
        entityType: 'Panen',
        entityId: expect.any(String),
        userId: 'mandor-123',
        companyId: 'company-123',
        message: expect.stringContaining('Created harvest'),
        newValues: expect.any(Object),
      });

      expect(eventBus.publish).toHaveBeenCalledWith(
        expect.any(HarvestCreatedEvent)
      );
    });

    it('should throw NotFoundException when block not found', async () => {
      // Arrange
      mockTx.block.findFirst.mockResolvedValue(null);

      // Act & Assert
      await expect(handler.execute(validCommand)).rejects.toThrow(
        new NotFoundException('Block not found or mandor does not have access')
      );

      expect(mockTx.employee.findMany).not.toHaveBeenCalled();
      expect(mockTx.panen.create).not.toHaveBeenCalled();
    });

    it('should throw BadRequestException when employee is invalid', async () => {
      // Arrange
      mockTx.block.findFirst.mockResolvedValue(mockBlock);
      mockTx.employee.findMany.mockResolvedValue([mockEmployees[0]]); // Missing one employee

      // Act & Assert
      await expect(handler.execute(validCommand)).rejects.toThrow(
        new BadRequestException('One or more employees are invalid or inactive')
      );

      expect(mockTx.panen.create).not.toHaveBeenCalled();
    });

    it('should handle database transaction errors', async () => {
      // Arrange
      mockTx.block.findFirst.mockResolvedValue(mockBlock);
      mockTx.employee.findMany.mockResolvedValue(mockEmployees);
      mockTx.panen.create.mockRejectedValue(new Error('Database error'));

      // Act & Assert
      await expect(handler.execute(validCommand)).rejects.toThrow('Database error');
    });

    it('should generate unique panen numbers', async () => {
      // Arrange
      mockTx.block.findFirst.mockResolvedValue(mockBlock);
      mockTx.employee.findMany.mockResolvedValue(mockEmployees);
      
      const mockHarvest1 = { id: 'harvest-1', panenNumber: 'PAN-20240824-ABC123' };
      const mockHarvest2 = { id: 'harvest-2', panenNumber: 'PAN-20240824-DEF456' };
      
      mockTx.panen.create
        .mockResolvedValueOnce(mockHarvest1)
        .mockResolvedValueOnce(mockHarvest2);

      // Act
      const result1 = await handler.execute(validCommand);
      const result2 = await handler.execute(validCommand);

      // Assert
      expect(result1.panenNumber).not.toEqual(result2.panenNumber);
      expect(result1.panenNumber).toMatch(/^PAN-\d{8}-[A-Z0-9]{6}$/);
      expect(result2.panenNumber).toMatch(/^PAN-\d{8}-[A-Z0-9]{6}$/);
    });

    it('should handle coordinates when provided', async () => {
      // Arrange
      const commandWithCoordinates = new CreateHarvestCommand(
        validCommand.blockId,
        validCommand.mandorId,
        validCommand.harvestDate,
        validCommand.employees,
        validCommand.totalTBS,
        validCommand.totalWeight,
        validCommand.notes,
        validCommand.clientTimestamp,
        'device-123',
        { latitude: -6.2088, longitude: 106.8456 }
      );

      mockTx.block.findFirst.mockResolvedValue(mockBlock);
      mockTx.employee.findMany.mockResolvedValue(mockEmployees);
      mockTx.panen.create.mockResolvedValue({
        id: 'harvest-123',
        panenNumber: 'PAN-20240824-ABC123',
      });

      // Act
      await handler.execute(commandWithCoordinates);

      // Assert
      expect(mockTx.panen.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          coordinates: JSON.stringify({ latitude: -6.2088, longitude: 106.8456 }),
          deviceId: 'device-123',
        }),
      });
    });
  });

  describe('Integration with logging and events', () => {
    it('should log audit trail on successful creation', async () => {
      // Arrange
      const mockBlock = {
        id: 'block-123',
        name: 'Block A1',
        divisi: {
          estate: { companyId: 'company-123' },
        },
      };

      mockTx.block.findFirst.mockResolvedValue(mockBlock);
      mockTx.employee.findMany.mockResolvedValue([
        { id: 'emp-123', isActive: true, companyId: 'company-123' },
      ]);
      mockTx.panen.create.mockResolvedValue({
        id: 'harvest-123',
        panenNumber: 'PAN-20240824-ABC123',
      });

      const command = new CreateHarvestCommand(
        'block-123',
        'mandor-123',
        new Date(),
        [{ employeeId: 'emp-123', tbsCount: 10, tbsWeight: 250 }],
        10,
        250
      );

      // Act
      await handler.execute(command);

      // Assert
      expect(loggingService.auditLog).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'CREATE_HARVEST',
          entityType: 'Panen',
          userId: 'mandor-123',
          companyId: 'company-123',
        })
      );
    });

    it('should publish domain event on successful creation', async () => {
      // Arrange
      const mockBlock = {
        id: 'block-123',
        divisi: { estate: { companyId: 'company-123' } },
      };

      mockTx.block.findFirst.mockResolvedValue(mockBlock);
      mockTx.employee.findMany.mockResolvedValue([
        { id: 'emp-123', isActive: true, companyId: 'company-123' },
      ]);
      mockTx.panen.create.mockResolvedValue({
        id: 'harvest-123',
        panenNumber: 'PAN-20240824-ABC123',
      });

      const command = new CreateHarvestCommand(
        'block-123',
        'mandor-123',
        new Date(),
        [{ employeeId: 'emp-123', tbsCount: 10, tbsWeight: 250 }],
        10,
        250
      );

      // Act
      await handler.execute(command);

      // Assert
      expect(eventBus.publish).toHaveBeenCalledWith(
        expect.any(HarvestCreatedEvent)
      );

      const publishedEvent = eventBus.publish.mock.calls[0][0] as HarvestCreatedEvent;
      expect(publishedEvent.harvestId).toBe('harvest-123');
      expect(publishedEvent.panenNumber).toBe('PAN-20240824-ABC123');
      expect(publishedEvent.mandorId).toBe('mandor-123');
      expect(publishedEvent.companyId).toBe('company-123');
    });
  });
});