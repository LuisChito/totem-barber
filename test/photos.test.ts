import { describe, it, expect } from 'vitest';
import { PHOTOS, HERO_SLIDES } from '../src/data/photos';
import { existsSync } from 'node:fs';

describe('fotos de Instagram', () => {
  it.each(Object.keys(PHOTOS))('%s tiene variantes WebP generadas', (name) => {
    // responsive() necesita el loader de imágenes de Astro; aquí basta con que existan las variantes
    for (const w of [400, 800]) expect(existsSync(`src/assets/img/instagram/${name}-${w}.webp`)).toBe(true);
  });

  it('la portada usa 5 fotos del catálogo', () => {
    expect(HERO_SLIDES).toHaveLength(5);
    for (const s of HERO_SLIDES) expect(PHOTOS).toHaveProperty(s);
  });

  it('cada foto tiene texto alternativo descriptivo y pie de foto', () => {
    for (const p of Object.values(PHOTOS)) {
      expect(p.alt.length).toBeGreaterThanOrEqual(20);
      expect(p.alt).not.toMatch(/Google/);
      expect(p.caption.length).toBeGreaterThan(0);
    }
  });
});
