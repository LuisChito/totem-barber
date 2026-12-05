// Resuelve las variantes WebP generadas por scripts/images.mjs (nombre-400/800/1200/1600.webp)
// a URLs con hash de Astro, listas para <img srcset>.
import type { ImageMetadata } from 'astro';

const files = import.meta.glob<{ default: ImageMetadata }>('../assets/img/**/*.webp', { eager: true });

export interface Responsive { src: string; srcset: string; width: number; height: number }

export function responsive(group: string, name: string): Responsive {
  const variants = Object.entries(files)
    .map(([path, mod]) => {
      const m = path.match(new RegExp(`/${group}/${name}-(\\d+)\\.webp$`));
      return m ? { w: Number(m[1]), img: mod.default } : null;
    })
    .filter((v): v is { w: number; img: ImageMetadata } => !!v)
    .sort((a, b) => a.w - b.w);
  if (!variants.length) throw new Error(`Imagen no encontrada: ${group}/${name}`);
  // dedup por ancho real (withoutEnlargement puede repetir tamaños)
  const seen = new Set<number>();
  const uniq = variants.filter((v) => (seen.has(v.img.width) ? false : (seen.add(v.img.width), true)));
  const largest = uniq[uniq.length - 1].img;
  const mid = uniq[Math.min(1, uniq.length - 1)].img;
  return {
    src: mid.src,
    srcset: uniq.map((v) => `${v.img.src} ${v.img.width}w`).join(', '),
    width: largest.width,
    height: largest.height,
  };
}
