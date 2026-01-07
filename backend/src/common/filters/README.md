# Exception Filters

Este módulo contém filtros de exceção para tratamento global de erros na aplicação.

## AllExceptionsFilter

Filtro global que captura todas as exceções não tratadas e retorna respostas JSON padronizadas.

### Funcionalidades

- **Captura todas as exceções**: Tanto `HttpException` do NestJS quanto erros genéricos
- **Resposta padronizada**: Retorna JSON com estrutura consistente
- **Logging automático**: Registra todos os erros no sistema de logging
- **Informações detalhadas**: Inclui timestamp, path, method, status code e mensagem

### Estrutura da Resposta

```json
{
  "statusCode": 400,
  "timestamp": "2024-01-07T15:30:00.000Z",
  "path": "/api/clientes/123",
  "method": "GET",
  "message": "Cliente não encontrado",
  "error": "Not Found"
}
```

### Tipos de Erros Tratados

#### HttpException (4xx, 5xx)
- `BadRequestException` (400)
- `UnauthorizedException` (401)
- `NotFoundException` (404)
- `ConflictException` (409)
- `InternalServerErrorException` (500)
- E outras exceções HTTP do NestJS

#### Erros Genéricos
- Erros de JavaScript não tratados
- Erros de banco de dados
- Erros de sistema
- Retornam status 500 com mensagem genérica

### Logging

- **Erros 5xx e erros genéricos**: Logados como `error` com stack trace completo
- **Erros 4xx**: Logados como `warn` (erros do cliente)
- **Informações incluídas**: Método HTTP, path, status code, mensagem

### Exemplo de Uso

O filter é aplicado globalmente e funciona automaticamente. Não é necessário fazer nada nos controllers ou services.

**Exemplo de exceção em um service:**

```typescript
@Injectable()
export class MeuService {
  async buscarAlgo(id: number) {
    const item = await this.repository.findOne(id);
    if (!item) {
      throw new NotFoundException('Item não encontrado');
    }
    return item;
  }
}
```

**Resposta automática:**

```json
{
  "statusCode": 404,
  "timestamp": "2024-01-07T15:30:00.000Z",
  "path": "/api/itens/123",
  "method": "GET",
  "message": "Item não encontrado",
  "error": "Not Found"
}
```

### Validação de DTOs

Erros de validação do `ValidationPipe` também são capturados e formatados:

```json
{
  "statusCode": 400,
  "timestamp": "2024-01-07T15:30:00.000Z",
  "path": "/api/clientes",
  "method": "POST",
  "message": [
    "cpf_cnpj deve ser um CPF ou CNPJ válido",
    "nome_completo não deve estar vazio"
  ],
  "error": "Bad Request"
}
```

