import { test, expect } from '@playwright/test';

const PAGES = ['/', '/servicios/', '/equipo/', '/agendar/', '/cita/', '/aviso-de-privacidad/', '/no-existe'];

for (const vp of [{ width: 390, height: 844 }, { width: 1440, height: 900 }]) {
  test.describe(`a ${vp.width}px`, () => {
    test.use({ viewport: vp });

    for (const path of PAGES) {
      test(`${path} sin scroll horizontal`, async ({ page }) => {
        await page.goto(path);
        const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        expect(over).toBeLessThanOrEqual(0);
      });
    }

    test('el titular de la portada cabe en dos líneas', async ({ page }) => {
      await page.goto('/');
      const lines = await page.locator('h1').evaluate((h) => {
        const spans = Array.from(h.querySelectorAll('span'));
        // cada renglón (span) debe medir una sola línea de su propio tamaño
        return spans.map((s) => Math.round(s.getBoundingClientRect().height / parseFloat(getComputedStyle(s).lineHeight)));
      });
      expect(lines).toEqual([1, 1]);
    });

    test('el foco del teclado se ve en "Agenda tu corte"', async ({ page }) => {
      await page.goto('/');
      const target = page.locator('[data-hero]').getByRole('link', { name: 'Agenda tu corte' });
      for (let i = 0; i < 15 && !(await target.evaluate((e) => e === document.activeElement)); i++) await page.keyboard.press('Tab');
      await expect(target).toBeFocused();
      expect(await target.evaluate((e) => getComputedStyle(e).boxShadow)).not.toBe('none');
    });
  });
}

for (const width of [360, 768, 1440, 1920]) {
  test.describe(`pie a ${width}px`, () => {
    test.use({ viewport: { width, height: 900 } });
    test('el "TÓTEM" gigante no se encima ni se sale', async ({ page }) => {
      await page.goto('/');
      const r = await page.evaluate(() => {
        const g = document.querySelector('.site-footer .giant')!;
        const range = document.createRange();
        range.selectNodeContents(g);
        const t = range.getBoundingClientRect();
        const grid = document.querySelector('.site-footer .grid')!.getBoundingClientRect();
        return { top: t.top, gridBottom: grid.bottom, left: t.left, right: t.right, vw: innerWidth };
      });
      expect(r.top).toBeGreaterThanOrEqual(r.gridBottom);
      expect(r.left).toBeGreaterThanOrEqual(0);
      expect(r.right).toBeLessThanOrEqual(r.vw);
    });
  });
}

const giantInset = (page: import('@playwright/test').Page) =>
  page.locator('.site-footer .giant').evaluate((e) => {
    const m = getComputedStyle(e).clipPath.match(/inset\(([^)]*)\)/);
    return m ? parseFloat(m[1].split(/\s+/)[1] ?? m[1]) : 0; // lado derecho
  });

test.describe('pie: la máquina rapa el TÓTEM', () => {
  test('al llegar al pie, la máquina cruza de izquierda a derecha y deja el nombre completo', async ({ page }) => {
    await page.goto('/');
    await page.locator('.site-footer .giant').scrollIntoViewIfNeeded();
    const xs: number[] = [];
    const insets: number[] = [];
    for (let i = 0; i < 12; i++) {
      xs.push(await page.locator('.site-footer .clipper').evaluate((e) => e.getBoundingClientRect().left));
      insets.push(await giantInset(page));
      await page.waitForTimeout(120);
    }
    expect(Math.max(...insets)).toBeGreaterThan(0);
    expect(xs[xs.length - 1]).toBeGreaterThan(xs[0]);
    await page.waitForTimeout(2500);
    expect(await giantInset(page)).toBe(0);
  });

  test.describe('con "reducir movimiento"', () => {
    test.use({ reducedMotion: 'reduce' });
    test('el nombre se ve completo y no hay máquina', async ({ page }) => {
      await page.goto('/');
      await page.locator('.site-footer .giant').scrollIntoViewIfNeeded();
      await page.waitForTimeout(400);
      expect(await giantInset(page)).toBe(0);
      await expect(page.locator('.site-footer .clipper')).toBeHidden();
    });
  });

  test.describe('sin JavaScript', () => {
    test.use({ javaScriptEnabled: false });
    test('el nombre se ve completo y no hay máquina', async ({ page }) => {
      await page.goto('/');
      await expect(page.locator('.site-footer .giant')).toBeVisible();
      expect(await giantInset(page)).toBe(0);
      await expect(page.locator('.site-footer .clipper')).toBeHidden();
    });
  });
});
