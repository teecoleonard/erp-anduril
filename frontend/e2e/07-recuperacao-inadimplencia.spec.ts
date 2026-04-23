import { expect, test } from '@playwright/test';
import { buildScenarioData, generateValidCpf } from './helpers/data';
import { expectToast } from './helpers/ui';

const apiBaseURL = process.env.PLAYWRIGHT_API_BASE_URL || 'http://localhost:3000';

test.describe('Jornada Recuperação de Inadimplência', () => {
  test('transição completa: Ativo -> Inadimplente -> Inadimplente (Pagamento Parcial) -> Ativo (Pagamento Total)', async ({ page, request }) => {
    const data = buildScenarioData();

    // ── 1. Criar novo contrato e boleto ──────────────────────────────────────
    // Cliente
    const clienteResp = await request.post(`${apiBaseURL}/cadastro-contratual`, {
      data: {
        nome_completo: `Recup Inadim ${data.clienteNome}`,
        cpf_cnpj: generateValidCpf(),
      },
    });
    const cliente = await clienteResp.json();

    // Terreno
    const terrenoResp = await request.post(`${apiBaseURL}/terrenos`, {
      data: {
        matricula: `MAT-REC-${Date.now()}`,
        preco: 50000,
        status: 'disponivel',
      },
    });
    const terreno = await terrenoResp.json();

    // Contrato
    const contratoResp = await request.post(`${apiBaseURL}/contratos`, {
      data: {
        numero_contrato: `REC-${Date.now()}`,
        cliente_id: cliente.id,
        terreno_id: terreno.id,
        valor_total: 50000,
        valor_entrada: 0,
        quantidade_parcelas: 10,
        dia_do_vencimento: 5,
        data_assinatura: new Date().toISOString().split('T')[0],
        status: 'ativo',
      },
    });
    const contrato = await contratoResp.json();

    // Gerar primeira parcela
    const gerarResp = await request.post(`${apiBaseURL}/boletos/gerar-manualmente`, {
      data: { contrato_id: contrato.id, parcelas: [1] },
    });
    const boletos = await request.get(`${apiBaseURL}/boletos/contrato/${contrato.id}`).then(r => r.json());
    const boleto = boletos[0];

    // ── 2. Tornar o boleto vencido há 10 dias ──────────────────────────────────
    const dezDiasAtras = new Date();
    dezDiasAtras.setDate(dezDiasAtras.getDate() - 10);
    const dezDiasAtrasStr = dezDiasAtras.toISOString().split('T')[0];

    await request.post(`${apiBaseURL}/test-utils/boletos/${boleto.id}/vencimento`, {
      data: { data_vencimento: dezDiasAtrasStr },
    });

    // Forçar a sincronização geral (sync em massa do banco via backend)
    await request.post(`${apiBaseURL}/test-utils/sync-status`);

    // ── 3. Validar Status INADIMPLENTE na UI ───────────────────────────────────
    await page.goto('/#/contratos');
    await page.getByPlaceholder('Buscar por número do contrato ou nome do cliente...').fill(contrato.numero_contrato);
    await expect(page.getByTestId(`contrato-status-${contrato.id}`)).toContainText(/Inadimplente/i);

    // ── 4. Realizar PAGAMENTO PARCIAL ──────────────────────────────────────────
    await page.goto('/#/boletos');
    await page.getByPlaceholder('Buscar por número do boleto, nosso número ou parcela...').fill(boleto.numero_boleto);
    
    await page.getByTestId(`liquidar-boleto-${boleto.id}`).click();
    const valorParcial = (Number(boleto.valor_parcela) / 3).toFixed(2);
    await page.getByTestId('liquidacao-valor-input').fill(valorParcial);
    await page.getByTestId('liquidacao-confirmar-btn').click();
    await expectToast(page, 'Boleto liquidado com sucesso');

    // Sincronizar status novamente (no backend, pagamentos parciais mantêm inadimplência se vencidos)
    await request.post(`${apiBaseURL}/test-utils/sync-status`);

    // ── 5. Validar que CONTINUA INADIMPLENTE ───────────────────────────────────
    await page.goto('/#/contratos');
    await page.getByPlaceholder('Buscar por número do contrato ou nome do cliente...').fill(contrato.numero_contrato);
    await expect(page.getByTestId(`contrato-status-${contrato.id}`)).toContainText(/Inadimplente/i);
    await expect(page.getByTestId(`contrato-status-${contrato.id}`)).toContainText(/Inadimplente/i);

    // ── 6. Realizar PAGAMENTO TOTAL (Liquidação completa) ──────────────────────
    await page.goto('/#/boletos');
    await page.getByPlaceholder('Buscar por número do boleto, nosso número ou parcela...').fill(boleto.numero_boleto);

    await page.getByTestId(`liquidar-boleto-${boleto.id}`).click();
    // Valor total restante (o resto dos 5000)
    await page.getByTestId('liquidacao-valor-input').fill(Number(boleto.valor_parcela).toFixed(2));
    await page.getByTestId('liquidacao-confirmar-btn').click();
    await expectToast(page, 'Boleto liquidado com sucesso');

    // Sincronizar status (agora sem boletos vencidos, deve voltar para ATIVO)
    await request.post(`${apiBaseURL}/test-utils/sync-status`);

    // ── 7. Validar RETORNO para status ATIVO ───────────────────────────────
    await page.goto('/#/contratos');
    await page.getByPlaceholder('Buscar por número do contrato ou nome do cliente...').fill(contrato.numero_contrato);
    await expect(page.getByTestId(`contrato-status-${contrato.id}`)).toContainText(/Ativo/i);
    
    await expect(page.getByTestId(`contrato-status-${contrato.id}`)).toContainText(/Ativo/i);
  });
});
