#!/usr/bin/env node
// Convierte las fotos originales (src/assets/raw/**) a WebP en 3 anchos y genera src/data/gallery.json.
//   node scripts/images.mjs            -> convierte
//   node scripts/images.mjs --check    -> falla (exit 1) si hay .jpg/.jpeg/.png fuera de raw/ (todo debe ser WebP)
//   --root <dir>                       -> raíz del proyecto (para pruebas)
import sharp from 'sharp';
import { readdirSync, statSync, mkdirSync, writeFileSync, existsSync, readFileSync } from 'node:fs';
import { join, relative, basename, extname, dirname, sep } from 'node:path';

const args = process.argv.slice(2);
const root = args.includes('--root') ? args[args.indexOf('--root') + 1] : process.cwd();
const RAW = join(root, 'src', 'assets', 'raw');
const OUT = join(root, 'src', 'assets', 'img');
const WIDTHS = [400, 800, 1200, 1600];
const ALTS = {
  'fade-texturizado': 'Corte fade con textura rizada en Tótem Barber Studio',
  'cliente-en-silla': 'Cliente en la silla de barbería de Tótem en Mérida',
  'rizos-raya-lateral': 'Corte con rizos y raya lateral marcada',
  'fade-con-diseno': 'Fade bajo con diseño de líneas a navaja',
  'fade-con-barba': 'Fade con barba perfilada en Tótem Barber Studio',
  'momentos-totem': 'Corte clásico con degradado en Tótem Barber Studio',
  'barbero-trabajando': 'Barbero de Tótem realizando un corte en Mérida',
};

function walk(dir, out = []) {
  if (!existsSync(dir)) return out;
  for (const f of readdirSync(dir)) {
    if (['node_modules', '.git', 'dist', '.astro'].includes(f)) continue;
    const p = join(dir, f);
    if (statSync(p).isDirectory()) walk(p, out);
    else out.push(p);
  }
  return out;
}

if (args.includes('--check')) {
  const bad = [...walk(join(root, 'src')), ...walk(join(root, 'public'))]
    .filter((p) => /\.(jpe?g|png)$/i.test(p) && !p.startsWith(RAW + sep))
    .filter((p) => !/(favicon|apple-touch-icon|icon-\d+)\.png$/i.test(p));
  if (bad.length) {
    console.error('Imágenes que no son WebP:\n' + bad.map((b) => ' - ' + relative(root, b)).join('\n'));
    process.exit(1);
  }
  console.log('OK: todas las imágenes del sitio son WebP');
  process.exit(0);
}

const gallery = [];
for (const file of walk(RAW).filter((p) => /\.(jpe?g|png|webp)$/i.test(p))) {
  const rel = relative(RAW, file);
  const group = rel.split(sep)[0];
  const name = basename(file, extname(file));
  const meta = await sharp(file).metadata();
  mkdirSync(join(OUT, group), { recursive: true });
  for (const w of WIDTHS) {
    await sharp(file).resize({ width: w, withoutEnlargement: true }).webp({ quality: 78 }).toFile(join(OUT, group, name + '-' + w + '.webp'));
  }
  if (group === 'gallery') gallery.push({ name, alt: ALTS[name] || 'Trabajo de Tótem Barber Studio', w: meta.width, h: meta.height });
}
const gPath = join(root, 'src', 'data', 'gallery.json');
mkdirSync(dirname(gPath), { recursive: true });
const prev = existsSync(gPath) ? JSON.parse(readFileSync(gPath, 'utf8')) : [];
const order = prev.map((g) => g.name);
const rank = (n) => (order.includes(n) ? order.indexOf(n) : 99);
gallery.sort((a, b) => rank(a.name) - rank(b.name));
writeFileSync(gPath, JSON.stringify(gallery, null, 2) + '\n');
console.log('Listo: ' + gallery.length + ' fotos de galería -> ' + relative(root, OUT));
