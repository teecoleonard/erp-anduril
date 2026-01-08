# Implementação de Processamento de Retorno CNAB 240 - Sicoob

## 📋 Resumo

Implementação completa do processamento de arquivos de retorno CNAB 240 conforme o layout oficial do Sicoob. O sistema agora é capaz de processar arquivos de retorno enviados pelo banco e atualizar automaticamente o status dos boletos.

## ✅ Componentes Implementados

### 1. Modelos de Dados

#### Segmento T (Retorno de Títulos)
- **Arquivo**: `backend/src/cnab/models/segmento-t.ts`
- **Descrição**: Modelo completo do Segmento T conforme layout oficial do Sicoob
- **Campos principais**:
  - Informações do boleto (nosso número, número do documento, vencimento, valor)
  - Dados do pagador (nome, CPF/CNPJ)
  - Código de movimento retorno (02, 03, 06, 09, etc.)
  - Motivo da ocorrência
  - Valor de tarifa/custas

#### Segmento U (Retorno de Títulos - Valores)
- **Arquivo**: `backend/src/cnab/models/segmento-u.ts`
- **Descrição**: Modelo completo do Segmento U conforme layout oficial do Sicoob
- **Campos principais**:
  - Valores financeiros (juros, multa, desconto, abatimento, IOF)
  - Valor pago e valor líquido
  - Outras despesas e outros créditos
  - Datas de ocorrência e crédito
  - Informações do banco correspondente

### 2. Processador de Retorno

#### SicoobProcessadorRetorno
- **Arquivo**: `backend/src/cnab/retorno/processadores/sicoob-processador.ts`
- **Funcionalidades**:
  - ✅ Detecção automática de arquivos do Sicoob
  - ✅ Processamento do Header do Arquivo de Retorno
  - ✅ Processamento do Header de Lote de Retorno
  - ✅ Processamento do Segmento T (retorno de títulos)
  - ✅ Processamento do Segmento U (valores do retorno)
  - ✅ Combinação de informações dos segmentos T e U
  - ✅ Classificação automática de status (liquidado, rejeitado, baixado, confirmado, em_ser)
  - ✅ Conversão de valores monetários (centavos para reais)
  - ✅ Formatação de datas (DDMMAAAA para YYYY-MM-DD)

#### Códigos de Movimento Retorno Suportados

| Código | Descrição | Status |
|--------|-----------|--------|
| 02 | Entrada Confirmada | `confirmado` |
| 03 | Entrada Rejeitada | `rejeitado` |
| 06 | Liquidação | `liquidado` |
| 09 | Baixa | `baixado` |
| 11 | Títulos em Carteira (Em Ser) | `em_ser` |
| 17 | Liquidação Após Baixa | `liquidado` |
| 25 | Protestado e Baixado | `baixado` |
| Outros | - | `rejeitado` |

### 3. Atualizador de Boletos

#### BoletoAtualizador
- **Arquivo**: `backend/src/cnab/retorno/atualizadores/boleto-atualizador.ts`
- **Funcionalidades**:
  - ✅ Atualização automática de boletos baseada no retorno
  - ✅ Atualização de status (liquidado, rejeitado, baixado, confirmado, em_ser)
  - ✅ Registro de data de pagamento
  - ✅ Registro de valor pago e valor líquido
  - ✅ Geração de observações detalhadas com informações financeiras:
    - Valor pago
    - Valor líquido
    - Juros/Multa
    - Desconto
    - Abatimento
    - Outras despesas
    - Outros créditos
  - ✅ Tratamento de erros e logs

### 4. Atualizações no Banco de Dados

#### Tabela `boletos`
- ✅ Adicionado campo `valor_pago` (REAL) para armazenar o valor pago do boleto
- ✅ Adicionado suporte ao status `rejeitado` no CHECK constraint
- ✅ Migração automática para adicionar o campo `valor_pago` em tabelas existentes

## 🔄 Fluxo de Processamento

1. **Upload do Arquivo de Retorno**
   - O arquivo CNAB 240 é enviado ao sistema
   - O sistema detecta automaticamente o banco (Sicoob = 756)

2. **Processamento do Arquivo**
   - Header do Arquivo: Extrai data de geração e número sequencial
   - Header de Lote: Extrai número de remessa/retorno e datas
   - Segmentos T/U: Processa cada boleto no arquivo
     - Segmento T: Informações básicas do boleto
     - Segmento U: Valores financeiros e datas

3. **Classificação e Atualização**
   - Cada boleto é classificado por status baseado no código de movimento retorno
   - Boletos são atualizados no banco de dados:
     - Status atualizado
     - Data de pagamento registrada (se liquidado)
     - Valor pago registrado (se liquidado)
     - Observações atualizadas com informações detalhadas

4. **Registro do Retorno**
   - Informações do retorno são registradas na tabela `retornos_cnab`
   - Estatísticas são geradas (quantidade de boletos, liquidados, rejeitados)

## 📊 Estrutura de Dados

### DetalheProcessamento
```typescript
interface DetalheProcessamento {
  nossoNumero: string;
  numeroDocumento: string;
  dataPagamento?: string;
  valorPago?: number;
  valorLiquido?: number;
  valorJurosMulta?: number;
  valorDesconto?: number;
  valorAbatimento?: number;
  valorIOF?: number;
  outrasDespesas?: number;
  outrosCreditos?: number;
  status: 'liquidado' | 'rejeitado' | 'baixado' | 'confirmado' | 'em_ser';
  motivoRejeicao?: string;
  codigoOcorrencia?: string;
  dataVencimento?: string;
  valorTitulo?: number;
  nomePagador?: string;
  tipoInscricaoPagador?: string;
  numeroInscricaoPagador?: string;
  dataOcorrencia?: string;
}
```

## 🎯 Conformidade com Layout Sicoob

### Header do Arquivo (Tipo 0)
- ✅ Posições 1-3: Código do banco (756)
- ✅ Posições 144-151: Data de geração (DDMMAAAA)
- ✅ Posições 158-163: Número sequencial do arquivo
- ✅ Posição 143: Código remessa/retorno (2 = retorno)

### Header de Lote (Tipo 1)
- ✅ Posições 184-191: Número remessa/retorno
- ✅ Posições 192-199: Data de gravação (DDMMAAAA)
- ✅ Posições 200-207: Data do crédito (DDMMAAAA)

### Segmento T (Tipo 3, Segmento T)
- ✅ Todas as 29 posições conforme layout oficial
- ✅ Processamento correto de valores monetários (13 bytes com 2 decimais)
- ✅ Processamento correto de datas (DDMMAAAA)

### Segmento U (Tipo 3, Segmento U)
- ✅ Todas as 24 posições conforme layout oficial
- ✅ Processamento correto de valores monetários (13 bytes com 2 decimais)
- ✅ Processamento correto de datas (DDMMAAAA)

## 📝 Observações Importantes

1. **Valores Monetários**: Todos os valores são armazenados em centavos no arquivo CNAB e convertidos para reais no processamento (divisão por 100).

2. **Datas**: Todas as datas no arquivo CNAB estão no formato DDMMAAAA e são convertidas para YYYY-MM-DD no processamento.

3. **Status de Boletos**: O sistema suporta os seguintes status:
   - `aberto`: Boleto gerado, aguardando pagamento
   - `liquidado`: Boleto pago/liquidado
   - `cancelado`: Boleto cancelado
   - `vencido`: Boleto vencido (não pago)
   - `rejeitado`: Boleto rejeitado pelo banco (novo)

4. **Observações Detalhadas**: Quando um boleto é liquidado, as observações são preenchidas automaticamente com informações detalhadas do pagamento, incluindo valores de juros, multa, desconto, etc.

5. **Migração Automática**: O sistema detecta automaticamente se o campo `valor_pago` existe na tabela `boletos` e o adiciona se necessário.

## 🚀 Próximos Passos Recomendados

1. ✅ Testar processamento com arquivo de retorno real do Sicoob
2. ✅ Validar todos os códigos de movimento retorno
3. ✅ Implementar tratamento para outros códigos de ocorrência específicos
4. ✅ Adicionar logs mais detalhados para debugging
5. ✅ Criar relatórios de retorno processados

## 📚 Referências

- Layout do Arquivo de Retorno - CNAB240 (Sicoob)
- FEBRABAN Layout Padrão 240 posições V10.3
- Documentação do projeto: `ANALISE_FEBRABAN.md`

---

**Data de Implementação**: 2025
**Status**: ✅ Implementação Completa

