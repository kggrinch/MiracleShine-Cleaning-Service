import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PartialType } from '@nestjs/mapped-types';
import {
  IsEmail,
  IsEnum,
  IsOptional,
  IsString,
  MinLength,
} from 'class-validator';
import { PrismaService } from '../../prisma/prisma.service.js';
import { EmailService } from '../email/email.service.js';

/** Contact form fields accepted from anonymous or signed-in visitors. */
export class CreateContactMessageDto {
  @IsString()
  @MinLength(2)
  customerName!: string;

  @IsEmail()
  email!: string;

  @IsOptional()
  @IsString()
  phone?: string;

  @IsString()
  @MinLength(2)
  subject!: string;

  @IsString()
  @MinLength(10)
  message!: string;
}

export class UpdateContactMessageStatusDto {
  @IsEnum(['NEW', 'READ', 'RESPONDED', 'CLOSED'])
  status!: 'NEW' | 'READ' | 'RESPONDED' | 'CLOSED';
}

export class UpdateContactMessageDto extends PartialType(
  CreateContactMessageDto,
) {}

@Injectable()
/** Store contact submissions and provide admin review/status operations. */
export class ContactMessagesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly emailService: EmailService,
  ) {}

  /** Normalize and store a visitor's submission, linking an account when available. */
  async create(dto: CreateContactMessageDto, userId?: string) {
    const message = await this.prisma.contactMessage.create({
      data: {
        userId: userId ?? null,
        customerName: dto.customerName.trim(),
        email: dto.email.trim().toLowerCase(),
        phone: dto.phone?.trim() || null,
        subject: dto.subject.trim(),
        message: dto.message.trim(),
        status: 'NEW',
      },
    });

    await this.emailService.notifyContactMessage({
      customerName: message.customerName,
      email: message.email,
      phone: message.phone,
      subject: message.subject,
      message: message.message,
      submittedAt: message.createdAt,
    });

    return message;
  }

  /** List active submissions or closed history newest-first. */
  async findAll(status?: string) {
    if (status !== undefined && status !== 'CLOSED') {
      throw new BadRequestException(
        'Only CLOSED is supported as a status filter.',
      );
    }

    return this.prisma.contactMessage.findMany({
      where:
        status === 'CLOSED'
          ? { status: 'CLOSED' }
          : { status: { not: 'CLOSED' }, archivedAt: null },
      orderBy: { createdAt: 'desc' },
      include: {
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
  }

  /** Fetch one submission for administrator review or report it as not found. */
  async findOne(id: string) {
    const message = await this.prisma.contactMessage.findUnique({
      where: { id },
      include: {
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

    if (!message) {
      throw new NotFoundException('Contact message not found.');
    }

    return message;
  }

  /** Update an existing message's handling status and return its linked user. */
  async updateStatus(id: string, dto: UpdateContactMessageStatusDto) {
    const message = await this.prisma.contactMessage.findUnique({
      where: { id },
    });
    if (!message) {
      throw new NotFoundException('Contact message not found.');
    }

    if (message.archivedAt) {
      throw new BadRequestException('Archived messages cannot be updated.');
    }
    if (message.status === 'CLOSED' && dto.status !== 'CLOSED') {
      throw new BadRequestException('Closed messages cannot be reopened.');
    }
    if (message.status === dto.status) {
      return this.findOne(id);
    }

    const result = await this.prisma.contactMessage.updateMany({
      where: { id, status: message.status, archivedAt: null },
      data: { status: dto.status },
    });
    if (result.count === 0) {
      throw new BadRequestException(
        'The message changed. Refresh and try again.',
      );
    }
    return this.findOne(id);
  }

  /** Archive a closed message now, starting its deletion retention period. */
  async archiveClosed(id: string) {
    const message = await this.prisma.contactMessage.findUnique({
      where: { id },
    });
    if (!message) {
      throw new NotFoundException('Contact message not found.');
    }
    if (message.status !== 'CLOSED') {
      throw new BadRequestException('Only closed messages can be archived.');
    }
    if (message.archivedAt) {
      return this.findOne(id);
    }

    const result = await this.prisma.contactMessage.updateMany({
      where: { id, status: 'CLOSED', archivedAt: null },
      data: { archivedAt: new Date() },
    });
    if (result.count === 0) {
      const current = await this.prisma.contactMessage.findUnique({
        where: { id },
      });
      if (!current) {
        throw new NotFoundException('Contact message not found.');
      }
      if (current.status !== 'CLOSED' || !current.archivedAt) {
        throw new BadRequestException(
          'The message changed. Refresh and try again.',
        );
      }
    }
    return this.findOne(id);
  }
}
