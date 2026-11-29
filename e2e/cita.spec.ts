import { test, expect, request } from '@playwright/test';

const API = process.env.PUBLIC_API_URL || 'http://localhost:8080';

async function createAppointment(): Promise<{ code: string; phone: string }> {
  const ctx = await request.newContext({ extraHTTPHeaders: { Origin: 'http://localhost:4321' } });
  const d = new Date();
  for (let i = 15; i < 40; i++) {
    const day = new Date(d.getTime() + i * 86400000).toISOString().slice(0, 10);
    const av = await (await ctx.get(`${API}/api/public/availability?service_id=4&date=${day}`)).json();
    if (av.slots?.length) {
      const slot = av.slots[Math.floor(Math.random() * av.slots.length)];
      const phone = '99955502' + String(Math.floor(Math.random() * 90) + 10);
      const res = await ctx.post(`${API}/api/public/appointments`, {
        data: { service_id: 4, barber_id: slot.barber_ids[0], starts_at: slot.time, name: 'Cita E2E', phone, privacy_accepted: true, website: '' },
      });
      if (res.status() === 201) return { code: (await res.json()).code, phone };
    }
  }
  throw new Error('no slot available');
}

test('código inexistente: mensaje y link a agendar', async ({ page }) => {
  await page.goto('/cita/?codigo=TB-ZZZZ');
  await expect(page.getByRole('heading', { name: 'No encontramos esa cita' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Agendar una cita' })).toHaveAttribute('href', '/agendar');
});

test('sin código: formulario para escribirlo', async ({ page }) => {
  await page.goto('/cita/');
  await page.getByLabel('Código de tu cita').fill('tb-zzzz');
  await page.getByRole('button', { name: 'Buscar' }).click();
  await expect(page).toHaveURL(/codigo=TB-ZZZZ/);
  await expect(page.getByRole('heading', { name: 'No encontramos esa cita' })).toBeVisible();
});

test('consultar y cancelar una cita real', async ({ page }) => {
  const { code, phone } = await createAppointment();
  await page.goto('/cita/?codigo=' + code);
  await expect(page.locator('.status')).toHaveText('Confirmada');
  await expect(page.getByText('Delineado de cejas')).toBeVisible();
  await page.getByRole('button', { name: 'Cancelar cita' }).click();
  await page.getByLabel('Últimos 4 dígitos de tu WhatsApp').fill('0000');
  await page.getByRole('button', { name: 'Sí, cancelar' }).click();
  await expect(page.getByText('Esos dígitos no coinciden con el WhatsApp de la cita.')).toBeVisible();
  await page.getByLabel('Últimos 4 dígitos de tu WhatsApp').fill(phone.slice(-4));
  await page.getByRole('button', { name: 'Sí, cancelar' }).click();
  await expect(page.locator('.status')).toHaveText('Cancelada');
});
