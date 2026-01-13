import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { AppModule } from './app.module';
import { LoggerService } from './common/logger/logger.service';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';
import { ExportacaoInterceptor } from './exportacao/exportacao.interceptor';

async function bootstrap() {
  // Criar app sem logger customizado inicialmente
  // O LoggerService será criado pelo container de DI como singleton
  const app = await NestFactory.create(AppModule);
  
  // Obter LoggerService do container (singleton)
  const logger = app.get(LoggerService);
  
  // Substituir o logger padrão do NestJS pelo nosso logger customizado
  app.useLogger(logger);
  
  // Filtro global de exceções
  app.useGlobalFilters(new AllExceptionsFilter(logger));
  
  // Interceptor global de exportação automática
  const exportacaoInterceptor = app.get(ExportacaoInterceptor);
  app.useGlobalInterceptors(exportacaoInterceptor);
  
  // Habilitar CORS para comunicação com frontend
  const isDevelopment = process.env.NODE_ENV !== 'production';
  
  // Configuração de CORS baseada no ambiente
  // Desenvolvimento: permite qualquer origem (Vite em localhost:5173)
  // Produção: permite apenas localhost (Electron faz requisições de file:// para localhost)
  // Nota: Electron com file:// envia origem null, então precisamos permitir isso também
  const corsOptions = {
    origin: (origin: string | undefined, callback: (err: Error | null, allow?: boolean) => void) => {
      if (isDevelopment) {
        // Em desenvolvimento, aceita qualquer origem
        callback(null, true);
      } else {
        // Em produção, aceita apenas:
        // - null (Electron com file://)
        // - undefined (requisições sem origem)
        // - localhost/127.0.0.1 na porta 3000
        const allowedOrigins = [
          'http://localhost:3000',
          'http://127.0.0.1:3000',
        ];
        
        // Permite null/undefined (Electron file://) ou origens na whitelist
        if (!origin || allowedOrigins.includes(origin)) {
          callback(null, true);
        } else {
          callback(new Error('Not allowed by CORS'));
        }
      }
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  };
  
  app.enableCors(corsOptions);

  // Validação global
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  const port = Number(process.env.PORT) || 3000;
  await app.listen(port);
  
  logger.log(`🚀 Backend rodando em http://localhost:${port}`, 'Bootstrap');
}

bootstrap();


