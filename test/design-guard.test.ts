// Guardia de diseño: evita que vuelvan los recursos que hacían ver la web "hecha por IA"
// y las afirmaciones falsas sobre las reseñas. Cada tarea del rework agrega sus archivos a MIGRATED.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

const MIGRATED = ['src/styles/global.css', 'src/layouts/Base.astro', 'src/scripts/motion.ts',
  'src/components/Header.astro', 'src/components/Footer.astro', 'src/components/CtaBar.astro',
  'src/components/Hero.astro', 'src/scripts/hero-slideshow.ts',
  'src/components/ServiceTotem.astro', 'src/components/Gallery.astro',
  'src/components/BarberCard.astro', 'src/components/Reviews.astro', 'src/components/Location.astro', 'src/components/Faq.astro', 'src/pages/index.astro',
  'src/pages/servicios.astro', 'src/pages/equipo.astro', 'src/pages/404.astro', 'src/pages/aviso-de-privacidad.astro', 'src/pages/agendar.astro', 'src/pages/cita.astro'];

const BANNED: [RegExp, string][] = [
  [/Cormorant|Montserrat/, 'tipografía vieja'],
  [/(linear|radial)-gradient/, 'degradado'],
  [/backdrop-filter/, 'efecto vidrio'],
  [/marquee/i, 'cinta de texto corriendo'],
  [/border-radius:(?!\s*(0[;\s}]|50%|999px))[^;}]+/, 'esquina suave'],
  [/box-shadow:(?!\s*none)(?![^;]*inset)(?![^;]*var\(--focus\))[^;}]+/, 'sombra en reposo'],
  [/var\(--(concreto|linea|piedra|f-display)/, 'token viejo'],
  [/Google(?!\s*Maps)/, 'atribuir reseñas a Google'],
  [/\[data-reveal\][^{]*\{[^}]*opacity:\s*0/, 'contenido oculto sin JS'],
];

function violations(file: string): string[] {
  const lines = readFileSync(file, 'utf8').split('\n');
  const out: string[] = [];
  lines.forEach((line, i) => {
    for (const [re, label] of BANNED) if (re.test(line)) out.push(`${file}:${i + 1} ${label}: ${line.trim()}`);
  });
  return out;
}

describe('guardia de diseño', () => {
  it.each(MIGRATED)('%s no usa recursos prohibidos', (file) => {
    expect(violations(file)).toEqual([]);
  });

  it('global.css define los seis colores con sus valores exactos', () => {
    const css = readFileSync('src/styles/global.css', 'utf8');
    const tokens = {
      '--carbon': '#0d0c0b', '--carbon-2': '#171513', '--oro': '#d4a72c',
      '--oro-claro': '#f0c64a', '--tinto': '#5a1a14', '--hueso': '#f1ebdf',
    };
    for (const [name, value] of Object.entries(tokens)) {
      expect(css).toMatch(new RegExp(`${name}:\\s*${value}`, 'i'));
    }
  });
});
