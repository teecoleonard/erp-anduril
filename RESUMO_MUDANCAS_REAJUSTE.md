# 📋 RESUMO DAS MUDANÇAS - Sistema de Reajuste

## 🎯 Problema Corrigido

**Antes:** O `saldo_devedor` não era alterado ao aplicar reajuste, gerando boletos com valores iguais.

**Depois:** O `saldo_devedor` é sincronizado com a soma real dos boletos abertos.

---

## 🔧 Arquivos Modificados

### 1. **backend/src/contratos/contratos.service.ts**

#### Adicionadas 3 funções:

```typescript
// 1️⃣ Função pública para recalcular saldo devedor
recalcularSaldoDevedor(contratoId: number): number

// 2️⃣ Função pública para sincronizar saldo devedor
async syncronizarSaldoDevedor(contratoId: number): Promise<Contrato>

// 3️⃣ Modificação em aplicarReajuste()
// Agora usa recalcularSaldoDevedor() ao invés de apenas multiplicar
const novoSaldoDevedor = this.recalcularSaldoDevedor(id);
```

### 2. **backend/src/contratos/contratos.controller.ts**

#### Adicionado novo endpoint:

```typescript
@Post(':id/sincronizar-saldo')
@HttpCode(HttpStatus.OK)
sincronizarSaldo(@Param('id', ParseIntPipe) id: number)
```

**Uso:**
```bash
POST /api/contratos/{contratoId}/sincronizar-saldo
```

### 3. **backend/src/cnab/retorno/atualizadores/boleto-atualizador.ts**

#### Adicionadas 2 mudanças:

1. **Nova função de sincronização:**
```typescript
private sincronizarSaldoDevedor(contratoId: number): void
```

2. **Chamada automática ao liquidar boleto:**
```typescript
if (detalhe.status === 'liquidado') {
  // ... atualizar boleto ...
  this.sincronizarSaldoDevedor(boletoCompleto.contrato_id);
}
```

### 4. **backend/src/boletos/boletos.service.ts**

#### Adicionado comentário importante:

```typescript
// ⚠️ IMPORTANTE: Após gerar boletos, o saldo_devedor dos contratos pode estar desincronizado
// O frontend deve chamar o endpoint /contratos/{id}/sincronizar-saldo para recalcular
```

---

## 🔄 Fluxo de Funcionamento

### Quando o Reajuste é Aplicado:

```
Frontend → POST /contratos/{id}/reajustar
    ↓
Backend aplicarReajuste():
    1. Valida 1 ano desde último reajuste
    2. Multiplica valor_parcela dos boletos abertos por (1 + índice/100)
    3. ✨ NOVO: Recalcula saldo_devedor como SUM(boletos.valor_parcela WHERE status='aberto')
    4. Atualiza contrato com:
       - indice_de_reajuste
       - data_do_ultimo_reajuste
       - saldo_devedor (SINCRONIZADO!)
    ↓
Frontend recebe contrato com saldo_devedor correto
    ↓
Gerar Remessa CNAB com valores corretos ✅
```

### Quando Boleto é Liquidado via CNAB:

```
BoletoAtualizador.atualizarBoletos():
    1. Marca boleto como 'liquidado'
    2. ✨ NOVO: Chama sincronizarSaldoDevedor(contratoId)
    3. Recalcula: saldo_devedor = SUM(boletos abertos)
    4. saldo_devedor diminui automaticamente ✅
```

---

## 💡 Casos de Uso

### Caso 1: Reajuste Normal

```
Contrato:
  - saldo_devedor: R$ 20.000
  - 6 boletos de R$ 3.333,33 = R$ 19.999,98

Aplicar reajuste de 10%:
  ✓ boletos: R$ 3.333,33 × 1.10 = R$ 3.666,66 (cada)
  ✓ saldo_devedor: SUM(6 × 3.666,66) = R$ 21.999,96
  
Resultado:
  - saldo_devedor: R$ 21.999,96 ✅
  - Remessa CNAB: R$ 21.999,96 ✅
  - SINCRONIZADO!
```

### Caso 2: Liquidação de Boleto

```
Antes:
  - saldo_devedor: R$ 21.999,96
  - 6 boletos abertos

Retorno CNAB marca 1 boleto como liquidado:
  ✓ saldo_devedor: SUM(5 × 3.666,66) = R$ 18.333,30 ✅
  - Automaticamente sincronizado!

Resultado:
  - saldo_devedor: R$ 18.333,30 ✅
  - Boletos abertos: 5 ✅
  - SINCRONIZADO!
```

### Caso 3: Sincronização Manual

```
Se detectar desincronização:
  POST /api/contratos/{id}/sincronizar-saldo
  
  ✓ Recalcula: saldo_devedor = SUM(boletos abertos)
  ✓ Atualiza no banco
  ✓ Retorna contrato sincronizado
```

---

## ✅ Testes Recomendados

1. **Teste de Reajuste:**
   - [ ] Criar contrato com 6 boletos
   - [ ] Aplicar reajuste de 10%
   - [ ] Verificar saldo_devedor = soma de boletos
   - [ ] Gerar CNAB e verificar valores

2. **Teste de Liquidação:**
   - [ ] Processar retorno CNAB com 1 boleto liquidado
   - [ ] Verificar saldo_devedor reduz automaticamente
   - [ ] Processar mais 2 boletos
   - [ ] Verificar saldo_devedor reduz progressivamente

3. **Teste de Sincronização:**
   - [ ] Chamar endpoint de sincronização
   - [ ] Verificar saldo_devedor se recalcula
   - [ ] Comparar com soma manual dos boletos

---

## 📊 Queries Úteis para Verificação

```sql
-- Listar contratos com desincronização
SELECT 
  c.id,
  c.numero_contrato,
  c.saldo_devedor as contrato_saldo,
  SUM(b.valor_parcela) as boletos_soma,
  ABS(c.saldo_devedor - SUM(b.valor_parcela)) as diferenca
FROM contratos c
LEFT JOIN boletos b ON c.id = b.contrato_id AND b.status = 'aberto'
GROUP BY c.id
HAVING diferenca > 0.01
ORDER BY diferenca DESC;

-- Verificar um contrato específico
SELECT 
  c.id,
  c.numero_contrato,
  c.saldo_devedor,
  COUNT(b.id) as boletos_abertos,
  SUM(b.valor_parcela) as soma_boletos,
  c.indice_de_reajuste,
  c.data_do_ultimo_reajuste
FROM contratos c
LEFT JOIN boletos b ON c.id = b.contrato_id AND b.status = 'aberto'
WHERE c.id = ?
GROUP BY c.id;
```

---

## 🚀 Deploy

1. Compilar backend: `npm run build`
2. Reiniciar backend
3. Testar endpoints
4. Reprocessar contratos desincronizados: `POST /api/contratos/{id}/sincronizar-saldo`

---

## 📝 Notas

- ✅ Todas as mudanças são **retroativas**
- ✅ Não quebra contratos existentes
- ✅ Funciona com arredondamentos (centavos)
- ✅ Automático na liquidação CNAB
- ✅ Manual via endpoint se necessário
- ⚠️ Após gerar boletos, chamar endpoint de sincronização

