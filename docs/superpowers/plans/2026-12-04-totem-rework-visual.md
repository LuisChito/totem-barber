# Tótem — Rework visual: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the "AI-looking" dark-gold/Cormorant look of the Tótem site with the approved street-dark system (Anton + Inter Tight, gold/carbón/tinto colour blocks, real Instagram photos, GSAP motion) on every page, without touching booking logic.

**Architecture:** Tokens live in `src/styles/global.css`; components keep their names and props but are restyled. Photos from `src/assets/raw/instagram/` go through the existing `scripts/images.mjs` pipeline and are described in a new `src/data/photos.ts`. Motion is one client module (`src/scripts/motion.ts`) plus the hero slideshow (`src/scripts/hero-slideshow.ts`), both loaded only in the browser and both no-ops under reduced motion. A vitest "design guard" scans source for the banned devices.

**Tech Stack:** Astro 7, plain CSS, `@fontsource/anton`, `@fontsource-variable/inter-tight`, `gsap` (+ ScrollTrigger), vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-04-totem-rework-visual-design.md` (visual references: `.superpowers/brainstorm/1261-1796406918/content/portada-final.html` and `pagina-v3.html`)

## Global Constraints

- Dark theme everywhere. Tokens (exact): `--carbon:#0d0c0b` `--carbon-2:#171513` `--oro:#d4a72c` `--oro-claro:#f0c64a` `--tinto:#5a1a14` `--hueso:#f1ebdf`. Remove `--concreto*`, `--linea`, `--piedra`, `--f-display` serif.
- Fonts: headings **Anton** (uppercase, line-height 0.85–0.95, letter-spacing ≈ -0.01em), text **Inter Tight** 16–18px / 1.5. Cormorant Garamond and Montserrat are uninstalled.
- Banned anywhere in `src/`: marquee/running ribbons, numbered sections (01/02…), small uppercase tracked labels above headings, icon-topped card rows, `linear-gradient`/`radial-gradient` (a flat `rgba` scrim is allowed), `backdrop-filter`, resting shadows/glows, soft radii (only `0`, `50%`, `999px`). Form inputs may keep a 1–2px border.
- Buttons: flat, square corners. Primary `--oro` bg + `--carbon` text; secondary transparent + 2px `--hueso` inset border.
- **Reviews:** 5.0 / 18 comes from clients who booked online; `reviews.json` items are summaries. Never write "Google" next to the rating or reviews; never present them as verbatim quotes.
- Booking/cita logic, `id`/`name`/`data-*` attributes, ARIA labels, button/heading texts used by `e2e/*.spec.ts` and `src/scripts/{agendar,cita}.ts`, SEO/JSON-LD, sitemap and redirects stay unchanged.
- Contrast ≥ 4.5:1, visible focus, touch targets ≥ 44px, `prefers-reduced-motion` respected, all content visible without JavaScript.
- Images: WebP only outside `src/assets/raw/` (`npm run build` runs `images.mjs --check`).
- Hero copy (exact): rating line `5.0 ★★★★★ · 18 reseñas`, h1 `Fade y navaja` / `en Montejo` (second line `--oro-claro`, rendered uppercase), buttons `Agenda tu corte` → `/agendar`, `WhatsApp` → `waLink(phone, 'Hola Tótem, quiero agendar una cita')`.

## Review Focus

1. JavaScript disabled or GSAP fails to load → page fully readable, hero shows its first photo, no element stuck at opacity 0. (Task 1 guard + Task 4 dist test)
2. `prefers-reduced-motion: reduce` → slideshow stays on photo 1, no section travel. (Task 4 e2e)
3. Phone at 390px → no horizontal scroll on any page; hero h1 fits in two lines. (Task 8 e2e)
4. Keyboard user tabbing over the hero photo → focus ring clearly visible on gold and on photo. (Task 1 CSS + Task 8 e2e focus check)
5. Booking pages restyled but still drivable by the existing selectors. (Task 7 runs `e2e/booking.spec.ts`, `e2e/cita.spec.ts`)

---

### Task 1: Foundation — tokens, fonts, GSAP, design guard

**Files:**
- Modify: `package.json` (deps), `src/styles/global.css`, `src/layouts/Base.astro`, `.gitignore`
- Create: `test/design-guard.test.ts`, `src/scripts/motion.ts`

**Interfaces:**
- Produces: CSS tokens above; utility classes `.wrap`, `.section`, `.btn`, `.btn-oro`, `.btn-ghost`, `.display` (Anton uppercase), `.sr-only`, `.skip`; attribute `data-reveal` (elements animate in on scroll, staggered by `data-reveal-delay` order inside a `[data-reveal-group]`); `initMotion(): void` exported from `src/scripts/motion.ts`.
- Produces: `MIGRATED` array in `test/design-guard.test.ts` that later tasks extend with their files.

- [ ] **Step 1: Install deps** — `npm i @fontsource/anton @fontsource-variable/inter-tight gsap && npm rm @fontsource-variable/cormorant-garamond @fontsource-variable/montserrat`. Add `.taste-skill/` to `.gitignore`.

- [ ] **Step 2: Write the failing guard test** `test/design-guard.test.ts`:

```ts
const MIGRATED = ['src/styles/global.css', 'src/layouts/Base.astro', 'src/scripts/motion.ts'];
const BANNED: [RegExp, string][] = [
  [/Cormorant|Montserrat/, 'old fonts'],
  [/(linear|radial)-gradient/, 'gradient'],
  [/backdrop-filter/, 'glass'],
  [/marquee/i, 'marquee'],
  [/border-radius:\s*(?!0[;\s}]|50%|999px)[^;]+/, 'soft radius'],
  [/box-shadow:(?![^;]*inset)(?![^;]*var\(--focus\))[^;]+/, 'resting shadow'],
  [/var\(--(concreto|linea|piedra)/, 'old token'],
  [/Google(?!\s*Maps)/, 'review source claim'], // "Abrir en Google Maps" is legit
  [/\[data-reveal\][^{]*\{[^}]*opacity:\s*0/, 'content hidden without JS'],
];
// it.each(MIGRATED): read file, expect no BANNED match (report label + line)
// it('global.css defines the six tokens with exact values')
```

- [ ] **Step 3: Run** `npx vitest run test/design-guard.test.ts` → FAIL (old fonts, `--linea`, radius in global.css).

- [ ] **Step 4: Rewrite `src/styles/global.css`** — import `@fontsource/anton` and `@fontsource-variable/inter-tight`; tokens; `--focus: 0 0 0 3px var(--carbon), 0 0 0 5px var(--oro-claro)` used as `:focus-visible { outline: none; box-shadow: var(--focus); }` (double ring reads on gold and on photos); type scale with `clamp()` (display ≈ `clamp(3rem, 9vw, 9rem)`, h2 ≈ `clamp(2.4rem, 6vw, 6rem)`, body 1.0625rem); `.section` vertical padding `clamp(80px, 12vw, 200px)`; keep reduced-motion block.

- [ ] **Step 5: Implement `initMotion()`** in `src/scripts/motion.ts` — `gsap.matchMedia()`; under `(prefers-reduced-motion: no-preference)` register ScrollTrigger and `gsap.from` each `[data-reveal-group]`'s `[data-reveal]` children: `y: 24, opacity: 0, duration: .8, ease: 'power3.out', stagger: .075`, `scrollTrigger: { start: 'top 85%', once: true }`. Import it in `Base.astro` via `<script>import { initMotion } from '../scripts/motion'; initMotion();</script>`.

- [ ] **Step 6: Run** `npx vitest run` → all PASS (existing tests included). `npm run build` → succeeds (pages will look half-migrated; fine).

- [ ] **Step 7: Commit** `feat(ui): new tokens, fonts, motion base and design guard`

---

### Task 2: Instagram photos in the pipeline

**Files:**
- Rename (local, raw is gitignored): `src/assets/raw/instagram/totem-ig-NN.jpg` → names below
- Modify: `scripts/images.mjs` (`ALTS`)
- Create: `src/data/photos.ts`, `test/photos.test.ts`
- Generated (commit): `src/assets/img/instagram/*.webp`

**Interfaces:**
- Produces: `export interface Photo { name: string; alt: string; caption: string }`, `export const PHOTOS: Record<PhotoName, Photo>`, `export const HERO_SLIDES: PhotoName[]` in `src/data/photos.ts`; consumed with `responsive('instagram', name)`.

Rename map (NN → name · caption): 43 `maquina-fade` · Fade a máquina · 33 `low-fade-humo` · Low fade y textura · 29 `toalla-vapor` · Toalla caliente y vapor · 44 `barbero-en-silla` · En la silla · 27 `textura-fade` · Textura con fade · 05 `fade-rizos` · Fade con rizos · 16 `rizos-fade-bajo` · Rizos con fade bajo · 20 `fade-barba` · Fade y barba perfilada · 30 `fade-alto-barba` · Fade alto con barba · 39 `rizos-naturales` · Rizos naturales · 46 `mascarilla-negra` · Mascarilla negra · 42 `espejo-corte` · Revisión en el espejo · 41 `cliente-canas` · Corte clásico · 49 `silla-local` · El local · 45 `poste-barberia` · El poste · 48 `cliente-sillon` · Espera con bebida · 25 `equipo-fachada` · El equipo en la fachada · 17 `fachada-totem` · La fachada. `HERO_SLIDES = ['maquina-fade','low-fade-humo','toalla-vapor','barbero-en-silla','textura-fade']`. Alt texts: one Spanish sentence each describing the photo + "en Tótem Barber Studio, Mérida".

- [ ] **Step 1: Write failing test** `test/photos.test.ts`: every key of `PHOTOS` resolves with `responsive('instagram', key)` (no throw, `srcset` has ≥ 2 widths); `HERO_SLIDES.length === 5` and all are keys of `PHOTOS`; every `alt` length ≥ 20 and contains no "Google".
- [ ] **Step 2: Run** `npx vitest run test/photos.test.ts` → FAIL (module missing).
- [ ] **Step 3: Rename the raw files, add ALTS entries, write `src/data/photos.ts`, run `npm run images`.**
- [ ] **Step 4: Run** `npx vitest run` → PASS; `node scripts/images.mjs --check` → "OK".
- [ ] **Step 5: Commit** `feat(img): instagram photo set`

---

### Task 3: Shell — Header, Footer, CtaBar

**Files:** Modify `src/components/Header.astro`, `Footer.astro`, `CtaBar.astro`; add them to `MIGRATED`.

**Interfaces:** Consumes tokens/classes from Task 1. Header links become `Servicios`, `Equipo`, `Trabajos` (`/#galeria`), `Dónde estamos` (`/#ubicacion`); brand = logo 32px round + "TÓTEM" in Anton; button `Agendar` (`.btn-oro`).

- [ ] **Step 1: Add the three files to `MIGRATED`; run guard** → FAIL (backdrop-filter, `--linea`, radius).
- [ ] **Step 2: Header** — solid `--carbon` bar (no blur, no border), sticky; on `/` the header is `position: absolute` over the hero with transparent background (pass `path` already available). Mobile: brand + `Agendar` only (CtaBar covers WhatsApp).
- [ ] **Step 3: Footer** — three columns (Dónde · Horario · Contacto) on `--carbon-2`, then `TÓTEM` in Anton at full width (`font-size: 31vw`, `line-height:.78`, colour `--carbon-2` on `--carbon` or `--oro` on `--carbon` — pick the one ≥ 3:1 since it is decorative and `aria-hidden`), then legal row. Keep all existing links and hours logic.
- [ ] **Step 4: CtaBar** — solid `--carbon` bar, `Agendar cita` `.btn-oro` + square WhatsApp button 48px; keep `aria-label`s.
- [ ] **Step 5: Run** `npx vitest run` → PASS; `npm run build` → OK.
- [ ] **Step 6: Commit** `feat(ui): header, footer and mobile bar`

---

### Task 4: Hero — dark gallery + headline (V2-B)

**Files:** Modify `src/components/Hero.astro`; Create `src/scripts/hero-slideshow.ts`, `test/dist.test.ts`, `e2e/hero.spec.ts`; add files to `MIGRATED`.

**Interfaces:**
- Consumes: `PHOTOS`, `HERO_SLIDES` (Task 2), `responsive`, `waLink`.
- Produces: `startSlideshow(root: HTMLElement, opts?: { hold?: number; fade?: number }): () => void` (defaults `hold: 5`, `fade: 1.2` seconds; returns a stop function; does nothing and returns a no-op under reduced motion). Markup contract: `root` = `[data-hero]`; slides `img.hero-slide` (first has class `is-on`); progress `[data-hero-bars] > i`; caption `[data-hero-cap]`.

- [ ] **Step 1: Write failing tests.**
  `test/dist.test.ts` (reads `dist/index.html`; throws "run npm run build first" if missing): 5 `img.hero-slide`; first has `fetchpriority="high"` and no `loading="lazy"`; the other 4 have `loading="lazy"`; `<h1` text normalised contains `Fade y navaja` and `en Montejo`; page contains `18 reseñas` and no `Google` outside `Google Maps`; `a[href="/agendar"]` with text `Agenda tu corte`.
  `e2e/hero.spec.ts`: (a) default motion: index of `.hero-slide.is-on` changes within 8 s; (b) `test.use({ reducedMotion: 'reduce' })`: after 8 s first slide still `is-on`; (c) `javaScriptEnabled: false`: first slide visible (`opacity` 1) and h1 visible.
- [ ] **Step 2: Run** `npm run build && npx vitest run test/dist.test.ts` → FAIL.
- [ ] **Step 3: Implement Hero.astro** — full-viewport section (`min-height: 100svh`), slides absolutely stacked, CSS: `.hero-slide { opacity:0 } .hero-slide.is-on { opacity:1 }`, filter `brightness(.62) contrast(1.15) saturate(.9) sepia(.12)`, flat scrim `rgba(13,12,11,.25)`; bottom-left block: rating line, h1 (`.display`, 2 lines, second line in `--oro-claro`), buttons. Bottom-right: caption + 5 bars (`aria-hidden`). `sizes="100vw"`; on phones `object-position` per slide keeps the face in frame.
- [ ] **Step 4: Implement `startSlideshow`** — GSAP timeline `repeat:-1`: per slide scale `1.02→1.1` over `hold+fade`, bar `scaleX 0→1` over `hold`, crossfade `fade`, toggle `is-on` and caption text; pause when `document.hidden`. Call it from Hero's `<script>`.
- [ ] **Step 5: Run** `npm run build && npx vitest run` → PASS; `npx playwright test e2e/hero.spec.ts` → PASS.
- [ ] **Step 6: Commit** `feat(home): dark photo gallery hero`

---

### Task 5: Home — Precios, En cada visita, Trabajos

**Files:** Modify `src/pages/index.astro`, `src/components/ServiceTotem.astro`, `src/components/Gallery.astro`; add to `MIGRATED`.

**Interfaces:** Consumes `PHOTOS`, `responsive`, `price`, `duration`, `data-reveal`. `ServiceTotem` keeps props `{ services, detailed?, headingLevel? }` and keeps one `/agendar?servicio=<slug>` link per service (used by `/servicios` too).

- [ ] **Step 1: Add files to `MIGRATED`; extend `test/dist.test.ts`**: section with `id="servicios"` has class `on-oro`; contains the five prices `$270 $200 $390 $100 $580`; `#galeria` contains ≥ 3 `img` from `/instagram/`; no `<ol class="totem"` remains → run → FAIL.
- [ ] **Step 2: Precios** — full-width `--oro` section, `--carbon` text: heading `Precios fijos, sin sorpresas` (Anton, huge), two-column list (name + price on one row in Anton, description + duration below, "Agendar" link); `Tótem Plus` as full-width `--carbon` block with price in `--oro-claro`. Not an `<ol>` (no numbering): `<ul>`.
- [ ] **Step 3: En cada visita** — inside the same gold section under the list: one sentence listing toalla caliente, vapor de ozono, mascarilla negra y bebida, beside the `toalla-vapor` or `mascarilla-negra` photo. No icon cards.
- [ ] **Step 4: Trabajos (`Gallery.astro`, keep `id="galeria"`)** — heading `Salido de la silla` + "Ver más en Instagram" link; asymmetric 3-column grid (tall left, middle framed in an `--oro` 1.6% padding block, right), mobile: 2 columns. Photos: `textura-fade`, `fade-barba`, `low-fade-humo` (+ `fade-rizos`, `rizos-naturales` on desktop). Same grade filter as Global (`contrast(1.1) saturate(1.1) sepia(.1)`).
- [ ] **Step 5: Run** `npm run build && npx vitest run` → PASS.
- [ ] **Step 6: Commit** `feat(home): prices, visit ritual and work gallery`

---

### Task 6: Home — Equipo, Reseñas, Ubicación, FAQ, Cierre

**Files:** Modify `src/pages/index.astro`, `BarberCard.astro`, `Reviews.astro`, `Location.astro`, `Faq.astro`; add to `MIGRATED`.

**Interfaces:** `BarberCard` keeps props `{ barber, headingLevel? }` and link `/agendar?barbero=<slug>`. `Location` keeps `id="ubicacion"`, `tr[data-wd]`, `#hoy` and its inline script.

- [ ] **Step 1: Add to `MIGRATED`; extend `test/dist.test.ts`**: section `#equipo` has class `on-tinto` and 3 links `/agendar?barbero=`; reviews block shows `5.0` and `18 reseñas`, each review rendered with "Resumen" wording (as today); final CTA section has class `on-oro` and `a[href="/agendar"]`; no `Google` outside `Google Maps` → FAIL.
- [ ] **Step 2: Equipo** — `--tinto` section, heading `Elige a tu barbero` in `--oro-claro`; cards without border/radius: photo if `photo_url`, else a solid `#3b1410` 4:5 block with the barber's name in Anton (no gradient, no initial letter); name, title, bio, `Agendar con {name}`.
- [ ] **Step 3: Reseñas** — `5.0` giant in `--oro` (`aria-label` kept), `18 reseñas de clientes que agendaron en línea`, 2–3 summaries in Anton uppercase at statement size with "Resumen de la reseña de {name}".
- [ ] **Step 4: Ubicación + FAQ** — keep data; hours table may keep row lines (real table); FAQ questions large in Anton, answers in body text; `+` marker in `--oro`.
- [ ] **Step 5: Cierre** — `--oro` section: `Tu silla te espera en Montejo` + `Agenda tu corte` (`.btn` carbon on gold).
- [ ] **Step 6: Run** `npm run build && npx vitest run` → PASS.
- [ ] **Step 7: Commit** `feat(home): team, reviews, location, faq and closing`

---

### Task 7: Inner pages and booking skin

**Files:** Modify `src/pages/servicios.astro`, `equipo.astro`, `404.astro`, `aviso-de-privacidad.astro`, `agendar.astro`, `cita.astro`; add to `MIGRATED`.

**Interfaces:** Keep every class consumed by `src/scripts/agendar.ts` / `cita.ts` (`.bk-*`, `.sum-*`, `.cita-*`, `.status*`, `#booking`, `#panel`, `#summary`, `#steps li[data-s]`, `#bk-status`, `#cita`) and every visible text the e2e specs query.

- [ ] **Step 1: Add files to `MIGRATED`; run guard** → FAIL (radii, `--linea`, `--f-display`).
- [ ] **Step 2: Servicios / Equipo / 404 / Aviso** — page title in `.display`; servicios reuses the Task 5 price list (full gold section); equipo reuses the tinto cards; 404 uses one Instagram photo darkened behind the message; aviso: readable prose column, Anton headings.
- [ ] **Step 3: Agendar + Cita** — panels on `--carbon-2` (no borders/radius); options and days as flat blocks, selected = `--oro` 2px inset border + `--oro-claro` text; steps bar keeps the 4 real steps (a real ordered list is allowed) with `--oro` current marker; inputs `--carbon` bg with 2px border, focus = `var(--focus)`; code and prices in Anton `--oro-claro`; status pills square.
- [ ] **Step 4: Run** `npx vitest run` → PASS; `npm run build` → OK; with Barberout up: `npx playwright test e2e/booking.spec.ts e2e/cita.spec.ts` → PASS (if Barberout is not available, record that these were not run).
- [ ] **Step 5: Commit** `feat(ui): inner pages and booking skin`

---

### Task 8: Whole-site gate and visual QA

**Files:** Modify `test/design-guard.test.ts`; Create `e2e/visual.spec.ts`.

- [ ] **Step 1: Replace `MIGRATED` with a glob of all `src/**/*.{astro,css,ts}`** → run guard → fix any leftover until PASS.
- [ ] **Step 2: Write `e2e/visual.spec.ts`** (mobile project already = Pixel 7; add a 390×844 and a 1440×900 run): for `/`, `/servicios/`, `/equipo/`, `/agendar/`, `/cita/`, `/aviso-de-privacidad/`, `/404`: `document.documentElement.scrollWidth <= innerWidth`; hero h1 height ≤ 2 × computed line-height; Tab to `Agenda tu corte` → computed `box-shadow` of the focused element is not `none`.
- [ ] **Step 3: Run** `npm run build && npx playwright test e2e/visual.spec.ts e2e/hero.spec.ts` → PASS.
- [ ] **Step 4: taste-skill gate** — `node ~/.claude/skills/taste-skill/scripts/lint.mjs src` and `node ~/.claude/skills/taste-skill/scripts/inspect.mjs http://localhost:4321/` (preview running); fix every FAIL; open the screenshots in `.taste-skill/inspect/` at 1440/768/390 and compare against `portada-final.html` / `pagina-v3.html`; fix the top three visible problems, re-run once.
- [ ] **Step 5: Commit** `test: whole-site design guard and visual checks`
