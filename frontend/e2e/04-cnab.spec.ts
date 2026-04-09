import path from 'path';
import { fileURLToPath } from 'url';
import { expect, test } from '@playwright/test';
import { generateValidCpf } from './helpers/data';
import { expectToast } from './helpers/ui';

const apiBaseURL = process.env.PLAYWRIGHT_API_BASE_URL || 'http://localhost:3000';
const currentDir = path.dirname(fileURLToPath(import.meta.url));

test.describe('Jornada CNAB', () => {
  test('gera remessa e processa retorno fake via upload', async ({ page, request }) => {
    const cpf = generateValidCpf();
    const sufixo = Date.now();

    const clienteResp = await request.post(`${apiBaseURL}/cadastro-contratual`, {
      data: {
        nome_completo: `Cliente CNAB ${sufixo}`,
        cpf_cnpj: cpf,
      },
    });
    expect(clienteResp.ok()).toBeTruthy();
    const cliente = await clienteResp.json();

    const terrenoResp = await request.post(`${apiBaseURL}/terrenos`, {
      data: {
        matricula: `MAT-CNAB-${sufixo}`,
        preco: 70000,
        status: 'disponivel',
      },
    });
    expect(terrenoResp.ok()).toBeTruthy();
    const terreno = await terrenoResp.json();

    const contratoResp = await request.post(`${apiBaseURL}/contratos`, {
      data: {
        numero_contrato: `CNAB-${sufixo}`,
        cliente_id: cliente.id,
        terreno_id: terreno.id,
        valor_total: 70000,
        valor_entrada: 0,
        quantidade_parcelas: 2,
        dia_do_vencimento: 10,
        data_assinatura: '2025-01-10',
        status: 'ativo',
      },
    });
    expect(contratoResp.ok()).toBeTruthy();
    const contrato = await contratoResp.json();

    const gerarBoletosResp = await request.post(`${apiBaseURL}/boletos/gerar-manualmente`, {
      data: { contrato_id: contrato.id, parcelas: [1] },
    });
    expect(gerarBoletosResp.ok()).toBeTruthy();

    await page.goto('/#/cnab');
    await page.getByTestId('nova-remessa-btn').click();
    await page.getByTestId('remessa-data-inicial').fill('2024-01-01');
    await page.getByTestId('remessa-data-final').fill('2030-12-31');
    await page.getByRole('button', { name: 'Filtrar' }).click();

    const primeiroCheckbox = page.locator('.boleto-item input[type="checkbox"]').first();
    await expect(primeiroCheckbox).toBeVisible();
    await primeiroCheckbox.check();

    await page.getByTestId('gerar-remessa-confirmar-btn').click();
    await expectToast(page, 'Remessa gerada e salva com sucesso');
    await expect(page.locator('.historico-remessas .historico-item').first()).toBeVisible();

    let retornoProcessado = false;
    await page.route('**/cnab/retorno/importar', async (route) => {
      retornoProcessado = true;
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          retornoId: 999001,
          numeroRetorno: 'RET-FAKE-E2E',
          quantidadeBoletos: 1,
          boletosConfirmados: 0,
          boletosLiquidados: 1,
          boletosAposBaixa: 0,
          boletosBaixados: 0,
          boletosEmCarteira: 0,
          boletosRejeitados: 0,
          atualizados: 1,
          naoEncontrados: 0,
          erros: 0,
        }),
      });
    });

    await page.route('**/cnab/retornos*', async (route) => {
      if (!retornoProcessado) {
        await route.continue();
        return;
      }
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify([
          {
            id: 999001,
            remessaId: null,
            numeroRetorno: 'RET-FAKE-E2E',
            dataProcessamento: new Date().toISOString().slice(0, 10),
            quantidadeRegistros: 1,
            quantidadeConfirmados: 0,
            quantidadeAceitos: 0,
            quantidadeAposBaixa: 0,
            quantidadeBaixados: 0,
            quantidadeEmCarteira: 0,
            quantidadeRejeitados: 0,
            arquivoProcessado: 'retorno-exemplo-fake.txt',
            observacoes: 'Processado em teste E2E',
            createdAt: new Date().toISOString(),
          },
        ]),
      });
    });

    await page.getByTestId('processar-retorno-btn').click();
    const fixturePath = path.join(currentDir, 'fixtures', 'retorno-exemplo-fake.txt');
    await page.getByTestId('cnab-retorno-input').setInputFiles(fixturePath);
    await page.getByTestId('cnab-retorno-confirmar-btn').click();
    await expectToast(page, 'Retorno processado com sucesso');
    await expect(page.getByText('RET-FAKE-E2E')).toBeVisible();
  });
});
