jest.mock('nodemailer', () => ({
  __esModule: true,
  default: { createTransport: jest.fn() },
}));

import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import nodemailer from 'nodemailer';
import { EmailService } from '../../../../src/modules/email/email.service.js';

type MailMessage = Record<string, unknown>;

const smtpValues: Record<string, string> = {
  SMTP_HOST: 'mail.example.test',
  SMTP_PORT: '1025',
  SMTP_SECURE: 'false',
  SMTP_USER: '',
  SMTP_PASSWORD: '',
  SMTP_FROM: 'MiracleShine <no-reply@example.test>',
  ADMIN_NOTIFICATION_EMAIL: 'owner@example.test',
};

describe('EmailService', () => {
  let configValues: Record<string, string | undefined>;
  let sendMail: jest.MockedFunction<
    (message: MailMessage) => Promise<{ messageId: string }>
  >;
  let service: EmailService;
  let loggerError: jest.SpyInstance;
  let loggerWarn: jest.SpyInstance;

  beforeEach(async () => {
    configValues = { ...smtpValues };
    sendMail = jest
      .fn<(message: MailMessage) => Promise<{ messageId: string }>>()
      .mockResolvedValue({ messageId: 'message-1' });
    const transport = { sendMail };
    jest.mocked(nodemailer.createTransport).mockReset();
    jest
      .mocked(nodemailer.createTransport)
      .mockReturnValue(
        transport as ReturnType<typeof nodemailer.createTransport>,
      );
    loggerError = jest
      .spyOn(Logger.prototype, 'error')
      .mockImplementation(() => undefined);
    loggerWarn = jest
      .spyOn(Logger.prototype, 'warn')
      .mockImplementation(() => undefined);

    const module = await Test.createTestingModule({
      providers: [
        EmailService,
        {
          provide: ConfigService,
          useValue: { get: jest.fn((key: string) => configValues[key]) },
        },
      ],
    }).compile();
    service = module.get(EmailService);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('sends an organized quote notification with the request details', async () => {
    await service.notifyQuoteRequest({
      customerName: 'Ava Smith',
      customerEmail: 'ava@example.test',
      customerPhone: null,
      serviceName: 'Residential Cleaning',
      propertyType: 'HOUSE',
      squareFootage: 1800,
      bedrooms: 3,
      bathrooms: '2.0',
      streetAddress: '100 Main Street',
      city: 'Edmonds',
      state: 'WA',
      postalCode: '98020',
      preferredDate: new Date('2026-12-01T00:00:00.000Z'),
      preferredTime: new Date('1970-01-01T09:30:00.000Z'),
      notes: '<Please focus on the kitchen.>',
      submittedAt: new Date('2026-11-30T12:00:00.000Z'),
    });

    expect(nodemailer.createTransport).toHaveBeenCalledWith({
      host: 'mail.example.test',
      port: 1025,
      secure: false,
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 15_000,
    });
    expect(sendMail).toHaveBeenCalledTimes(1);
    const sentMessage = sendMail.mock.calls[0]?.[0];
    expect(sentMessage).toMatchObject({
      from: 'MiracleShine <no-reply@example.test>',
      to: 'owner@example.test',
      replyTo: 'ava@example.test',
      subject: 'New Quote Request - Ava Smith',
    });
    expect(sentMessage.text).toEqual(
      expect.stringContaining('Service: Residential Cleaning'),
    );
    expect(sentMessage.text).toEqual(
      expect.stringContaining('Preferred time: 09:30'),
    );
    expect(sentMessage.html).toEqual(
      expect.stringContaining('&lt;Please focus on the kitchen.&gt;'),
    );
  });

  it('sends contact notifications to the configured administrator', async () => {
    await service.notifyContactMessage({
      customerName: 'Jamie Taylor',
      email: 'jamie@example.test',
      phone: '425-555-0101',
      subject: 'Office cleaning',
      message: 'Please contact me about weekly cleaning.',
      submittedAt: new Date('2026-11-30T12:00:00.000Z'),
    });

    const sentMessage = sendMail.mock.calls[0]?.[0];
    expect(sentMessage).toMatchObject({
      to: 'owner@example.test',
      replyTo: 'jamie@example.test',
      subject: 'New Contact Message - Jamie Taylor',
    });
    expect(sentMessage.text).toEqual(
      expect.stringContaining('Please contact me about weekly cleaning.'),
    );
  });

  it('does not attempt delivery when required configuration is missing', async () => {
    configValues.ADMIN_NOTIFICATION_EMAIL = '';

    await service.notifyContactMessage({
      customerName: 'Jamie Taylor',
      email: 'jamie@example.test',
      phone: null,
      subject: 'Office cleaning',
      message: 'Please contact me about weekly cleaning.',
      submittedAt: new Date('2026-11-30T12:00:00.000Z'),
    });

    expect(nodemailer.createTransport).not.toHaveBeenCalled();
    expect(sendMail).not.toHaveBeenCalled();
    expect(loggerWarn).toHaveBeenCalledWith(
      expect.stringContaining('Email notification skipped'),
    );
  });

  it('logs delivery failures without rejecting submissions', async () => {
    sendMail.mockRejectedValue(new Error('smtp unavailable'));

    await expect(
      service.notifyContactMessage({
        customerName: 'Jamie Taylor',
        email: 'jamie@example.test',
        phone: null,
        subject: 'Office cleaning',
        message: 'Please contact me about weekly cleaning.',
        submittedAt: new Date('2026-11-30T12:00:00.000Z'),
      }),
    ).resolves.toBeUndefined();

    expect(loggerError).toHaveBeenCalledWith(
      'Administrator contact message email delivery failed (Error).',
    );
  });
});
