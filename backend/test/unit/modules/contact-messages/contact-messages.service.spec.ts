jest.mock('../../../../src/prisma/prisma.service.js', () => ({
  PrismaService: class PrismaService {},
}));

import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { PrismaService } from '../../../../src/prisma/prisma.service.js';
import { EmailService } from '../../../../src/modules/email/email.service.js';
import { ContactMessagesService } from '../../../../src/modules/contact-messages/contact-messages.service.js';

const createPrismaMock = () => ({
  contactMessage: {
    create: jest.fn(),
    findMany: jest.fn(),
    findUnique: jest.fn(),
    update: jest.fn(),
    updateMany: jest.fn(),
  },
});

describe('ContactMessagesService', () => {
  let prisma: ReturnType<typeof createPrismaMock>;
  let emailService: { notifyContactMessage: jest.Mock };
  let service: ContactMessagesService;

  beforeEach(async () => {
    prisma = createPrismaMock();
    emailService = {
      notifyContactMessage: jest.fn().mockResolvedValue(undefined),
    };
    const module = await Test.createTestingModule({
      providers: [
        ContactMessagesService,
        { provide: PrismaService, useValue: prisma },
        { provide: EmailService, useValue: emailService },
      ],
    }).compile();
    service = module.get(ContactMessagesService);
  });

  it('creates a normalized new contact message', async () => {
    const createdMessage = {
      id: 'message-1',
      customerName: 'Ava Smith',
      email: 'ava@example.com',
      phone: null,
      subject: 'Estimate',
      message: 'Please contact me about cleaning.',
      createdAt: new Date('2026-01-01T12:00:00.000Z'),
    };
    prisma.contactMessage.create.mockResolvedValue(createdMessage);

    await expect(
      service.create({
        customerName: ' Ava Smith ',
        email: ' AVA@EXAMPLE.COM ',
        subject: ' Estimate ',
        message: ' Please contact me about cleaning. ',
      }),
    ).resolves.toBe(createdMessage);

    expect(prisma.contactMessage.create).toHaveBeenCalledWith({
      data: {
        userId: null,
        customerName: 'Ava Smith',
        email: 'ava@example.com',
        phone: null,
        subject: 'Estimate',
        message: 'Please contact me about cleaning.',
        status: 'NEW',
      },
    });
    expect(emailService.notifyContactMessage).toHaveBeenCalledWith({
      customerName: 'Ava Smith',
      email: 'ava@example.com',
      phone: null,
      subject: 'Estimate',
      message: 'Please contact me about cleaning.',
      submittedAt: createdMessage.createdAt,
    });
  });

  it('retrieves a contact message or reports that it is missing', async () => {
    prisma.contactMessage.findUnique.mockResolvedValue(null);

    await expect(service.findOne('missing')).rejects.toThrow(NotFoundException);
  });

  it('updates status through a guarded database write', async () => {
    prisma.contactMessage.findUnique
      .mockResolvedValueOnce({
        id: 'message-1',
        status: 'NEW',
        archivedAt: null,
      })
      .mockResolvedValueOnce({
        id: 'message-1',
        status: 'READ',
        archivedAt: null,
      });
    prisma.contactMessage.updateMany.mockResolvedValue({ count: 1 });

    await expect(
      service.updateStatus('message-1', { status: 'READ' }),
    ).resolves.toMatchObject({ status: 'READ' });
    expect(prisma.contactMessage.updateMany).toHaveBeenCalledWith({
      where: { id: 'message-1', status: 'NEW', archivedAt: null },
      data: { status: 'READ' },
    });
  });

  it('excludes closed and archived messages from the active inbox', async () => {
    prisma.contactMessage.findMany.mockResolvedValue([]);

    await service.findAll();

    expect(prisma.contactMessage.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { status: { not: 'CLOSED' }, archivedAt: null },
      }),
    );
  });

  it('lists closed messages, including archived history, on request', async () => {
    prisma.contactMessage.findMany.mockResolvedValue([]);

    await service.findAll('CLOSED');

    expect(prisma.contactMessage.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { status: 'CLOSED' } }),
    );
  });

  it('archives a closed message and preserves its status', async () => {
    const archivedAt = new Date('2026-11-30T00:00:00.000Z');
    jest.useFakeTimers().setSystemTime(archivedAt);
    prisma.contactMessage.findUnique
      .mockResolvedValueOnce({
        id: 'message-1',
        status: 'CLOSED',
        archivedAt: null,
      })
      .mockResolvedValueOnce({
        id: 'message-1',
        status: 'CLOSED',
        archivedAt,
      });
    prisma.contactMessage.updateMany.mockResolvedValue({ count: 1 });

    try {
      await expect(service.archiveClosed('message-1')).resolves.toMatchObject({
        status: 'CLOSED',
        archivedAt,
      });
      expect(prisma.contactMessage.updateMany).toHaveBeenCalledWith({
        where: { id: 'message-1', status: 'CLOSED', archivedAt: null },
        data: { archivedAt },
      });
    } finally {
      jest.useRealTimers();
    }
  });

  it('refuses to archive a message that is not closed', async () => {
    prisma.contactMessage.findUnique.mockResolvedValue({
      id: 'message-1',
      status: 'READ',
      archivedAt: null,
    });

    await expect(service.archiveClosed('message-1')).rejects.toThrow(
      'Only closed messages can be archived.',
    );
    expect(prisma.contactMessage.updateMany).not.toHaveBeenCalled();
  });

  it('does not reopen closed messages', async () => {
    prisma.contactMessage.findUnique.mockResolvedValue({
      id: 'message-1',
      status: 'CLOSED',
      archivedAt: null,
    });

    await expect(
      service.updateStatus('message-1', { status: 'READ' }),
    ).rejects.toThrow(BadRequestException);
    expect(prisma.contactMessage.updateMany).not.toHaveBeenCalled();
  });

  it('propagates database errors from contact submission', async () => {
    const failure = new Error('database unavailable');
    prisma.contactMessage.create.mockRejectedValue(failure);

    await expect(
      service.create({
        customerName: 'Ava Smith',
        email: 'ava@example.com',
        subject: 'Estimate',
        message: 'Please contact me about cleaning.',
      }),
    ).rejects.toBe(failure);
  });
});
