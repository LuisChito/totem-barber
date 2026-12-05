import { describe, it, expect } from 'vitest';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import sharp from 'sharp';

const script = resolve('scripts/images.mjs');

async function fixture() {
  const root = mkdtempSync(join(tmpdir(), 'img-'));
  mkdirSync(join(root, 'src/assets/raw/gallery'), { recursive: true });
  mkdirSync(join(root, 'src/data'), { recursive: true });
  await sharp({ create: { width: 1300, height: 900, channels: 3, background: '#c9a227' } }).png().toFile(join(root, 'src/assets/raw/gallery/foto-uno.png'));
  return root;
}

describe('images.mjs', () => {
  it('genera webp en 3 anchos y gallery.json', async () => {
    const root = await fixture();
    execFileSync('node', [script, '--root', root]);
    for (const w of [400, 800, 1200]) {
      expect(existsSync(join(root, `src/assets/img/gallery/foto-uno-${w}.webp`))).toBe(true);
    }
    const g = JSON.parse(readFileSync(join(root, 'src/data/gallery.json'), 'utf8'));
    expect(g[0]).toMatchObject({ name: 'foto-uno', w: 1300, h: 900 });
    expect(g[0].alt).toBeTruthy();
  });

  it('--check falla si hay png/jpg fuera de raw', async () => {
    const root = await fixture();
    mkdirSync(join(root, 'public'), { recursive: true });
    writeFileSync(join(root, 'public/suelta.png'), 'x');
    const r = spawnSync('node', [script, '--check', '--root', root]);
    expect(r.status).toBe(1);
  });
});
