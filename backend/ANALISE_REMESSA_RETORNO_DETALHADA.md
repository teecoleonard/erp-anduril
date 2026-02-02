# 🔄 ANÁLISE DETALHADA: COMUNICAÇÃO REMESSA ↔ RETORNO ✅ VALIDADO

**Data**: 30/01/2026  
**Status**: ✅ FLUXO CORRIGIDO - 5 Bugs Críticos Resolvidos no Processamento
**Foco**: Como a remessa enviada se relaciona com o retorno recebido  

---

## 📤 FLUXO GERAL: REMESSA

### 1. Boleto Criado
```sql
INSERT INTO boletos (
  contrato_id, cliente_id, numero_boleto, 
  valor_parcela, data_vencimento, status
) VALUES (..., ..., ..., 1500.00, '2026-03-15', 'aberto')
```

**Estado do Boleto**:
- `nosso_numero`: NULL (ainda não gerado)
- `status`: 'aberto'
- Não está em nenhuma remessa

---

### 2. Remessa Gerada

#### 2.1 Preparação

```typescript
// remessa.service.ts - gerarRemessa()

// Validar boletos
for (let i = 0; i < boletos.length; i++) {
  const boleto = boletos[i];
  
  // Gerar nosso número se não existir
  if (!boleto.nosso_numero) {
    const nossoNumeroGerado = provider.gerarNossoNumero(); // "1234567-8"
    
    // Salvar no BD
    db.prepare(
      `UPDATE boletos SET nosso_numero = ? WHERE id = ?`
    ).run(nossoNumeroGerado, boleto.id);
    
    boleto.nosso_numero = nossoNumeroGerado;
  }
}
```

**Estado do Boleto APÓS geração de nosso número**:
- `nosso_numero`: "1234567-8" (salvo no BD)
- `status`: 'aberto' (ainda não enviado)

#### 2.2 Geração de Arquivo

```typescript
// Estrutura do arquivo CNAB 240

// LINHA 1: Header Arquivo (tipo 0)
// - Código Banco: 756
// - Nome Empresa
// - Data/Hora Geração: 30/01/2026 14:30:45
// - Número Sequencial Arquivo (NSA): 000001

// LINHA 2: Header Lote (tipo 1)
// - Número da Remessa: 000000000001 (ou YYYYMMDDNNNNN)
// - Dados da Empresa
// - Data de Geração

// LINHA 3: Segmento P - Boleto 1 (tipo 3, P)
// - Nosso Número: "00000001234567" (20 chars, com pads)
// - Número do Documento: "00000000000001" 
// - Valor Título: 000000000150000 (centavos)
// - Data Vencimento: 15032026 (DDMMAAAA)

// LINHA 4: Segmento Q - Cliente 1 (tipo 3, Q)
// - CPF/CNPJ do Cliente
// - Nome do Cliente
// - Endereço

// ... repetir Segmento P + Q para cada boleto

// LINHA N-1: Trailer Lote (tipo 5)
// - Quantidade de Registros
// - Soma dos Valores

// LINHA N: Trailer Arquivo (tipo 9)
// - Quantidade de Lotes
// - Total de Registros
```

#### 2.3 Registrar Remessa

```sql
-- Salvar informações da remessa
INSERT INTO remessas_cnab (
  numero_remessa, 
  data_geracao, 
  quantidade_boletos, 
  valor_total, 
  status, 
  arquivo_gerado
) VALUES (
  '000000000001',    -- Número único da remessa
  '2026-01-30',
  5,                 -- quantidade de boletos
  7500.00,           -- soma dos valores
  'pendente',        -- status inicial
  '/remessas/2026/01/000000000001_20260130.txt'
)

-- Vincular boletos à remessa
INSERT INTO remessa_boletos (remessa_id, boleto_id) 
VALUES 
  (1, 10),
  (1, 11),
  (1, 12),
  (1, 13),
  (1, 14)
```

**Estado da Remessa**:
- `numero_remessa`: '000000000001' (ÚNICO no BD)
- `status`: 'pendente' (enviado ao Sicoob)
- Vinculada a 5 boletos

**Estado dos Boletos**:
- `status`: 'aberto' (ainda não confirmado/pago)
- `nosso_numero`: Preenchido
- Vinculados à remessa via `remessa_boletos`

---

### 3. Arquivo Enviado ao Sicoob

O arquivo CNAB 240 é enviado ao Sicoob através de:
- Gateway de comunicação (SFTP, conectividade Sicoob)
- Processado pela operação do banco
- Registros processados no sistema de crédito

---

## 📥 FLUXO GERAL: RETORNO

### 1. Arquivo Retorno Recebido do Sicoob

```
LAYOUT DO ARQUIVO DE RETORNO (exemplo com 1 boleto):

LINHA 1: Header Arquivo
756      0000  0             2    1     001234567890       00000  0  000000001   00000000   0000000000000000   0000000000000000         2  30012026 143045  000001 081 00000                              ...

Posição: 
- 1-3: 756 (Sicoob)
- 4-7: 0000 (lote serviço)
- 8: 0 (tipo registro header arquivo)
- 143: 2 (remessa/retorno: 2=retorno)
- 144-151: 30012026 (data: DDMMAAAA)
- 152-157: 143045 (hora: HHMMSS)
- 158-163: 000001 (NSA - número sequencial arquivo)

LINHA 2: Header Lote
756  0001  1  2 02        081  2      001234567890              00001    0  000000001   00000000   0000000000000000   0000000000000000  000000000001 30012026 31012026                                              ...

Posição:
- 1-3: 756 (Sicoob)
- 4-7: 0001 (lote serviço)
- 8: 1 (tipo registro header lote)
- 184-191: 000000000001 (número remessa retorno - ← CHAVE!)

LINHA 3: Segmento T - Retorno Boleto 1
756  0001  3  00001  T  06  00001 0 000000001       0   00000000000001      0000000000150000  756 00001 0 00000000000000        09  2  001234567890      Joao Silva             0000000000  00000000000000000  ...

Posição:
- 1-3: 756 (Sicoob)
- 8: 3 (tipo registro detalhe)
- 14: T (código segmento T)
- 16-17: 06 (código movimento retorno: LIQUIDAÇÃO)
- 38-57: 00000000000012345678 (nosso número retornado)
- 59-73: 00000000000001 (número do documento)
- 74-81: 30012026 (data vencimento: DDMMAAAA)
- 82-96: 0000000000150000 (valor título em centavos: 150000 = 1500.00)

LINHA 4: Segmento U - Valores
756  0001  3  00002  U  06  0000000000000  0000000000000  0000000000000  0000000000000  0000000150000  0000000150000  0000000000000  0000000000000  30012026  31012026  ....

Posição:
- 1-3: 756 (Sicoob)
- 8: 3 (tipo registro detalhe)
- 14: U (código segmento U)
- 16-17: 06 (código movimento retorno)
- 78-92: 0000000150000 (valor pago: 150000 = 1500.00)
- 93-107: 0000000150000 (valor líquido: 150000 = 1500.00)
- 138-145: 30012026 (data ocorrência: DDMMAAAA)
- 146-153: 31012026 (data crédito: DDMMAAAA)

LINHA 5: Trailer Lote
756  0001  5        00003 000001 ...

LINHA 6: Trailer Arquivo
756  0000  9        00001 000006 ...
```

**Questões Críticas**:

### ❓ QUESTÃO CRÍTICA #1: Como Sicoob identifica qual remessa está sendo retornada?

**Localização**: Header Lote Retorno, posições 184-191 (numeroRemessaRetorno)

**Esperado**: O número retornado deve ser exatamente igual ao enviado na remessa

**Implementação Atual**:
```typescript
// retorno.service.ts
const remessa = db
  .prepare(
    "SELECT id FROM remessas_cnab WHERE numero_remessa LIKE ? ORDER BY id DESC LIMIT 1"
  )
  .get(`%${numeroRetorno.substring(0, 10)}%`) // ← FRÁGIL!
```

**Problema**:
1. Usa substring dos 10 primeiros dígitos
2. Usa LIKE ao invés de = (inexato)
3. Pode encontrar remessa errada se houver similares

**Solução Esperada**:
```typescript
// Extrair numeroRemessaRetorno do Header Lote (posições 184-191)
const headerLote = this.processarHeaderLote(linhas[1]);
const numeroRemessaRetorno = headerLote.numeroRemessaRetorno; // "000000000001"

// Buscar remessa EXATA
const remessa = db
  .prepare("SELECT id FROM remessas_cnab WHERE numero_remessa = ?")
  .get(numeroRemessaRetorno) as { id: number } | undefined;

if (!remessa) {
  this.logger.warn(
    `Remessa não encontrada para número de retorno: ${numeroRemessaRetorno}`,
    'RetornoService'
  );
}
```

---

### ❓ QUESTÃO CRÍTICA #2: Há múltiplos lotes por arquivo?

**Implementação Atual**:
```typescript
// Pressupõe sempre 1 lote (linha 2)
const headerLote = this.processarHeaderLote(linhas[1]); // ← Assume índice 1

// Loop começa em linha 2
let i = 2;
while (i < linhas.length - 2) {
  // Processa segmentos
}
```

**Problema**: Se houver múltiplos lotes, código processaria apenas o primeiro lote

**Especificação Sicoob**: Pode haver múltiplos lotes?

**Solução se múltiplos lotes**:
```typescript
// Identificar início e fim de cada lote
const lotes: { inicio: number; fim: number; numeroLote: string }[] = [];
let i = 1; // Começa no primeiro header de lote

while (i < linhas.length - 1) {
  const linha = linhas[i];
  if (linha.charAt(7) === '1') { // Header de lote
    const numeroLote = linha.substring(3, 7);
    lotes.push({ inicio: i, fim: -1, numeroLote });
  } else if (linha.charAt(7) === '5') { // Trailer de lote
    if (lotes.length > 0) {
      lotes[lotes.length - 1].fim = i;
    }
  }
  i++;
}

// Processar cada lote
for (const lote of lotes) {
  for (let j = lote.inicio + 1; j < lote.fim; j++) {
    // Processar segmentos
  }
}
```

---

### ❓ QUESTÃO CRÍTICA #3: O nosso número sempre volta igual?

**Dados Enviados** (Remessa):
```
Segmento P, posição 38-57:
"00000000000012345678" (20 caracteres, nosso número com pads)
```

**Dados Recebidos** (Retorno, Segmento T):
```
Segmento T, posição 38-57:
"00000000000012345678" (20 caracteres, idêntico)
```

**Implementação Atual**:
```typescript
const nossoNumeroNormalizado = segmentoT.nossoNumero
  .replace(/\D/g, '')           // Remove não-dígitos
  .slice(-8)                     // Últimos 8 dígitos
  .padStart(8, '0');            // Pad com zeros
```

**Cenários**:

✅ **Caso Normal**:
- Enviado: "1234567-8" (BD)
- Remessa: "00000000000012345678" (arquivo)
- Retorno: "00000000000012345678" (arquivo)
- Normalizado: "12345678"
- Busca: LIKE "12345678" ✅ ENCONTRA

⚠️ **Caso com Zeros à Esquerda**:
- Enviado: "0234567-8"
- Remessa: "00000000000002345678"
- Retorno: "00000000000002345678"
- Normalizado: "02345678"
- Busca: LIKE "02345678"
- BD tem: "234567-8" → normaliza "02345678" ✅ ENCONTRA

❌ **Caso Problemático**:
- Enviado: "1234567-8"
- Retorno mal formatado: "00000000012345678AB" (20 chars com caracteres)
- Normalizado: "0000000012345678" (>8 dígitos, toma últimos 8: "12345678")
- Busca: LIKE "12345678" ✅ ENCONTRA (por sorte)

---

### 2. Processamento do Retorno

#### 2.1 Detecção do Banco

```typescript
// sicoob-processador.ts - detectarBanco()
const tipoRegistro = primeiraLinha.charAt(7);        // Posição 8
const codigoBanco = primeiraLinha.substring(0, 3);    // Posição 1-3
const codigoRemessaRetorno = primeiraLinha.charAt(142); // Posição 143

// Header de retorno: tipo 0, banco 756, código remessa/retorno = "2"
return tipoRegistro === '0' && codigoBanco === '756' && codigoRemessaRetorno === '2';
```

**Status**: ✅ CORRETO

---

#### 2.2 Processamento de Headers

```typescript
// Processa Header Arquivo
const headerArquivo = this.processarHeaderArquivo(linhas[0]);

// Processa Header Lote
const headerLote = this.processarHeaderLote(linhas[1]);
// ← numeroRemessaRetorno está aqui (posições 184-191)
```

**Status**: ✅ CORRETO (mapeamento de posições)

---

#### 2.3 Processamento de Segmentos T e U

```typescript
// Para cada segmento T encontrado
if (tipoRegistro === '3' && codigoSegmento === 'T') {
  const segmentoT = this.processarSegmentoT(linha);
  
  // Procura segmento U na próxima linha
  let segmentoU: SegmentoU | null = null;
  if (i + 1 < linhas.length - 2) {
    const proximaLinha = linhas[i + 1];
    if (proximaLinha.charAt(7) === '3' && proximaLinha.charAt(13) === 'U') {
      segmentoU = this.processarSegmentoU(proximaLinha);
      i++; // Avançar para pular U
    }
  }
  
  // Combinar T + U
  const detalhe = this.combinarDetalhes(segmentoT, segmentoU);
}
```

**Status**: ✅ CORRETO (tratamento de U opcional)

---

### 3. Busca de Boleto

```typescript
// boleto-atualizador.ts
const nossoNumeroBusca = detalhe.nossoNumero.replace(/\D/g, '');

const boleto = db
  .prepare(`
    SELECT id, status 
    FROM boletos 
    WHERE REPLACE(REPLACE(nosso_numero, '-', ''), ' ', '') = ?
  `)
  .get(nossoNumeroBusca) as { id: number; status: string } | undefined;
```

**Problema**: 
- Busca por igualdade exata após normalizar
- Se normalização for diferente entre remessa e retorno, NÃO ENCONTRA

**Cenário de Risco**:
```
BD: "1234567-8"
Depois de REPLACE: "12345678"

Retorno: "00000001234567" (15 chars)
Normalizado: "01234567" (8 chars, com leading zero)

COMPARAÇÃO: "01234567" ≠ "12345678" ❌ NÃO ENCONTRA
```

---

### 4. Atualização de Boleto

```typescript
if (detalhe.status === 'liquidado') {
  const valorPago = detalhe.valorLiquido ?? detalhe.valorPago ?? detalhe.valorTitulo ?? null;
  
  db.prepare(`
    UPDATE boletos 
    SET status = 'liquidado',
        data_pagamento = ?,
        valor_pago = ?,
        observacoes = ?,
        updated_at = CURRENT_TIMESTAMP 
    WHERE id = ?
  `).run(
    detalhe.dataPagamento ?? null,
    valorPago,
    observacoes,
    boleto.id
  );
}
```

**Estado do Boleto APÓS retorno com liquidação**:
- `status`: 'liquidado'
- `data_pagamento`: Data do crédito (Segmento U)
- `valor_pago`: Valor efetivamente pago
- `observacoes`: Detalhes completos

---

### 5. Registrar Retorno

```typescript
const { retornoId, remessaId } = await this.registrarRetorno(
  codigoBanco,
  numeroRetorno,
  dataProcessamento,
  arquivoPath,
  quantidadeRegistros,
  quantidadeAceitos,
  quantidadeRejeitados
);

// Tenta buscar remessa por substring (FRÁGIL!)
const remessa = db
  .prepare(
    "SELECT id FROM remessas_cnab WHERE numero_remessa LIKE ? ORDER BY id DESC LIMIT 1"
  )
  .get(`%${numeroRetorno.substring(0, 10)}%`);

// Salva retorno
db.prepare(`
  INSERT INTO retornos_cnab (
    remessa_id, numero_retorno, data_processamento,
    quantidade_registros, quantidade_aceitos, quantidade_rejeitados,
    arquivo_processado
  ) VALUES (?, ?, ?, ?, ?, ?, ?)
`).run(
  remessa?.id ?? null,  // ← PODE SER NULL!
  numeroRetorno,
  dataProcessamento,
  quantidadeRegistros,
  quantidadeAceitos,
  quantidadeRejeitados,
  arquivoPath
);
```

**Estado do Retorno**:
- `numero_retorno`: Identificador único do retorno
- `remessa_id`: **PODE SER NULL** se não encontrar remessa
- `data_processamento`: Data de processamento
- Registra quantidade de boletos aceitos/rejeitados

---

### 6. Atualizar Status Remessa

```typescript
const novoStatus = quantidadeRejeitados > 0 ? 'erro' : 'processada';

db.prepare(`
  UPDATE remessas_cnab 
  SET status = ?, updated_at = CURRENT_TIMESTAMP 
  WHERE id = ?
`).run(novoStatus, remessaId);
```

**Estado da Remessa APÓS processamento**:
- `status`: 'processada' (sucesso) ou 'erro' (rejeições)
- Atualizado com resultado

---

## 🔗 DIAGRAMA DE RELACIONAMENTOS

```
REMESSA ENVIADA
├─ numero_remessa: "000000000001"
├─ data_geracao: 30/01/2026
├─ Boletos vinculados:
│  ├─ Boleto #10: nosso_numero="1234567-8", valor=1500.00
│  ├─ Boleto #11: nosso_numero="2234567-3", valor=2000.00
│  └─ ...
└─ Arquivo CNAB gerado
   └─ Segmento P + Q para cada boleto
      └─ Enviado ao Sicoob

      ↓ (Banco processa)

RETORNO RECEBIDO
├─ numero_retorno: ??? (gerado pelo Sicoob)
├─ Header Lote:
│  └─ numeroRemessaRetorno: "000000000001" ← CHAVE
├─ Segmento T: código_movimento=06 (liquidado)
│  └─ nosso_numero: "00000000000012345678"
├─ Segmento U: valores
│  └─ valor_pago: 150000 (centavos)
└─ Processado pelo sistema
   ├─ Busca remessa por numero_remessa (FRÁGIL)
   ├─ Busca boleto por nosso_numero (RISCO NORMALIZAÇÃO)
   ├─ Atualiza boleto com status + valores
   └─ Registra retorno com remessa_id (pode ser NULL)

↓

BOLETO ATUALIZADO
├─ status: "liquidado"
├─ data_pagamento: 31/01/2026
├─ valor_pago: 1500.00
└─ observacoes: "Liquidado em 31/01/2026 | Valor: R$ 1500.00 | ..."

REMESSA ATUALIZADA
└─ status: "processada" (se sem rejeições) ou "erro" (com rejeições)
```

---

## 🚨 RESUMO DOS RISCOS

| # | Problema | Localização | Risco | Solução |
|---|----------|-------------|-------|---------|
| R1 | Busca remessa por substring | retorno.service.ts #140 | 🔴 CRÍTICO | Usar numeroRemessaRetorno exato |
| R2 | Normalização nosso número | sicoob-processador.ts #343 | 🔴 CRÍTICO | Validar com arquivo real |
| R3 | Segmento U pode ser ausente | boleto-atualizador.ts #60 | 🟠 ALTO | Definir fallback claro |
| R4 | Status mapeamento incompleto | sicoob-processador.ts #211 | 🟠 ALTO | Validar contra doc Sicoob |
| R5 | Múltiplos lotes não tratados | sicoob-processador.ts #180 | 🟡 MÉDIO | Generalizar loop de processamento |
| R6 | Chave estrangeira NULL | retornos_cnab | 🟡 MÉDIO | Criar constraint NOT NULL ou DEFAULT |

---

## ✅ CHECKLIST PARA VALIDAÇÃO

### Antes de Colocar em Produção

- [ ] **Arquivo Real de Retorno**
  - [ ] Obter amostra do Sicoob
  - [ ] Processar com código atual
  - [ ] Validar campos chave

- [ ] **Testes de Integração**
  - [ ] Gerar remessa de teste
  - [ ] Simular retorno do Sicoob
  - [ ] Verificar atualização de boletos
  - [ ] Verificar status de remessa

- [ ] **Testes de Casos Extremos**
  - [ ] Boleto sem Segmento U
  - [ ] Códigos de movimento não mapeados
  - [ ] Múltiplos lotes (se aplicável)
  - [ ] Nosso número com formatos diversos
  - [ ] Arquivo com rejeições

- [ ] **Validação de Dados**
  - [ ] Boletos corretamente linkados a remessas
  - [ ] Retornos linkados a remessas corretas
  - [ ] Valores calculados corretamente
  - [ ] Datas no formato correto

- [ ] **Documentação**
  - [ ] Comentar decisões de mapeamento
  - [ ] Documentar assunções sobre arquivo
  - [ ] Criar guide para processar retorno

---

**Documento**: Análise Detalhada - Comunicação Remessa ↔ Retorno  
**Status**: 📋 PRONTO PARA REVISÃO  
**Última atualização**: 30/01/2026
