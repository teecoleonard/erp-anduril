# ✨ RESUMO EXECUTIVO - Correção do Sistema de Reajuste

## 📋 O que foi Corrigido

O sistema de reajuste agora funciona **CORRETAMENTE** com as seguintes regras:

### ✅ Regra 1: Boletos Já Criados NÃO Mudam

```
Uma vez criado um boleto, seu valor é IMUTÁVEL:

Boleto criado em 01/01/2026 por R$ 3.333,33
  ├─ Reajuste de 10% em 02/02/2026
  ├─ Boleto CONTINUA R$ 3.333,33 ✅
  └─ Remessa CNAB usa R$ 3.333,33 ✅
```

### ✅ Regra 2: Reajuste Afeta Apenas `valor_parcela` Base

```
Contrato.valor_parcela é a BASE para criar novos boletos:

Antes:  valor_parcela = R$ 3.333,33
        ↓ reajuste 10%
Depois: valor_parcela = R$ 3.666,66 (para PRÓXIMOS boletos)
```

### ✅ Regra 3: `saldo_devedor` = SUM de Boletos Abertos

```
saldo_devedor não é "alterado" - é sempre calculado:

saldo_devedor = SELECT SUM(valor_parcela) 
                FROM boletos 
                WHERE contrato_id=? AND status='aberto'
```

---

## 🔧 Implementação

### Arquivo: `contratos.service.ts`

#### Função: `recalcularSaldoDevedor(contratoId: number)`

```typescript
recalcularSaldoDevedor(contratoId: number): number {
  const db = this.databaseService.getDb();
  
  // Somar apenas boletos ABERTOS
  const resultado = db
    .prepare(
      `SELECT COALESCE(SUM(valor_parcela), 0) as soma 
       FROM boletos 
       WHERE contrato_id = ? AND status = 'aberto'`,
    )
    .get(contratoId) as { soma: number } | undefined;

  const somaBoletosAbertos = resultado?.soma ?? 0;
  return Math.round(somaBoletosAbertos * 100) / 100;
}
```

#### Função: `aplicarReajuste(id, dto)`

**O que faz:**
1. ✅ Valida 1 ano desde último reajuste
2. ✅ Atualiza `valor_parcela` do CONTRATO (base para novos boletos)
3. ✅ Atualiza `indice_de_reajuste` e `data_do_ultimo_reajuste`
4. ✅ Recalcula `saldo_devedor` com `recalcularSaldoDevedor()`
5. ❌ **NÃO** altera boletos já criados

**O que NÃO faz mais:**
- ❌ Não altera `valor_parcela` de boletos existentes
- ❌ Não multiplica `saldo_devedor` por índice

### Arquivo: `boleto-atualizador.ts`

#### Função: `sincronizarSaldoDevedor(contratoId: number)`

```typescript
private sincronizarSaldoDevedor(contratoId: number): void {
  const db = this.databaseService.getDb();
  
  // Recalcular como SUM
  const resultado = db
    .prepare(
      `SELECT COALESCE(SUM(valor_parcela), 0) as soma 
       FROM boletos 
       WHERE contrato_id = ? AND status = 'aberto'`,
    )
    .get(contratoId) as { soma: number } | undefined;

  const novoSaldoDevedor = Math.round((resultado?.soma ?? 0) * 100) / 100;
  
  // Atualizar contrato
  db.prepare(
    `UPDATE contratos 
     SET saldo_devedor = ?, updated_at = CURRENT_TIMESTAMP
     WHERE id = ?`,
  ).run(novoSaldoDevedor, contratoId);
}
```

**Chamada automática quando:**
- Boleto é liquidado via CNAB
- Boleto é cancelado
- Boleto muda de status

---

## 📊 Exemplo Prático Completo

### Passo 1: Criar Contrato

```sql
INSERT INTO contratos (...) VALUES (
  numero_contrato: "CONT-001",
  valor_parcela: 3333.33,
  saldo_devedor: 0,  -- será atualizado ao gerar boletos
  quantidade_parcelas: 6,
  ...
);
```

### Passo 2: Gerar Boletos

```typescript
// Gera 6 boletos com valor_parcela do contrato
FOR parcela = 1 TO 6:
  INSERT INTO boletos VALUES (
    valor_parcela: 3333.33,  // usa valor do contrato
    status: 'aberto',
    ...
  );

// Após gerar, atualiza saldo_devedor
saldo_devedor = 6 × 3333.33 = 19999.98
```

**Estado após Passo 2:**
```
Contrato:
  - valor_parcela: 3333.33
  - saldo_devedor: 19999.98
  - indice_de_reajuste: NULL

Boletos: 6 × 3333.33
```

### Passo 3: Aplicar Reajuste 10%

```typescript
// Recalcular valor_parcela base
novo_valor = 3333.33 × 1.10 = 3666.66

// Atualizar contrato
UPDATE contratos SET
  valor_parcela = 3666.66,      // ← NOVO (para próximos boletos)
  indice_de_reajuste = 10,
  data_do_ultimo_reajuste = '2026-02-05',
  saldo_devedor = SUM(boletos) = 19999.98  // ← INALTERADO
WHERE id = 1;

// Boletos EXISTENTES: NÃO TOCAM!
```

**Estado após Passo 3:**
```
Contrato:
  - valor_parcela: 3666.66 ✅ NOVO
  - saldo_devedor: 19999.98 ✅ INALTERADO
  - indice_de_reajuste: 10%

Boletos: 6 × 3333.33 (NUNCA MUDARAM) ✅
```

### Passo 4: Gerar Próximas Parcelas (7-12)

```typescript
// Gera 6 NOVOS boletos com novo valor_parcela
FOR parcela = 7 TO 12:
  INSERT INTO boletos VALUES (
    valor_parcela: 3666.66,  // usa NOVO valor do contrato
    status: 'aberto',
    ...
  );

// Após gerar, recalcula saldo_devedor
saldo_devedor = (6 × 3333.33) + (6 × 3666.66) = 39999.94
```

**Estado após Passo 4:**
```
Contrato:
  - valor_parcela: 3666.66
  - saldo_devedor: 39999.94 ✅

Boletos:
  1-6:  3333.33 cada (originais)
  7-12: 3666.66 cada (reajustados)
```

### Passo 5: Importar Retorno CNAB (Boleto 1 Liquidado)

```typescript
// CNAB marca boleto 1 como liquidado
UPDATE boletos SET status='liquidado' WHERE id=1;

// Sincronizar saldo_devedor
saldo_devedor = (5 × 3333.33) + (6 × 3666.66) = 36666.61
```

**Estado após Passo 5:**
```
Contrato:
  - saldo_devedor: 36666.61 ✅

Boletos:
  1:    3333.33, liquidado
  2-6:  3333.33 cada, aberto
  7-12: 3666.66 cada, aberto
```

---

## 🎯 Endpoints Disponíveis

```
POST /api/contratos/{id}/reajustar
  Body: { indice_de_reajuste: 10, data_do_reajuste?: "2026-02-05" }
  ├─ Atualiza valor_parcela base
  ├─ Registra índice e data
  ├─ Recalcula saldo_devedor
  └─ NÃO altera boletos existentes

POST /api/contratos/{id}/sincronizar-saldo
  └─ Força recalcular saldo_devedor como SUM
```

---

## ✅ Verificação

**Query para confirmar tudo funciona:**
```sql
SELECT 
  c.id,
  c.valor_parcela,
  c.saldo_devedor,
  SUM(b.valor_parcela) as soma_boletos,
  COUNT(b.id) as qtd_abertos,
  (c.saldo_devedor - SUM(b.valor_parcela)) as diferenca
FROM contratos c
LEFT JOIN boletos b ON c.id = b.contrato_id AND b.status='aberto'
GROUP BY c.id;
```

**Resultado esperado:**
- `diferenca = 0` para todos os contratos ✅
- `saldo_devedor = soma_boletos` ✅

---

## 🚨 Pontos-Chave

1. **Boletos são imutáveis** - nunca mudam após criação
2. **valor_parcela é base** - afeta apenas próximos boletos
3. **saldo_devedor é derivado** - sempre recalculado
4. **Sincronização automática** - quando boleto muda de status
5. **Reajuste é histórico** - registra índice para referência

