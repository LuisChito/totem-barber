// Revisa el HTML generado (dist/) del inicio. Requiere `npm run build` antes.
import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { PHOTOS } from '../src/data/photos';

// las URLs construidas son /_astro/<nombre>-<ancho>.<hash>.webp
const NAMES = Object.keys(PHOTOS).join('|');
const IG = new RegExp(`/_astro/(${NAMES})-\\d+\\.`);
const IG_ALL = new RegExp(`<img\\b[^>]*/_astro/(${NAMES})-\\d+\\.`, 'g');

function page(path = 'dist/index.html'): string {
  if (!existsSync(path)) throw new Error('No existe ' + path + ': corre `npm run build` primero');
  return readFileSync(path, 'utf8');
}
const text = (html: string) => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
const imgs = (html: string, cls: string) => (html.match(/<img\b[^>]*>/g) || []).filter((t) => new RegExp(`class="[^"]*\\b${cls}\\b`).test(t));

describe('portada (tótem de fotos)', () => {
  const html = page();
  const start = html.search(/<section\b[^>]*data-hero/);
  const hero = start < 0 ? '' : html.slice(start, html.indexOf('</section>', start));

  it('tiene 3 columnas de fotos; la primera foto carga con prioridad', () => {
    expect((hero.match(/class="hero-col\b/g) || []).length).toBe(3);
    const first = hero.match(/<img\b[^>]*>/)?.[0] ?? '';
    expect(first).toMatch(/fetchpriority="high"/);
    expect(first).not.toMatch(/loading="lazy"/);
    expect(html).not.toMatch(/hero-slide/);
  });

  it('las columnas son decorativas: ocultas a lectores de pantalla', () => {
    expect(hero).toMatch(/class="cols"[^>]*aria-hidden="true"|aria-hidden="true"[^>]*class="cols"/);
    for (const img of hero.match(/<img[^>]*>/g) || []) expect(img).toMatch(/alt=""/);
  });

  it('el titular dice el nombre: "Tótem Barber Studio"', () => {
    const h1 = html.match(/<h1\b[\s\S]*?<\/h1>/)?.[0] ?? '';
    expect(text(h1)).toMatch(/Tótem/);
    expect(text(h1)).toMatch(/Barber Studio/);
    expect(text(hero)).toMatch(/Barbería en Francisco de Montejo, Mérida/);
  });

  it('no muestra el número de reseñas ni las atribuye a Google', () => {
    expect(text(html)).not.toMatch(/18 reseñas/);
    expect(html.replace(/Google Maps/g, '')).not.toMatch(/Google/);
  });

  it('el botón principal lleva a agendar', () => {
    expect(html).toMatch(/<a\b[^>]*href="\/agendar"[^>]*>[^<]*(<[^>]+>[^<]*)*?Agenda tu corte/);
  });
});

const section = (html: string, id: string) => {
  const start = html.search(new RegExp(`<section\\b[^>]*id="${id}"`));
  if (start < 0) return '';
  const end = html.indexOf('</section>', start);
  return html.slice(start, end);
};

describe('inicio: precios y trabajos', () => {
  const html = page();

  it('precios en un bloque de oro con los cinco precios', () => {
    const s = section(html, 'servicios');
    expect(s).toMatch(/^<section\b[^>]*class="[^"]*\bon-oro\b/);
    for (const p of ['$270', '$200', '$390', '$100', '$580']) expect(text(s)).toContain(p);
    expect(s).not.toMatch(/<ol\b/);
  });

  it('"En cada visita" va dentro de precios, con foto y sin íconos', () => {
    const s = section(html, 'servicios');
    expect(text(s)).toMatch(/toalla caliente/i);
    expect(s).toMatch(IG);
    expect(s).not.toMatch(/<svg\b/);
  });

  it('trabajos muestra al menos 3 fotos de Instagram', () => {
    const s = section(html, 'galeria');
    expect(text(s)).toMatch(/Salido de la silla/i);
    expect((s.match(IG_ALL) || []).length).toBeGreaterThanOrEqual(3);
  });
});

describe('inicio: equipo, reseñas y cierre', () => {
  const html = page();

  it('equipo sobre tinto, con un enlace para agendar con cada barbero', () => {
    const s = section(html, 'equipo');
    expect(s).toMatch(/^<section\b[^>]*class="[^"]*\bon-tinto\b/);
    expect(text(s)).toMatch(/Elige a tu barbero/i);
    expect((s.match(/href="\/agendar\?barbero=/g) || []).length).toBe(3);
  });

  it('reseñas: 5.0 grande, sin número de reseñas, presentadas como resumen', () => {
    const s = section(html, 'resenas');
    expect(text(s)).toContain('5.0');
    expect(text(s)).toMatch(/Resumen de la reseña de/);
  });

  it('cierre en oro con "Tu silla te espera en Montejo" y botón a agendar', () => {
    const s = section(html, 'cierre');
    expect(s).toMatch(/^<section\b[^>]*class="[^"]*\bon-oro\b/);
    expect(text(s)).toMatch(/Tu silla te espera en Montejo/i);
    expect(s).toMatch(/href="\/agendar"/);
  });
});
