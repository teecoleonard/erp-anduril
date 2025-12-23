import { Module } from '@nestjs/common';
import { DatabaseModule } from './database/database.module';

@Module({
  imports: [
    DatabaseModule,
    // Outros módulos serão adicionados nas próximas fases
  ],
})
export class AppModule {}


