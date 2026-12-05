import { describe, it, expect } from 'vitest';
import { canonicalURL } from '../src/lib/seo';
import { buildFaq } from '../src/lib/faq';
import { normalizeCode, icsEscape } from '../src/lib/format';
import business from '../src/data/business.json';
import services from '../src/data/services.json';
import type { Business, Service } from '../src/lib/types';

describe('canonical', () => {
  it('usa barra final igual que el sitemap', () => {
    expect(canonicalURL('https://totembarber.mx/', '/')).toBe('https://totembarber.mx/');
    expect(canonicalURL('https://totembarber.mx', '/servicios')).toBe('https://totembarber.mx/servicios/');
    expect(canonicalURL('https://totembarber.mx/', '/equipo/')).toBe('https://totembarber.mx/equipo/');
  });
});

describe('FAQ dinámico', () => {
  it('toma precios y horario de los datos', () => {
    const b = { ...(business as Business), hours: [{ weekday: 1, open: '10:00', close: '19:00' }] };
    const s = (services as Service[]).map((x) => (x.slug === 'corte-de-cabello' ? { ...x, price_cents: 30000 } : x));
    const txt = buildFaq(s, b).map((f) => f.a).join(' ');
    expect(txt).toContain('$300');
    expect(txt).not.toContain('$270');
    expect(txt).toContain('10 am');
    expect(txt).toMatch(/domingo.*cerrado|cerramos.*domingo|no abrimos/i);
  });
});

describe('format helpers', () => {
  it('normaliza códigos de cita', () => {
    expect(normalizeCode('tb7k3q')).toBe('TB-7K3Q');
    expect(normalizeCode('TB 7K3Q')).toBe('TB-7K3Q');
    expect(normalizeCode(' tb-7k3q ')).toBe('TB-7K3Q');
    expect(normalizeCode('7K3Q')).toBe('TB-7K3Q');
  });
  it('escapa texto ICS', () => {
    expect(icsEscape('Calle 36, Mérida; Yuc.\nMX')).toBe(String.raw`Calle 36\, Mérida\; Yuc.\nMX`);
  });
});
