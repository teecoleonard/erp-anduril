import { expect, test } from '@playwright/test';
import { buildScenarioData, generateValidCpf } from './helpers/data';

const apiBaseURL = process.env.PLAYWRIGHT_API_BASE_URL || 'http://localhost:3000';

test.describe('Dashboard - Fluxos de Estatísticas', () => {
  test('valida atualização de contadores ao realizar ações de negócio', async ({ page, request }) => {
    const data = buildScenarioData();

    // ── 1. Capturar estatísticas iniciais ──────────────────────────────────────
    await page.goto('/#/');
    await expect(page.getByTestId('dashboard-title')).toBeVisible();
    
    const clientesInicial = await page.getByTestId('stats-clientes-count').innerText();
    const contratosInicial = await page.getByTestId('stats-contratos-total-count').innerText();
    const vencidosInicial = await page.getByTestId('stats-contratos-vencidos-count').innerText();

    // ── 2. Criar novo cliente e contrato via API ──────────────────────────────
    // Criar cliente
    const clienteResp = await request.post(`${apiBaseURL}/cadastro-contratual`, {
      data: {
        nome_completo: data.clienteNome,
        cpf_cnpj: generateValidCpf(),
      },
    });
    const cliente = await clienteResp.json();

    // Criar terreno
    const terrenoResp = await request.post(`${apiBaseURL}/terrenos`, {
      data: {
        matricula: data.terrenoMatricula,
        preco: 100000,
        status: 'disponivel',
      },
    });
    const terreno = await terrenoResp.json();

    // Criar contrato (ativo)
    const contratoResp = await request.post(`${apiBaseURL}/contratos`, {
      data: {
        numero_contrato: data.contratoNumero,
        cliente_id: cliente.id,
        terreno_id: terreno.id,
        valor_total: 100000,
        valor_entrada: 0,
        quantidade_parcelas: 12,
        dia_do_vencimento: 10,
        data_assinatura: new Date().toISOString().split('T')[0],
      },
    });
    const contrato = await contratoResp.json();

    // ── 3. Verificar atualização no Dashboard ──────────────────────────────────
    await page.reload();
    await expect(page.getByTestId('stats-clientes-count')).toHaveText((Number(clientesInicial) + 1).toString());
    await expect(page.getByTestId('stats-contratos-total-count')).toHaveText((Number(contratosInicial) + 1).toString());

    // 3. Gerar boletos para o contrato
    await request.post(`${apiBaseURL}/boletos/gerar-manualmente`, {
      data: { contrato_id: contrato.id, parcelas: [1, 2, 3] },
    });

    // 4. Forçar o vencimento de um boleto para tornar o contrato inadimplente
    const boletosResp = await request.get(`${apiBaseURL}/boletos/contrato/${contrato.id}`);
    const boletos = await boletosResp.json();
    const boletoId = boletos[0].id;

    const dezDiasAtras = new Date();
    dezDiasAtras.setDate(dezDiasAtras.getDate() - 10);
    const dezDiasAtrasStr = dezDiasAtras.toISOString().split('T')[0];
    
    await request.post(`${apiBaseURL}/test-utils/boletos/${boletoId}/vencimento`, {
      data: { data_vencimento: dezDiasAtrasStr },
    });

    // Sincronizar status no backend
    await request.post(`${apiBaseURL}/test-utils/sync-status`);

    // ── 5. Verificar contador de Vencidos/Inadimplentes ─────────────────────────
    await page.reload();
    // O status do contrato deve ter mudado para INADIMPLENTE
    // E o contador de contratos vencidos deve ter incrementado
    await expect(page.getByTestId('stats-contratos-vencidos-count')).toHaveText((Number(vencidosInicial) + 1).toString());
    
    console.log(`✅ Dashboard stats atualizadas com sucesso para cliente ${data.clienteNome}`);
  });
});
