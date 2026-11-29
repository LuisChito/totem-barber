import { test, expect } from '@playwright/test';

// Elige un día abierto (no martes) a 9-13 días de hoy para no chocar con citas de otras pruebas.
async function pickOpenDay(page: import('@playwright/test').Page) {
  const days = page.locator('.bk-day:not([disabled])');
  await expect(days.first()).toBeVisible();
  const n = await days.count();
  await days.nth(Math.min(n - 1, 9 + Math.floor(Math.random() * 3))).click();
}

test('reservar corte con Leo y ver el código', async ({ page }) => {
  await page.goto('/agendar?servicio=corte-de-cabello&barbero=leo');
  await expect(page.getByRole('heading', { name: '¿Qué día y a qué hora?' })).toBeVisible();
  await pickOpenDay(page);
  const times = page.locator('.bk-time');
  await expect(times.first()).toBeVisible();
  await times.nth(Math.floor(Math.random() * Math.min(await times.count(), 20))).click();
  await page.getByLabel('Nombre').fill('E2E Playwright');
  await page.getByLabel('WhatsApp').fill('999 555 01' + String(Math.floor(Math.random() * 90) + 10));
  await page.getByRole('button', { name: 'Confirmar cita' }).click();
  await expect(page.getByText('Acepta el aviso de privacidad para continuar.')).toBeVisible();
  await page.getByLabel(/Acepto el aviso de privacidad/).check();
  await page.getByRole('button', { name: 'Confirmar cita' }).click();
  await expect(page.locator('.bk-code')).toHaveText(/^TB-[A-Z0-9]{4}$/);
  await expect(page.getByRole('link', { name: 'Ver mi cita' })).toHaveAttribute('href', /\/cita\/\?codigo=TB-/);
});

test('teléfono inválido no se envía', async ({ page }) => {
  await page.goto('/agendar?servicio=corte-de-barba&barbero=ray');
  await pickOpenDay(page);
  await page.locator('.bk-time').first().click();
  await page.getByLabel('Nombre').fill('Juan');
  await page.getByLabel('WhatsApp').fill('12345');
  await page.getByLabel(/Acepto el aviso de privacidad/).check();
  await page.getByRole('button', { name: 'Confirmar cita' }).click();
  await expect(page.getByText('Escribe 10 dígitos, por ejemplo 999 123 4567.')).toBeVisible();
});

test('api down: ofrece WhatsApp y llamada', async ({ page }) => {
  await page.route('**/api/public/**', (route) => route.abort());
  await page.goto('/agendar?servicio=corte-de-cabello');
  await page.getByRole('button', { name: /El primero disponible/ }).click();
  await pickOpenDay(page);
  await expect(page.getByRole('heading', { name: 'Agenda en línea no disponible por ahora' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Agendar por WhatsApp' })).toHaveAttribute('href', /^https:\/\/wa\.me\/529902065981\?text=/);
  await expect(page.getByRole('link', { name: 'Llamar' })).toHaveAttribute('href', 'tel:9902065981');
});

test('sin scroll horizontal en celular', async ({ page }) => {
  for (const path of ['/', '/servicios', '/equipo', '/agendar']) {
    await page.goto(path);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow, path).toBeLessThanOrEqual(0);
  }
});

test('respuesta lenta de un día anterior no pisa los horarios del día elegido', async ({ page }) => {
  let first = true;
  await page.route('**/api/public/availability**', async (route) => {
    const date = new URL(route.request().url()).searchParams.get('date')!;
    const slow = first;
    first = false;
    if (slow) await new Promise((r) => setTimeout(r, 1500));
    await route.fulfill({ json: { date, slots: [{ time: `${date}T${slow ? '11:00' : '15:30'}:00-06:00`, barber_ids: [2] }] } });
  });
  await page.goto('/agendar?servicio=corte-de-cabello');
  await page.getByRole('button', { name: /El primero disponible/ }).click();
  const days = page.locator('.bk-day:not([disabled])');
  await days.nth(3).click();
  await days.nth(4).click();
  await page.waitForTimeout(2000);
  await expect(page.locator('.bk-time')).toHaveText(['15:30']);
});

test('429 al consultar horarios avisa en lugar de decir "sin horarios"', async ({ page }) => {
  await page.route('**/api/public/availability**', (route) => route.fulfill({ status: 429, json: { error: 'rate_limited' } }));
  await page.goto('/agendar?servicio=corte-de-cabello');
  await page.getByRole('button', { name: /El primero disponible/ }).click();
  await page.locator('.bk-day:not([disabled])').nth(2).click();
  await expect(page.getByText(/Demasiados intentos/)).toBeVisible();
});
