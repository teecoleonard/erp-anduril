# Exemplos de JSON para Testes no Postman

## Base URL
```
http://localhost:3000
```

---

## 1. Criar Cliente Simples (Solteiro)

**POST** `/cadastro-contratual`

```json
{
  "nome_completo": "João Silva Santos",
  "nacionalidade": "Brasileiro",
  "estado_civil": "solteiro",
  "profissao": "Engenheiro",
  "data_de_nascimento": "1990-05-15",
  "naturalidade": "São Paulo - SP",
  "nome_do_pai": "José Silva Santos",
  "nome_da_mae": "Maria Silva Santos",
  "rg": "123456789",
  "orgao_emissor": "SSP-SP",
  "cpf_cnpj": "12345678909",
  "endereco_completo": "Rua das Flores, 123",
  "bairro": "Centro",
  "cidade": "São Paulo",
  "uf": "SP",
  "cep": "01310100",
  "email": "joao.silva@email.com",
  "telefone": "11987654321"
}
```

---

## 2. Criar Cliente Casado (Com Cônjuge Completo)

**POST** `/cadastro-contratual`

```json
{
  "nome_completo": "Maria Oliveira Costa",
  "nacionalidade": "Brasileira",
  "estado_civil": "casado",
  "profissao": "Advogada",
  "data_de_nascimento": "1985-08-20",
  "naturalidade": "Rio de Janeiro - RJ",
  "nome_do_pai": "Carlos Oliveira",
  "nome_da_mae": "Ana Oliveira",
  "rg": "987654321",
  "orgao_emissor": "SSP-RJ",
  "cpf_cnpj": "11144477735",
  "endereco_completo": "Avenida Atlântica, 456",
  "bairro": "Copacabana",
  "cidade": "Rio de Janeiro",
  "uf": "RJ",
  "cep": "22021001",
  "email": "maria.oliveira@email.com",
  "telefone": "21976543210",
  "nome_do_conjuge": "Pedro Costa Silva",
  "data_do_casamento": "2010-06-12",
  "regime_de_bens": "Comunhão Parcial de Bens",
  "livro_do_casamento": "123",
  "folhas": "45",
  "termo_matricula": "67890",
  "cartorio_do_casamento": "1º Cartório de Registro Civil",
  "regime_diferente_de_comunhao_parcial": "nao",
  "escritura_de_pacto_antenupcial": "nao",
  "cpf_do_conjuge_companheiro": "98765432100",
  "rg_do_conjuge_companheiro": "555666777",
  "orgao_emissor_do_conjuge_companheiro": "SSP-SP",
  "profissao_do_conjuge_companheiro": "Médico",
  "data_de_nascimento_do_conjuge_companheiro": "1983-03-10",
  "naturalidade_do_conjuge_companheiro": "São Paulo - SP",
  "email_do_conjuge_companheiro": "pedro.costa@email.com",
  "telefone_do_conjuge_companheiro": "11999887766"
}
```

---

## 3. Criar Cliente em União Estável

**POST** `/cadastro-contratual`

```json
{
  "nome_completo": "Ana Paula Ferreira",
  "nacionalidade": "Brasileira",
  "estado_civil": "uniao_estavel",
  "profissao": "Arquiteta",
  "data_de_nascimento": "1992-11-25",
  "naturalidade": "Belo Horizonte - MG",
  "cpf_cnpj": "00000000191",
  "endereco_completo": "Rua da Bahia, 789",
  "bairro": "Savassi",
  "cidade": "Belo Horizonte",
  "uf": "MG",
  "cep": "30160120",
  "email": "ana.ferreira@email.com",
  "telefone": "31988776655",
  "nome_do_conjuge": "Roberto Alves",
  "uniao_estavel": "sim",
  "dados_da_escritura_publica_de_uniao_estavel": "Escritura pública lavrada em 15/03/2018 no 2º Tabelionato de Notas de Belo Horizonte, sob o número 1234",
  "cpf_do_conjuge_companheiro": "11122233396",
  "rg_do_conjuge_companheiro": "444333222",
  "profissao_do_conjuge_companheiro": "Empresário",
  "data_de_nascimento_do_conjuge_companheiro": "1990-07-18",
  "email_do_conjuge_companheiro": "roberto.alves@email.com",
  "telefone_do_conjuge_companheiro": "31977665544"
}
```

---

## 4. Criar Terreno Disponível

**POST** `/terrenos`

```json
{
  "codigo": "TER-001",
  "descricao": "Terreno residencial, localizado em condomínio fechado",
  "lote": "15",
  "quadra": "A",
  "area": 300,
  "valor_bruto": 250000,
  "valor_nominal": 250000,
  "valor_entrada": 50000,
  "quantidade_parcelas": 60,
  "correcao": 0,
  "condicoes_pagamento": "Entrada de R$ 50.000,00 + 60 parcelas de R$ 3.333,33",
  "status": "disponivel"
}
```

---

## 5. Criar Terreno Reservado

**POST** `/terrenos`

```json
{
  "codigo": "TER-002",
  "descricao": "Terreno comercial, esquina, próximo ao centro",
  "lote": "42",
  "quadra": "B",
  "area": 500,
  "valor_bruto": 450000,
  "valor_nominal": 450000,
  "valor_entrada": 90000,
  "quantidade_parcelas": 120,
  "correcao": 0.5,
  "condicoes_pagamento": "Entrada de R$ 90.000,00 + 120 parcelas com correção mensal de 0,5%",
  "status": "reservado"
}
```

---

## 6. Criar Contrato Básico

**POST** `/contratos`

⚠️ **IMPORTANTE**: Substitua `cliente_id` e `terreno_id` pelos IDs reais criados anteriormente!

```json
{
  "cliente_id": 1,
  "terreno_id": 1,
  "valor_total": 250000,
  "valor_entrada": 50000,
  "quantidade_parcelas": 60,
  "prazo": 60,
  "taxa": 0.8,
  "corretor": "Carlos Mendes",
  "vencimento": "2025-02-01",
  "primeira_parcela": 3333.33,
  "status": "ativo"
}
```

---

## 7. Criar Contrato Completo

**POST** `/contratos`

⚠️ **IMPORTANTE**: Substitua `cliente_id` e `terreno_id` pelos IDs reais criados anteriormente!

```json
{
  "cliente_id": 2,
  "terreno_id": 2,
  "valor_total": 450000,
  "valor_entrada": 90000,
  "quantidade_parcelas": 120,
  "prazo": 120,
  "taxa": 1.2,
  "corretor": "Ana Paula Corretora",
  "vencimento": "2025-03-15",
  "primeira_parcela": 3000,
  "status": "ativo"
}
```

---

## 8. Atualizar Boleto para Liquidado

**PATCH** `/boletos/:id`

⚠️ **IMPORTANTE**: Substitua `:id` pelo ID real de um boleto existente!

```json
{
  "status": "liquidado",
  "data_pagamento": "2024-12-15",
  "observacoes": "Pagamento confirmado via PIX"
}
```

---

## 9. Cancelar Boleto

**PATCH** `/boletos/:id`

⚠️ **IMPORTANTE**: Substitua `:id` pelo ID real de um boleto existente!

```json
{
  "status": "cancelado",
  "observacoes": "Boleto cancelado a pedido do cliente"
}
```

---

## 10. Gerar Remessa CNAB 240 (Sicoob)

**POST** `/cnab/remessa/gerar`

⚠️ **IMPORTANTE**: Substitua `boleto_ids` pelos IDs reais de boletos com status `aberto`!

```json
{
  "boleto_ids": [1, 2, 3],
  "banco_codigo": 756
}
```

**Nota**: O `banco_codigo` é opcional. Se não informado, usa o código configurado no sistema (756 - Sicoob).

---

## 11. Importar Retorno CNAB 240 (Sicoob)

**POST** `/cnab/retorno/importar`

⚠️ **IMPORTANTE**: Ajuste o caminho do arquivo para um arquivo de retorno CNAB 240 válido!

```json
{
  "arquivo_path": "C:\\caminho\\para\\arquivo\\retorno.txt"
}
```

**Exemplo para Linux/Mac**:
```json
{
  "arquivo_path": "/caminho/para/arquivo/retorno.txt"
}
```

---

## 📋 Ordem Recomendada para Testes

1. ✅ Criar cliente simples (exemplo 1)
2. ✅ Criar cliente casado (exemplo 2)
3. ✅ Criar terreno disponível (exemplo 4)
4. ✅ Criar terreno reservado (exemplo 5)
5. ✅ Criar contrato básico (exemplo 6) - usar IDs dos passos 1 e 4
6. ✅ Verificar boletos criados: **GET** `/boletos/contrato/:contrato_id`
7. ✅ Atualizar um boleto (exemplo 8) - usar ID do boleto do passo 6
8. ✅ Gerar remessa CNAB (exemplo 10) - usar IDs de boletos abertos

---

## 🔍 Endpoints Úteis para Verificar Dados

- **Listar todos os clientes**: `GET /cadastro-contratual`
- **Listar todos os terrenos**: `GET /terrenos`
- **Listar todos os contratos**: `GET /contratos`
- **Listar todos os boletos**: `GET /boletos`
- **Boletos por contrato**: `GET /boletos/contrato/:contrato_id`
- **Buscar cliente por ID**: `GET /cadastro-contratual/:id`
- **Buscar terreno por ID**: `GET /terrenos/:id`
- **Buscar contrato por ID**: `GET /contratos/:id`
- **Buscar boleto por ID**: `GET /boletos/:id`

---

## 💡 Dicas

1. **CPF/CNPJ**: Use CPFs válidos (11 dígitos) ou CNPJs válidos (14 dígitos) sem máscara
2. **Datas**: Use formato `YYYY-MM-DD` (ex: `2024-12-15`)
3. **IDs**: Após criar registros, anote os IDs retornados para usar nos próximos testes
4. **Boletos**: São criados automaticamente quando um contrato é criado
5. **Status**: 
   - Boletos: `aberto`, `liquidado`, `cancelado`, `vencido`
   - Terrenos: `disponivel`, `reservado`, `vendido`
   - Contratos: `ativo`, `inativo`, `cancelado`, `finalizado`

