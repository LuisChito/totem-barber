import { test, expect } from '@playwright/test';

const current = (page: import('@playwright/test').Page) =>
  page.locator('.hero-slide').evaluateAll((els) => els.findIndex((e) => e.classList.contains('is-on')));

test.describe('galería de la portada', () => {
  test('avanza sola a la siguiente foto', async ({ page }) => {
    await page.goto('/');
    expect(await current(page)).toBe(0);
    await expect.poll(() => current(page), { timeout: 9000 }).toBeGreaterThan(0);
  });

  test.describe('con "reducir movimiento"', () => {
    test.use({ reducedMotion: 'reduce' });
    test('se queda en la primera foto', async ({ page }) => {
      await page.goto('/');
      await page.waitForTimeout(8000);
      expect(await current(page)).toBe(0);
    });
  });

  test.describe('sin JavaScript', () => {
    test.use({ javaScriptEnabled: false });
    test('se ve la primera foto y el titular', async ({ page }) => {
      await page.goto('/');
      const first = page.locator('.hero-slide').first();
      await expect(first).toBeVisible();
      expect(await first.evaluate((e) => getComputedStyle(e).opacity)).toBe('1');
      await expect(page.locator('h1')).toBeVisible();
    });
  });
});
