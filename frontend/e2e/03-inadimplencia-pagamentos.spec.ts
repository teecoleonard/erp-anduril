import { expect, test } from '@playwright/test';
import { buildScenarioData, generateValidCpf } from './helpers/data';
import { expectToast } from './helpers/ui';

const apiBaseURL = process.env.PLAYWRIGHT_API_BASE_URL || 'http://localhost:3000';

test.describe('Jornada Inadimplencia e Pagamentos', () => {
  test('aplica liquidacao parcial e total com transicao de status', async ({ page, request }) => {
    const data = buildScenarioData();

    const clienteResp = await request.post(`${apiBaseURL}/cadastro-contratual`, {
      data: {
        nome_completo: `Cliente Cobranca ${data.clienteNome}`,
        cpf_cnpj: generateValidCpf(),
      },
    });
    expect(clienteResp.ok()).toBeTruthy();
    const cliente = await clienteResp.json();

    const terrenoResp = await request.post(`${apiBaseURL}/terrenos`, {
      data: {
        matricula: `MAT-COB-${Date.now()}`,
        preco: 50000,
        status: 'disponivel',
      },
    });
    expect(terrenoResp.ok()).toBeTruthy();
    const terreno = await terrenoResp.json();

    const contratoResp = await request.post(`${apiBaseURL}/contratos`, {
      data: {
        numero_contrato: `COB-${Date.now()}`,
        cliente_id: cliente.id,
        terreno_id: terreno.id,
        valor_total: 50000,
        valor_entrada: 0,
        quantidade_parcelas: 2,
        dia_do_vencimento: 5,
        data_assinatura: '2024-01-10',
        status: 'ativo',
      },
    });
    expect(contratoResp.ok()).toBeTruthy();
    const contrato = await contratoResp.json();

    const gerarResp = await request.post(`${apiBaseURL}/boletos/gerar-manualmente`, {
      data: { contrato_id: contrato.id, parcelas: [1] },
    });
    expect(gerarResp.ok()).toBeTruthy();

    const boletosResp = await request.get(`${apiBaseURL}/boletos/contrato/${contrato.id}`);
    expect(boletosResp.ok()).toBeTruthy();
    const boletos = await boletosResp.json();
    expect(Array.isArray(boletos)).toBeTruthy();
    expect(boletos.length).toBeGreaterThan(0);
    const boleto = boletos[0];

    await page.goto('/#/boletos');
    await page
      .getByPlaceholder('Buscar por número do boleto, nosso número ou parcela...')
      .fill(boleto.numero_boleto);

    await page.getByTestId(`liquidar-boleto-${boleto.id}`).click();
    const valorParcial = (Number(boleto.valor_parcela) / 2).toFixed(2);
    await page.getByTestId('liquidacao-valor-input').fill(valorParcial);
    await page.getByTestId('liquidacao-confirmar-btn').click();
    await expectToast(page, 'Boleto liquidado com sucesso');
    await expect(page.getByTestId(`boleto-status-${boleto.id}`)).toContainText(/Aberto Parcialmente/i);

    await page.getByTestId(`liquidar-boleto-${boleto.id}`).click();
    await page.getByTestId('liquidacao-valor-input').fill(Number(boleto.valor_parcela).toFixed(2));
    await page.getByTestId('liquidacao-confirmar-btn').click();
    await expectToast(page, 'Boleto liquidado com sucesso');
    await expect(page.getByTestId(`boleto-status-${boleto.id}`)).toContainText(/Baixado/i);
  });
});
