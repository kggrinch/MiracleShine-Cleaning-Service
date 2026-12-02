import { Module } from '@nestjs/common';
import { ArchiveService } from './archive.service.js';

@Module({
  providers: [ArchiveService],
})
export class ArchiveModule {}
