# Sistema de Logging

Este módulo implementa um sistema de logging estruturado usando Winston, integrado ao NestJS.

## Configuração

O logger está configurado para:

- **Formato JSON**: Logs estruturados em arquivos
- **Timestamp**: Cada log inclui data e hora
- **Stack traces**: Erros incluem stack traces completos
- **Rotação de arquivos**: Arquivos limitados a 5MB, mantendo até 5 arquivos

## Arquivos de Log

Os logs são salvos no diretório `logs/` na raiz do projeto:

- `error.log`: Apenas logs de erro
- `combined.log`: Todos os logs (info, warn, error, debug, verbose)

## Níveis de Log

- `log()` / `info`: Informações gerais
- `error()`: Erros e exceções
- `warn()`: Avisos
- `debug()`: Informações de debug
- `verbose()`: Informações detalhadas

## Uso

### Injeção de Dependência

O `LoggerService` é um módulo global, então pode ser injetado em qualquer serviço:

```typescript
import { Injectable, Inject } from '@nestjs/common';
import { LoggerService } from '../common/logger/logger.service';

@Injectable()
export class MeuService {
  constructor(
    @Inject(LoggerService)
    private readonly logger: LoggerService,
  ) {}

  fazerAlgo() {
    this.logger.log('Operação iniciada', 'MeuService');
    
    try {
      // código...
      this.logger.log('Operação concluída com sucesso', 'MeuService');
    } catch (error) {
      this.logger.error(
        'Erro ao executar operação',
        error instanceof Error ? error.stack : String(error),
        'MeuService',
      );
      throw error;
    }
  }
}
```

### Parâmetros

- **message**: Mensagem do log (string)
- **trace/stack**: Stack trace (opcional, apenas para `error()`)
- **context**: Contexto do log (nome do serviço/classe, opcional mas recomendado)

## Ambiente

- **Desenvolvimento**: Logs também são exibidos no console com cores
- **Produção**: Logs apenas em arquivos

## Variável de Ambiente

Configure o nível de log através da variável `LOG_LEVEL`:

- `error`: Apenas erros
- `warn`: Avisos e erros
- `info`: Informações, avisos e erros (padrão)
- `debug`: Debug, informações, avisos e erros
- `verbose`: Todos os logs

Exemplo: `LOG_LEVEL=debug npm run start:dev`

