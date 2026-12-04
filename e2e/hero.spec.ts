import { test, expect } from '@playwright/test';

const trackY = (page: import('@playwright/test').Page) =>
  page.locator('[data-hero-track]').first().evaluate((e) => new DOMMatrix(getComputedStyle(e).transform).m42);

test.describe('portada: columnas de fotos', () => {
  test('las columnas se mueven solas', async ({ page }) => {
    await page.goto('/');
    const a = await trackY(page);
    await page.waitForTimeout(2000);
    expect(await trackY(page)).not.toBe(a);
  });

  test.describe('con "reducir movimiento"', () => {
    test.use({ reducedMotion: 'reduce' });
    test('las columnas se quedan quietas', async ({ page }) => {
      await page.goto('/');
      const a = await trackY(page);
      await page.waitForTimeout(2000);
      expect(await trackY(page)).toBe(a);
    });
  });

  test.describe('sin JavaScript', () => {
    test.use({ javaScriptEnabled: false });
    test('se ven las fotos y el titular', async ({ page }) => {
      await page.goto('/');
      await expect(page.locator('[data-hero] img').first()).toBeVisible();
      await expect(page.locator('h1')).toBeVisible();
    });
  });
});
