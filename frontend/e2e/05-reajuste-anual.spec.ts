import { expect, test } from '@playwright/test';
import { buildScenarioData, generateValidCpf } from './helpers/data';

const apiBaseURL = process.env.PLAYWRIGHT_API_BASE_URL || 'http://localhost:3000';

/**
 * Retorna uma data no formato YYYY-MM-DD deslocada por `years` anos da data atual.
 */
function dateOffset(years: number): string {
  const d = new Date();
  d.setFullYear(d.getFullYear() + years);
  return d.toISOString().split('T')[0];
}

test.describe('Jornada Reajuste Anual', () => {
  test('cria contrato com data de assinatura antiga, aplica reajuste anual e valida novo valor de parcela', async ({
    request,
  }) => {
    const data = buildScenarioData();

    // ── 1. Criar cliente via API ────────────────────────────────────────────────
    const clienteResp = await request.post(`${apiBaseURL}/cadastro-contratual`, {
      data: {
        nome_completo: data.clienteNome,
        cpf_cnpj: generateValidCpf(),
      },
    });
    expect(clienteResp.ok(), `Falha ao criar cliente: ${await clienteResp.text()}`).toBeTruthy();
    const cliente = await clienteResp.json();

    // ── 2. Criar terreno via API ────────────────────────────────────────────────
    const terrenoResp = await request.post(`${apiBaseURL}/terrenos`, {
      data: {
        matricula: data.terrenoMatricula,
        preco: 120000,
        area: 200,
        custo: 0,
      },
    });
    expect(terrenoResp.ok(), `Falha ao criar terreno: ${await terrenoResp.text()}`).toBeTruthy();
    const terreno = await terrenoResp.json();

    // ── 3. Criar contrato com data_assinatura há 15 meses (>1 ano) ─────────────
    const dataAssinatura = dateOffset(-1.25); // 15 meses atrás
    const contratoResp = await request.post(`${apiBaseURL}/contratos`, {
      data: {
        numero_contrato: data.contratoNumero,
        cliente_id: cliente.id,
        terreno_id: terreno.id,
        valor_total: 120000,
        valor_entrada: 0,
        quantidade_parcelas: 12,
        primeira_parcela: 10000,
        dia_do_vencimento: 10,
        data_assinatura: dataAssinatura,
      },
    });
    expect(contratoResp.ok(), `Falha ao criar contrato: ${await contratoResp.text()}`).toBeTruthy();
    const contrato = await contratoResp.json();
    expect(contrato.id).toBeTruthy();
    
    // O valor_parcela é calculado como valor_total / quantidade_parcelas = 10000
    const valorParcelaBase = 10000;
    expect(contrato.valor_parcela).toBe(valorParcelaBase);

    // ── 4. Aplicar reajuste de 10% ──────────────────────────────────────────────
    const indice = 10; // 10%
    const reajusteResp = await request.post(`${apiBaseURL}/contratos/${contrato.id}/reajustar`, {
      data: {
        indice_de_reajuste: indice,
        data_do_reajuste: new Date().toISOString().split('T')[0],
      },
    });
    expect(
      reajusteResp.ok(),
      `Falha ao aplicar reajuste: ${await reajusteResp.text()}`,
    ).toBeTruthy();
    const contratoReajustado = await reajusteResp.json();

    // ── 5. Validar novo valor de parcela ────────────────────────────────────────
    const novoValorEsperado = Math.round(valorParcelaBase * (1 + indice / 100) * 100) / 100; // 11000.00
    expect(contratoReajustado.valor_parcela).toBe(novoValorEsperado);
    expect(contratoReajustado.indice_de_reajuste).toBe(indice);
    expect(contratoReajustado.data_do_ultimo_reajuste).toBeTruthy();

    // ── 6. Verificar que reajuste dentro do ano é bloqueado ─────────────────────
    const reajustePrematuroResp = await request.post(
      `${apiBaseURL}/contratos/${contrato.id}/reajustar`,
      {
        data: {
          indice_de_reajuste: 5,
          data_do_reajuste: new Date().toISOString().split('T')[0],
        },
      },
    );
    // Deve retornar 400
    expect(reajustePrematuroResp.status()).toBe(400);

    // ── 7. Verificar o contrato atualizado via GET ──────────────────────────────
    const contratoAtualResp = await request.get(`${apiBaseURL}/contratos/${contrato.id}`);
    expect(contratoAtualResp.ok()).toBeTruthy();
    const contratoAtual = await contratoAtualResp.json();
    expect(contratoAtual.valor_parcela).toBe(novoValorEsperado);
    expect(contratoAtual.indice_de_reajuste).toBe(indice);

    console.log(`✅ Reajuste aplicado com sucesso!`);
    console.log(`  Valor parcela anterior: R$ ${valorParcelaBase}`);
    console.log(`  Índice de reajuste: ${indice}%`);
    console.log(`  Novo valor parcela: R$ ${novoValorEsperado}`);
    console.log(`  Bloqueio de reajuste prematuro: ✅ confirmado (400 retornado)`);
  });
});
