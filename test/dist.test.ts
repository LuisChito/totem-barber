// Revisa el HTML generado (dist/) del inicio. Requiere `npm run build` antes.
import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';

function page(path = 'dist/index.html'): string {
  if (!existsSync(path)) throw new Error('No existe ' + path + ': corre `npm run build` primero');
  return readFileSync(path, 'utf8');
}
const text = (html: string) => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
const imgs = (html: string, cls: string) => (html.match(/<img\b[^>]*>/g) || []).filter((t) => new RegExp(`class="[^"]*\\b${cls}\\b`).test(t));

describe('portada (galería oscura)', () => {
  const html = page();

  it('tiene 5 fotos; la primera carga con prioridad y las demás en diferido', () => {
    const slides = imgs(html, 'hero-slide');
    expect(slides).toHaveLength(5);
    expect(slides[0]).toMatch(/fetchpriority="high"/);
    expect(slides[0]).not.toMatch(/loading="lazy"/);
    for (const s of slides.slice(1)) expect(s).toMatch(/loading="lazy"/);
    expect(slides[0]).toMatch(/class="[^"]*\bis-on\b/);
  });

  it('el titular dice "Fade y navaja en Montejo"', () => {
    const h1 = html.match(/<h1\b[\s\S]*?<\/h1>/)?.[0] ?? '';
    expect(text(h1)).toMatch(/Fade y navaja/);
    expect(text(h1)).toMatch(/en Montejo/);
  });

  it('muestra 18 reseñas sin atribuirlas a Google', () => {
    expect(text(html)).toMatch(/18 reseñas/);
    expect(html.replace(/Google Maps/g, '')).not.toMatch(/Google/);
  });

  it('el botón principal lleva a agendar', () => {
    expect(html).toMatch(/<a\b[^>]*href="\/agendar"[^>]*>[^<]*(<[^>]+>[^<]*)*?Agenda tu corte/);
  });
});
