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

for (const vp of [{ width: 360, height: 800 }, { width: 412, height: 915 }, { width: 1920, height: 1080 }]) {
  test.describe(`columnas a ${vp.width}x${vp.height}`, () => {
    test.use({ viewport: vp });
    test('el carril alcanza para cubrir la columna durante todo el bucle', async ({ page }) => {
      await page.goto('/');
      const r = await page.locator('.hero-col').evaluateAll((cols) => cols.map((c) => {
        const t = c.querySelector<HTMLElement>('[data-hero-track]')!;
        const copies = Number(t.dataset.copies || 2);
        return { col: c.getBoundingClientRect().height, rest: t.scrollHeight - t.scrollHeight / copies };
      }));
      for (const x of r) expect(x.rest).toBeGreaterThanOrEqual(x.col);
    });
    test('el titular cabe en dos líneas', async ({ page }) => {
      await page.goto('/');
      const lines = await page.locator('h1').evaluate((h) => Array.from(h.querySelectorAll('span')).map((s) => Math.round(s.getBoundingClientRect().height / parseFloat(getComputedStyle(s).lineHeight))));
      expect(lines).toEqual([1, 1]);
    });
  });
}

for (const width of [1440, 1920, 2560]) {
  test.describe(`portada centrada a ${width}px`, () => {
    test.use({ viewport: { width, height: 1000 } });
    test('las columnas terminan donde termina el contenedor del texto', async ({ page }) => {
      await page.goto('/');
      const r = await page.evaluate(() => {
        const wrap = document.querySelector('[data-hero] .hero-body')!;
        const cs = getComputedStyle(wrap);
        const wb = wrap.getBoundingClientRect();
        const cols = document.querySelector('[data-hero] .cols')!.getBoundingClientRect();
        return { wrapRight: wb.right - parseFloat(cs.paddingRight), wrapLeft: wb.left + parseFloat(cs.paddingLeft), colsRight: cols.right, vw: innerWidth };
      });
      expect(Math.abs(r.colsRight - r.wrapRight)).toBeLessThanOrEqual(2);
      // márgenes iguales a ambos lados
      expect(Math.abs(r.wrapLeft - (r.vw - r.colsRight))).toBeLessThanOrEqual(2);
    });
  });
}

for (const vp of [{ width: 360, height: 800 }, { width: 390, height: 844 }]) {
  test.describe(`celular ${vp.width}x${vp.height}`, () => {
    test.use({ viewport: vp });
    test('las fotos van debajo del texto, no detrás, y se asoman en la primera pantalla', async ({ page }) => {
      await page.goto('/');
      const r = await page.evaluate(() => {
        const cols = document.querySelector('[data-hero] .cols')!.getBoundingClientRect();
        const body = document.querySelector('[data-hero] .hero-body')!.getBoundingClientRect();
        return { colsTop: cols.top, bodyBottom: body.bottom, vh: innerHeight };
      });
      expect(r.colsTop).toBeGreaterThanOrEqual(r.bodyBottom - 1);
      expect(r.colsTop).toBeLessThan(r.vh - 120);
    });
  });
}
