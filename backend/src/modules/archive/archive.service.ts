import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Cron } from '@nestjs/schedule';
import { PrismaService } from '../../prisma/prisma.service.js';

const DAY_IN_MILLISECONDS = 24 * 60 * 60 * 1000;

@Injectable()
export class ArchiveService {
  private readonly logger = new Logger(ArchiveService.name);
  private readonly archiveAfterDays: number;
  private readonly deleteAfterDays: number;

  constructor(
    private readonly prisma: PrismaService,
    config: ConfigService,
  ) {
    this.archiveAfterDays = this.getRetentionDays(
      config,
      'ARCHIVE_AFTER_DAYS',
      30,
    );
    this.deleteAfterDays = this.getRetentionDays(
      config,
      'DELETE_ARCHIVED_AFTER_DAYS',
      90,
    );
  }

  @Cron('0 0 * * *', { timeZone: 'UTC' })
  async cleanupFinalizedRecords(): Promise<void> {
    const now = new Date();
    const archiveCutoff = new Date(
      now.getTime() - this.archiveAfterDays * DAY_IN_MILLISECONDS,
    );
    const deleteCutoff = new Date(
      now.getTime() - this.deleteAfterDays * DAY_IN_MILLISECONDS,
    );

    try {
      const [
        archivedQuotes,
        archivedMessages,
        archivedReviews,
        deletedQuotes,
        deletedMessages,
        deletedReviews,
      ] = await this.prisma.$transaction([
        this.prisma.quoteRequest.updateMany({
          where: {
            status: 'REJECTED',
            archivedAt: null,
            updatedAt: { lte: archiveCutoff },
          },
          data: { archivedAt: now },
        }),
        this.prisma.contactMessage.updateMany({
          where: {
            status: 'CLOSED',
            archivedAt: null,
            updatedAt: { lte: archiveCutoff },
          },
          data: { archivedAt: now },
        }),
        this.prisma.review.updateMany({
          where: {
            status: 'REJECTED',
            archivedAt: null,
            updatedAt: { lte: archiveCutoff },
          },
          data: { archivedAt: now },
        }),
        this.prisma.quoteRequest.deleteMany({
          where: {
            status: 'REJECTED',
            archivedAt: { lte: deleteCutoff },
          },
        }),
        this.prisma.contactMessage.deleteMany({
          where: {
            status: 'CLOSED',
            archivedAt: { lte: deleteCutoff },
          },
        }),
        this.prisma.review.deleteMany({
          where: {
            status: 'REJECTED',
            archivedAt: { lte: deleteCutoff },
          },
        }),
      ]);

      this.logger.log(
        `Archived ${archivedQuotes.count} rejected quotes, ${archivedMessages.count} closed messages, and ${archivedReviews.count} rejected reviews; permanently deleted ${deletedQuotes.count}, ${deletedMessages.count}, and ${deletedReviews.count} records respectively.`,
      );
    } catch (error) {
      this.logger.error(
        'Scheduled record cleanup failed.',
        error instanceof Error ? error.stack : String(error),
      );
    }
  }

  private getRetentionDays(
    config: ConfigService,
    key: string,
    defaultValue: number,
  ): number {
    const configuredValue = config.get<string>(key);
    const days =
      configuredValue === undefined ? defaultValue : Number(configuredValue);
    if (!Number.isSafeInteger(days) || days < 1) {
      throw new Error(`${key} must be a positive integer.`);
    }
    return days;
  }
}
