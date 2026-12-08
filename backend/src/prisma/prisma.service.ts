import { Injectable, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaClient } from '../../generated/prisma/client.js';
import { PrismaPg } from '@prisma/adapter-pg';
import { assertEnvironmentDatabaseUrl } from '../config/environment-database.js';

@Injectable()
/** Configure Prisma's PostgreSQL adapter and tie connection lifetime to Nest. */
export class PrismaService
  extends PrismaClient
  implements OnModuleInit, OnModuleDestroy
{
  constructor(configService: ConfigService) {
    const databaseUrl = configService.getOrThrow<string>('DATABASE_URL');
    const environment = configService.getOrThrow<string>('MIRACLESHINE_ENV');
    assertEnvironmentDatabaseUrl(databaseUrl, environment);

    const adapter = new PrismaPg({
      connectionString: databaseUrl,
    });

    super({
      adapter,
    });
  }

  async onModuleInit() {
    await this.$connect();
  }

  async onModuleDestroy() {
    await this.$disconnect();
  }
}
