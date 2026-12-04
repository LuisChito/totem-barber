import { test, expect } from '@playwright/test';

test('el título de /servicios/ nunca se oculta al cargar', async ({ page }) => {
  await page.goto('/servicios/');
  const seen: number[] = [];
  for (let i = 0; i < 15; i++) {
    seen.push(Number(await page.locator('h1').evaluate((e) => getComputedStyle(e).opacity)));
    await page.waitForTimeout(80);
  }
  expect(Math.min(...seen)).toBe(1);
});

test.describe('escritorio', () => {
  test.use({ viewport: { width: 1440, height: 900 } });
  test('en el inicio, el botón de agendar sigue a la vista al bajar', async ({ page }) => {
    await page.goto('/');
    await page.locator('#resenas').scrollIntoViewIfNeeded();
    await page.waitForTimeout(300);
    await expect(page.locator('.site-header .btn-agendar')).toBeInViewport();
  });
});
