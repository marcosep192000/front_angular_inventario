import { expect, Page, test } from '@playwright/test';

const enabled = process.env.PLAYWRIGHT_SAFE_UI === 'true';
const supplierName = process.env.PLAYWRIGHT_SUPPLIER_NAME;

async function abrirPagosProveedor(page: Page): Promise<void> {
  test.skip(!enabled, 'Defina PLAYWRIGHT_SAFE_UI=true para habilitar únicamente verificaciones de lectura.');
  test.skip(!supplierName, 'Defina PLAYWRIGHT_SUPPLIER_NAME para elegir un proveedor existente sin crear datos.');

  await page.goto('/dashboard/supplier-list');
  const fila = page.locator('tr', { hasText: supplierName });
  await expect(fila).toBeVisible();
  await fila.getByRole('button', { name: 'Pagos del proveedor' }).click();
  await expect(page.locator('.pay-supplier-container')).toBeVisible();
}

test.describe('Pagos a proveedores seguros', () => {
  test('muestra proveedor, deuda y facturas sin confirmar operaciones', async ({ page }) => {
    await abrirPagosProveedor(page);
    const modal = page.locator('.pay-supplier-container');
    await expect(modal.getByText('Saldo pendiente')).toBeVisible();
    await expect(modal.getByText('Facturas del proveedor')).toBeVisible();
  });

  test('abre el detalle de factura sin modificarla cuando existe una factura pendiente', async ({ page }) => {
    await abrirPagosProveedor(page);
    const detalle = page.getByRole('button', { name: 'Ver detalle' }).first();
    test.skip(await detalle.count() === 0, 'El proveedor elegido no tiene una acción de detalle disponible.');
    await detalle.click();
    await expect(page.getByText('Detalle de Factura')).toBeVisible();
    await page.getByRole('button', { name: 'Cerrar' }).last().click();
  });

  test('abre el formulario de pago pero no lo confirma', async ({ page }) => {
    await abrirPagosProveedor(page);
    const pagar = page.getByRole('button', { name: 'Pagar', exact: true }).first();
    test.skip(await pagar.count() === 0, 'El proveedor elegido no tiene una factura pendiente apta para pago.');
    await pagar.click();
    await expect(page.getByText('Registrar pago')).toBeVisible();
  });
});
