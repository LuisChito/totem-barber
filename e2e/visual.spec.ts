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
        const lh = parseFloat(getComputedStyle(h).lineHeight);
        // cada renglón (span) debe medir una sola línea
        return spans.map((s) => Math.round(s.getBoundingClientRect().height / lh));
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
