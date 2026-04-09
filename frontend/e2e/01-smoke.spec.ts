import { expect, test } from '@playwright/test';

test.describe('Smoke - Navegacao Principal', () => {
  test('abre dashboard e navega nos modulos principais', async ({ page }) => {
    await page.goto('/#/');

    await expect(page.getByTestId('dashboard-page')).toBeVisible();
    await expect(page.getByTestId('dashboard-title')).toHaveText('Dashboard');

    await page.getByTestId('nav-clientes').click();
    await expect(page).toHaveURL(/#\/clientes/);
    await expect(page.getByRole('heading', { name: 'Clientes' })).toBeVisible();

    await page.getByTestId('nav-contratos').click();
    await expect(page).toHaveURL(/#\/contratos/);
    await expect(page.getByRole('heading', { name: 'Contratos' })).toBeVisible();

    await page.getByTestId('nav-boletos').click();
    await expect(page).toHaveURL(/#\/boletos/);
    await expect(page.getByRole('heading', { name: 'Boletos' })).toBeVisible();

    await page.getByTestId('nav-cnab').click();
    await expect(page).toHaveURL(/#\/cnab/);
    await expect(page.getByRole('heading', { name: 'CNAB' })).toBeVisible();
  });
});
