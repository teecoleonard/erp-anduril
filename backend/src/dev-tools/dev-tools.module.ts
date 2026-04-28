import { Module } from '@nestjs/common';
import { DevToolsController } from './dev-tools.controller';
import { DevToolsService } from './dev-tools.service';
import { DevConsoleBufferService } from './dev-console-buffer.service';

@Module({
  controllers: [DevToolsController],
  providers: [DevToolsService, DevConsoleBufferService],
})
export class DevToolsModule {}
