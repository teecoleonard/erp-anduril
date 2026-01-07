# Sistema de Backup Automático

Este módulo implementa um sistema completo de backup automático para o banco de dados SQLite.

## Funcionalidades

### 1. Backup Diário Automático

O sistema executa automaticamente um backup do banco de dados todos os dias às **2h da manhã** (horário de Brasília).

- **Cron Job**: `0 2 * * *` (2h da manhã, todos os dias)
- **Localização**: 
  - Produção: `%USERPROFILE%\AppData\Roaming\erp-anduril\backups\`
  - Desenvolvimento: `./backups/`
- **Formato do arquivo**: `database-backup-YYYY-MM-DDTHH-MM-SS.sqlite`
- **Limpeza automática**: Mantém apenas os 7 backups mais recentes

### 2. Backup Antes de Operações Críticas

Backups automáticos são executados antes de operações que modificam dados críticos:

- **Geração de Remessa CNAB**: Backup antes de gerar arquivo de remessa
- **Processamento de Retorno CNAB**: Backup antes de processar retorno bancário

### 3. Limpeza de Backups Antigos

O sistema automaticamente remove backups antigos, mantendo apenas uma quantidade especificada (padrão: 7 backups).

## Uso

### Backup Manual

```typescript
// Injetar BackupService
constructor(private readonly backupService: BackupService) {}

// Executar backup antes de operação crítica
await this.backupService.backupAntesOperacaoCritica();
```

### Listar Backups

```typescript
const backups = this.backupService.listarBackups();
// Retorna array com: nome, caminho, dataModificacao, tamanho
```

### Limpar Backups Antigos

```typescript
// Manter apenas os 10 backups mais recentes
await this.backupService.limparBackupsAntigos(10);
```

### Obter Diretório de Backups

```typescript
const backupsDir = this.backupService.getBackupsDir();
```

## Configuração

### Alterar Horário do Backup Diário

Edite o decorator `@Cron` em `backup.service.ts`:

```typescript
@Cron('0 2 * * *', {  // 2h da manhã
  name: 'backup-diario',
  timeZone: 'America/Sao_Paulo',
})
```

### Alterar Quantidade de Backups Mantidos

No método `backupDiario()`, altere o parâmetro:

```typescript
await this.limparBackupsAntigos(7); // Manter 7 backups
```

### Alterar Diretório de Backups

O diretório é definido automaticamente baseado em `NODE_ENV`:
- **Produção**: `%USERPROFILE%\AppData\Roaming\erp-anduril\backups\`
- **Desenvolvimento**: `./backups/`

Para alterar, modifique o construtor do `BackupService`.

## Estrutura de Arquivos

```
backups/
├── database-backup-2024-01-07T02-00-00.sqlite
├── database-backup-2024-01-06T02-00-00.sqlite
├── database-backup-2024-01-05T02-00-00.sqlite
└── ...
```

## Logs

Todos os backups são registrados no sistema de logs:
- Criação de backup
- Remoção de backups antigos
- Erros durante o processo

## Restauração Manual

Para restaurar um backup manualmente:

1. Pare o aplicativo
2. Localize o arquivo de backup desejado em `backups/`
3. Copie o arquivo de backup para o local do banco de dados:
   - **Produção**: `%USERPROFILE%\AppData\Roaming\erp-anduril\database.sqlite`
   - **Desenvolvimento**: `./database.sqlite`
4. Reinicie o aplicativo

## Notas Importantes

- ⚠️ **Backups são cópias do arquivo SQLite**: Certifique-se de que o banco não está sendo usado durante a cópia
- ⚠️ **Espaço em disco**: Backups ocupam espaço. O sistema limpa automaticamente, mas monitore o espaço disponível
- ⚠️ **Backups não são criptografados**: Se necessário, implemente criptografia adicional
- ✅ **Backups são automáticos**: Não é necessário intervenção manual para backups diários
- ✅ **Backups críticos**: Operações importantes sempre fazem backup antes de executar

