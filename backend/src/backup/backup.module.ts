import { Module } from '@nestjs/common';
import { ScheduleModule } from '@nestjs/schedule';
import { BackupService } from './backup.service';
import { BackupAccessService } from './backup-access.service';
import { BackupController } from './backup.controller';
import { DatabaseModule } from '../database/database.module';
import { LoggerModule } from '../common/logger/logger.module';

@Module({
  imports: [
    ScheduleModule.forRoot(),
    DatabaseModule,
    LoggerModule,
  ],
  providers: [BackupService, BackupAccessService],
  controllers: [BackupController],
  exports: [BackupService, BackupAccessService],
})
export class BackupModule {}

