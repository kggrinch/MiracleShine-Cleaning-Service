jest.mock('../../../../src/prisma/prisma.service.js', () => ({
  PrismaService: class PrismaService {},
}));
jest.mock('@nestjs/schedule', () => ({
  Cron: () => () => undefined,
}));

import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { PrismaService } from '../../../../src/prisma/prisma.service.js';
import { ArchiveService } from '../../../../src/modules/archive/archive.service.js';

const DAY_IN_MILLISECONDS = 24 * 60 * 60 * 1000;
const NOW = new Date('2026-11-30T00:00:00.000Z');

const createPrismaMock = () => ({
  $transaction: jest.fn((operations: Promise<unknown>[]) =>
    Promise.all(operations),
  ),
  quoteRequest: {
    updateMany: jest.fn(),
    deleteMany: jest.fn(),
  },
  contactMessage: {
    updateMany: jest.fn(),
    deleteMany: jest.fn(),
  },
  review: {
    updateMany: jest.fn(),
    deleteMany: jest.fn(),
  },
});

describe('ArchiveService', () => {
  let prisma: ReturnType<typeof createPrismaMock>;
  let config: { get: jest.Mock };
  let service: ArchiveService;

  beforeEach(async () => {
    jest.useFakeTimers().setSystemTime(NOW);
    prisma = createPrismaMock();
    config = { get: jest.fn(() => undefined) };

    for (const model of [
      prisma.quoteRequest,
      prisma.contactMessage,
      prisma.review,
    ]) {
      model.updateMany.mockResolvedValue({ count: 0 });
      model.deleteMany.mockResolvedValue({ count: 0 });
    }

    const module = await Test.createTestingModule({
      providers: [
        ArchiveService,
        { provide: PrismaService, useValue: prisma },
        { provide: ConfigService, useValue: config },
      ],
    }).compile();
    service = module.get(ArchiveService);
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('archives only final records after 30 days and deletes them 90 days after archiving', async () => {
    await service.cleanupFinalizedRecords();

    const archiveCutoff = new Date(NOW.getTime() - 30 * DAY_IN_MILLISECONDS);
    const deleteCutoff = new Date(NOW.getTime() - 90 * DAY_IN_MILLISECONDS);

    expect(prisma.quoteRequest.updateMany).toHaveBeenCalledWith({
      where: {
        status: 'REJECTED',
        archivedAt: null,
        updatedAt: { lte: archiveCutoff },
      },
      data: { archivedAt: NOW },
    });
    expect(prisma.contactMessage.updateMany).toHaveBeenCalledWith({
      where: {
        status: 'CLOSED',
        archivedAt: null,
        updatedAt: { lte: archiveCutoff },
      },
      data: { archivedAt: NOW },
    });
    expect(prisma.review.updateMany).toHaveBeenCalledWith({
      where: {
        status: 'REJECTED',
        archivedAt: null,
        updatedAt: { lte: archiveCutoff },
      },
      data: { archivedAt: NOW },
    });
    expect(prisma.quoteRequest.deleteMany).toHaveBeenCalledWith({
      where: { status: 'REJECTED', archivedAt: { lte: deleteCutoff } },
    });
    expect(prisma.contactMessage.deleteMany).toHaveBeenCalledWith({
      where: { status: 'CLOSED', archivedAt: { lte: deleteCutoff } },
    });
    expect(prisma.review.deleteMany).toHaveBeenCalledWith({
      where: { status: 'REJECTED', archivedAt: { lte: deleteCutoff } },
    });
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
  });

  it('rejects invalid retention configuration', async () => {
    config.get.mockImplementation((key: string) =>
      key === 'ARCHIVE_AFTER_DAYS' ? '0' : undefined,
    );

    await expect(
      Test.createTestingModule({
        providers: [
          ArchiveService,
          { provide: PrismaService, useValue: prisma },
          { provide: ConfigService, useValue: config },
        ],
      }).compile(),
    ).rejects.toThrow('ARCHIVE_AFTER_DAYS must be a positive integer.');
  });
});
