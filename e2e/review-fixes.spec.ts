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

test('la primera foto no da un salto de zoom al repetir la galería', async ({ page }) => {
  test.setTimeout(70_000);
  await page.goto('/');
  const slide = page.locator('.hero-slide').first();
  let prev: number | null = null;
  let worst = 0;
  const end = Date.now() + 36_000; // una vuelta completa: 5 × (5 s + 1.2 s)
  while (Date.now() < end) {
    const { o, s } = await slide.evaluate((e) => {
      const m = new DOMMatrix(getComputedStyle(e).transform);
      return { o: Number(getComputedStyle(e).opacity), s: m.a };
    });
    if (o > 0.5 && prev !== null) worst = Math.max(worst, prev - s); // zoom que baja de golpe mientras se ve
    prev = o > 0.5 ? s : null;
    await page.waitForTimeout(100);
  }
  expect(worst).toBeLessThan(0.02);
});
