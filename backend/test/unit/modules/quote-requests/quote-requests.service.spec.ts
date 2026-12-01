jest.mock('../../../../src/prisma/prisma.service.js', () => ({
  PrismaService: class PrismaService {},
}));

import {
  BadRequestException,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { PrismaService } from '../../../../src/prisma/prisma.service.js';
import { EmailService } from '../../../../src/modules/email/email.service.js';
import { QuoteRequestsService } from '../../../../src/modules/quote-requests/quote-requests.service.js';

const createPrismaMock = () => ({
  service: { findUnique: jest.fn(), findFirst: jest.fn() },
  quoteRequest: {
    findMany: jest.fn(),
    findUnique: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    updateMany: jest.fn(),
  },
});

describe('QuoteRequestsService', () => {
  let prisma: ReturnType<typeof createPrismaMock>;
  let emailService: { notifyQuoteRequest: jest.Mock };
  let service: QuoteRequestsService;

  beforeEach(async () => {
    prisma = createPrismaMock();
    emailService = {
      notifyQuoteRequest: jest.fn().mockResolvedValue(undefined),
    };
    const module = await Test.createTestingModule({
      providers: [
        QuoteRequestsService,
        { provide: PrismaService, useValue: prisma },
        { provide: EmailService, useValue: emailService },
      ],
    }).compile();
    service = module.get(QuoteRequestsService);
  });

  const quoteDto = {
    serviceId: 'service-1',
    customerFirstName: ' Ava ',
    customerLastName: ' Smith ',
    customerEmail: ' AVA@EXAMPLE.COM ',
    propertyType: 'HOUSE' as const,
    streetAddress: '  1 Main St ',
    city: ' Seattle ',
    state: ' WA ',
    postalCode: ' 98101 ',
  };

  it('creates a pending quote with normalized values and the selected active service', async () => {
    prisma.service.findUnique.mockResolvedValue({
      id: 'service-1',
      isActive: true,
    });
    const createdQuote = {
      id: 'quote-1',
      customerFirstName: 'Ava',
      customerLastName: 'Smith',
      customerEmail: 'ava@example.com',
      customerPhone: null,
      service: { name: 'Residential Cleaning' },
      propertyType: 'HOUSE',
      squareFootage: null,
      bedrooms: null,
      bathrooms: null,
      streetAddress: '1 Main St',
      city: 'Seattle',
      state: 'WA',
      postalCode: '98101',
      preferredDate: null,
      preferredTime: null,
      notes: null,
      createdAt: new Date('2026-01-01T12:00:00.000Z'),
    };
    prisma.quoteRequest.create.mockResolvedValue(createdQuote);

    await expect(service.create(quoteDto, 'user-1')).resolves.toBe(
      createdQuote,
    );

    expect(prisma.quoteRequest.create).toHaveBeenCalledWith({
      data: {
        userId: 'user-1',
        serviceId: 'service-1',
        customerFirstName: 'Ava',
        customerLastName: 'Smith',
        customerEmail: 'ava@example.com',
        customerPhone: null,
        propertyType: 'HOUSE',
        squareFootage: null,
        bedrooms: null,
        bathrooms: null,
        streetAddress: '1 Main St',
        city: 'Seattle',
        state: 'WA',
        postalCode: '98101',
        preferredDate: null,
        preferredTime: null,
        notes: null,
      },
      include: { service: true },
    });
    expect(emailService.notifyQuoteRequest).toHaveBeenCalledWith({
      customerName: 'Ava Smith',
      customerEmail: 'ava@example.com',
      customerPhone: null,
      serviceName: 'Residential Cleaning',
      propertyType: 'HOUSE',
      squareFootage: null,
      bedrooms: null,
      bathrooms: null,
      streetAddress: '1 Main St',
      city: 'Seattle',
      state: 'WA',
      postalCode: '98101',
      preferredDate: null,
      preferredTime: null,
      notes: null,
      submittedAt: createdQuote.createdAt,
    });
  });

  it('stores optional preferred date and time as UTC date-only/time values', async () => {
    prisma.service.findUnique.mockResolvedValue({
      id: 'service-1',
      isActive: true,
    });
    prisma.quoteRequest.create.mockResolvedValue({
      id: 'quote-1',
      customerFirstName: 'Ava',
      customerLastName: 'Smith',
      customerEmail: 'ava@example.com',
      customerPhone: null,
      service: { name: 'Residential Cleaning' },
      propertyType: 'HOUSE',
      squareFootage: null,
      bedrooms: null,
      bathrooms: null,
      streetAddress: '1 Main St',
      city: 'Seattle',
      state: 'WA',
      postalCode: '98101',
      preferredDate: new Date('2026-03-15T00:00:00.000Z'),
      preferredTime: new Date('1970-01-01T09:30:00.000Z'),
      notes: null,
      createdAt: new Date('2026-01-01T12:00:00.000Z'),
    });

    await service.create({
      ...quoteDto,
      preferredDate: '2026-03-15',
      preferredTime: '09:30',
    });

    expect(prisma.quoteRequest.create).toHaveBeenCalledWith({
      data: {
        userId: null,
        serviceId: 'service-1',
        customerFirstName: 'Ava',
        customerLastName: 'Smith',
        customerEmail: 'ava@example.com',
        customerPhone: null,
        propertyType: 'HOUSE',
        squareFootage: null,
        bedrooms: null,
        bathrooms: null,
        streetAddress: '1 Main St',
        city: 'Seattle',
        state: 'WA',
        postalCode: '98101',
        preferredDate: new Date('2026-03-15T00:00:00.000Z'),
        preferredTime: new Date('1970-01-01T09:30:00.000Z'),
        notes: null,
      },
      include: { service: true },
    });
  });

  it('rejects missing or inactive services', async () => {
    prisma.service.findUnique.mockResolvedValue({
      id: 'service-1',
      isActive: false,
    });

    await expect(service.create(quoteDto)).rejects.toThrow(BadRequestException);
    expect(prisma.quoteRequest.create).not.toHaveBeenCalled();
  });

  it('rejects a quote without a service reference', async () => {
    await expect(
      service.create({ ...quoteDto, serviceId: '' }),
    ).rejects.toThrow(BadRequestException);
  });

  it('limits customer quote history to the authenticated user', async () => {
    prisma.quoteRequest.findMany.mockResolvedValue([]);

    await service.findCustomerQuotes('user-1');

    expect(prisma.quoteRequest.findMany).toHaveBeenCalledWith({
      where: { userId: 'user-1' },
      orderBy: { createdAt: 'desc' },
      include: { service: true },
    });
  });

  it('excludes archived quotes from the administrator list', async () => {
    prisma.quoteRequest.findMany.mockResolvedValue([]);

    await service.findAllAdmin();

    expect(prisma.quoteRequest.findMany).toHaveBeenCalledWith({
      where: { archivedAt: null },
      orderBy: { createdAt: 'desc' },
      include: {
        service: true,
        user: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
            phone: true,
            role: true,
            isActive: true,
            createdAt: true,
          },
        },
      },
    });
  });

  it('rejects access to another customer quote', async () => {
    prisma.quoteRequest.findUnique.mockResolvedValue({
      id: 'quote-1',
      userId: 'owner-1',
    });

    await expect(service.findOne('quote-1', 'user-2')).rejects.toThrow(
      NotFoundException,
    );
  });

  it('returns an admin quote without customer ownership filtering', async () => {
    const quote = { id: 'quote-1', userId: 'owner-1' };
    prisma.quoteRequest.findUnique.mockResolvedValue(quote);

    await expect(service.findOne('quote-1', undefined, true)).resolves.toBe(
      quote,
    );
  });

  it('declines a customer quote when cancelling it', async () => {
    prisma.quoteRequest.findUnique.mockResolvedValue({
      id: 'quote-1',
      userId: 'user-1',
      status: 'PENDING',
    });
    prisma.quoteRequest.updateMany.mockResolvedValue({ count: 1 });
    prisma.quoteRequest.findUnique
      .mockResolvedValueOnce({
        id: 'quote-1',
        userId: 'user-1',
        status: 'PENDING',
      })
      .mockResolvedValueOnce({
        id: 'quote-1',
        status: 'REJECTED',
      });

    await service.cancel('quote-1', 'user-1');

    expect(prisma.quoteRequest.updateMany).toHaveBeenCalledWith({
      where: { id: 'quote-1', status: 'PENDING', archivedAt: null },
      data: { status: 'REJECTED' },
    });
  });

  it('rejects a disallowed administrator quote status transition', async () => {
    prisma.quoteRequest.findUnique.mockResolvedValue({
      id: 'quote-1',
      status: 'PENDING',
    });

    await expect(
      service.updateStatus('quote-1', { status: 'PENDING' }, undefined, true),
    ).rejects.toThrow(BadRequestException);
    expect(prisma.quoteRequest.update).not.toHaveBeenCalled();
  });

  it('does not allow customers to update statuses through the admin operation', async () => {
    prisma.quoteRequest.findUnique.mockResolvedValue({
      id: 'quote-1',
      userId: 'user-1',
      status: 'PENDING',
    });

    await expect(
      service.updateStatus('quote-1', { status: 'SENT' }, 'user-1'),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('throws when an operation references a missing quote', async () => {
    prisma.quoteRequest.findUnique.mockResolvedValue(null);

    await expect(service.findOne('missing')).rejects.toThrow(NotFoundException);
  });
});
