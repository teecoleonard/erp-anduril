import { expect, test } from '@playwright/test';
import { buildScenarioData } from './helpers/data';
import { expectToast } from './helpers/ui';

const apiBaseURL = process.env.PLAYWRIGHT_API_BASE_URL || 'http://localhost:3000';

test.describe('Jornada Contratos', () => {
  test('cria cliente, terreno e contrato; valida status e gera boletos', async ({ page, request }) => {
    const data = buildScenarioData();

    await page.goto('/#/clientes');
    await page.getByTestId('novo-cliente-btn').click();
    await page.getByTestId('cliente-nome-input').fill(data.clienteNome);
    await page.getByTestId('cliente-cpf-input').fill(data.clienteCpf);
    await page.getByTestId('cliente-submit-btn').click();
    await expectToast(page, 'Cliente criado com sucesso');

    await page.goto('/#/terrenos');
    await page.getByTestId('novo-terreno-btn').click();
    await page.getByTestId('terreno-matricula-input').fill(data.terrenoMatricula);
    await page.getByTestId('terreno-preco-input').fill('100000');
    await page.locator('input[name="area"]').fill('150');
    await page.locator('input[name="custo"]').fill('0');
    await page.getByTestId('terreno-submit-btn').click();
    await expectToast(page, 'Terreno criado com sucesso');

    const clientesResp = await request.get(`${apiBaseURL}/cadastro-contratual`);
    expect(clientesResp.ok()).toBeTruthy();
    const clientes = await clientesResp.json();
    const clienteCriado = clientes.find((item: any) => item.nome_completo === data.clienteNome);
    expect(clienteCriado).toBeTruthy();

    const terrenosResp = await request.get(`${apiBaseURL}/terrenos`);
    expect(terrenosResp.ok()).toBeTruthy();
    const terrenos = await terrenosResp.json();
    const terrenoCriado = terrenos.find((item: any) => item.matricula === data.terrenoMatricula);
    expect(terrenoCriado).toBeTruthy();

    await page.goto('/#/contratos');
    await page.getByTestId('novo-contrato-btn').click();
    await page.getByTestId('contrato-numero-input').fill(data.contratoNumero);
    await page.getByTestId('contrato-cliente-select').selectOption(String(clienteCriado.id));
    await page.getByTestId('contrato-terreno-select').selectOption(String(terrenoCriado.id));
    await page.locator('input[name="valor_total"]').fill('100000');
    await page.locator('input[name="valor_entrada"]').fill('0');
    await page.locator('input[name="quantidade_parcelas"]').fill('6');
    await page.locator('input[name="primeira_parcela"]').fill('16666.67');
    await page.getByTestId('contrato-dia-vencimento-input').fill('7');
    const today = new Date().toISOString().split('T')[0];
    await page.locator('input[name="data_assinatura"]').fill(today);
    await page.getByTestId('contrato-submit-btn').click();
    await expectToast(page, 'Contrato criado com sucesso');

    const contratoRow = page.locator('tr', { hasText: data.contratoNumero }).first();
    await expect(contratoRow).toBeVisible();
    await expect(contratoRow).toContainText(/ATIVO/i);

    await page.goto('/#/terrenos');
    await page.getByPlaceholder('Buscar por matrícula ou descrição...').fill(data.terrenoMatricula);
    const terrenoRow = page.locator('tr', { hasText: data.terrenoMatricula }).first();
    await expect(terrenoRow).toBeVisible();
    await expect(terrenoRow).toContainText(/vendido/i);

    const contratosResp = await request.get(`${apiBaseURL}/contratos`);
    expect(contratosResp.ok()).toBeTruthy();
    const contratos = await contratosResp.json();
    const contratoCriado = contratos.find((item: any) => item.numero_contrato === data.contratoNumero);
    expect(contratoCriado).toBeTruthy();

    const gerarBoletosResp = await request.post(`${apiBaseURL}/boletos/gerar-manualmente`, {
      data: { contrato_id: contratoCriado.id },
    });
    expect(gerarBoletosResp.ok()).toBeTruthy();

    const boletosContratoResp = await request.get(`${apiBaseURL}/boletos/contrato/${contratoCriado.id}`);
    expect(boletosContratoResp.ok()).toBeTruthy();
    const boletosContrato = await boletosContratoResp.json();
    expect(Array.isArray(boletosContrato)).toBeTruthy();
    expect(boletosContrato.length).toBeGreaterThan(0);

    await page.goto('/#/boletos');
    const filtroContratoSelect = page
      .locator('.filters-section .filter-group')
      .filter({ hasText: 'Contrato:' })
      .locator('select')
      .first();
    await filtroContratoSelect.selectOption(String(contratoCriado.id));
    await expect(page.locator('tbody tr').first()).not.toContainText('Nenhum boleto encontrado');
  });
});
