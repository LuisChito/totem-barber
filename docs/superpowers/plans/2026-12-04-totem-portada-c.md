# Tótem — Portada "Tótem de fotos" Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the crossfade hero with the approved "Tótem de fotos" hero (name + three moving photo columns), drop the "18 reseñas" text, and stop the footer "TÓTEM" from overlapping the columns above it.

**Architecture:** `Hero.astro` renders the text block and three columns of Instagram photos (each column's list rendered twice for a seamless loop). A new client module `src/scripts/hero-columns.ts` moves each column with GSAP; it is a no-op under reduced motion. `hero-slideshow.ts` is deleted.

**Tech Stack:** Astro 7, plain CSS, GSAP, vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-04-totem-portada-c-design.md` (mockup: `.superpowers/brainstorm/1261-1796406918/content/portada-c.html`, option C)

## Global Constraints

- Tokens, fonts and banned devices from the rework stay (design guard covers all of `src/`).
- h1 text: `Tótem` / `Barber Studio` (two spans, ≤ 2 lines at every width). Supporting sentence (exact): `Barbería en Francisco de Montejo, Mérida. Fade, barba a navaja, toalla caliente y una bebida mientras esperas.` Buttons: `Agenda tu corte` → `/agendar`, `WhatsApp` → `waLink(phone, 'Hola Tótem, quiero agendar una cita')`.
- Rating: five stars only, sr text `Calificación 5 de 5`. The string `18 reseñas` must not appear on any page (JSON-LD `reviewCount` stays).
- Columns: up / down / up, 40–52 s per loop, pause on `document.hidden`, static under `prefers-reduced-motion: reduce` and without JS. Loop duplicates are `aria-hidden="true"` and `alt=""`.
- First visible photo of each column: no `loading="lazy"`; the very first gets `fetchpriority="high"`. Others lazy.
- Phone (< 900px): columns sit behind the text, darkened; text stays ≥ 4.5:1.

## Review Focus

1. Reduced motion / no JS → columns visible and still, text readable. (Task 1 e2e)
2. Phone 390px → no horizontal scroll, h1 two lines max, text readable over columns. (existing visual.spec + Task 1)
3. Footer "TÓTEM" never overlaps the footer columns nor leaves the viewport at 360–1920px. (Task 2 e2e)
4. Loop seam: no visible jump when a column wraps (track holds the list twice; tween moves exactly 50%). (Task 1 review)

---

### Task 1: Hero "Tótem de fotos" and no review count

**Files:**
- Modify: `src/components/Hero.astro`, `src/components/Reviews.astro`, `test/dist.test.ts`, `e2e/hero.spec.ts`, `e2e/review-fixes.spec.ts` (remove the slide zoom test)
- Create: `src/scripts/hero-columns.ts`
- Delete: `src/scripts/hero-slideshow.ts`

**Interfaces:**
- Produces: `startColumns(root: HTMLElement): () => void` — animates every `[data-hero-track]` inside `root` (`data-dir="up"|"down"`, `data-speed` seconds). Markup contract: `section[data-hero] .hero-col > [data-hero-track] > img`.

- [ ] **Step 1: Update tests (RED).**
  `test/dist.test.ts` portada block: exactly 3 `.hero-col`; h1 text contains `Tótem` and `Barber Studio`; page text contains `Barbería en Francisco de Montejo`; first hero `img` has `fetchpriority="high"`; no `hero-slide`; whole page text has no `18 reseñas`; reviews section still contains `5.0` and `Resumen de la reseña de` (replace the old "18 reseñas de clientes…" assertion).
  `e2e/hero.spec.ts`: (a) default: a track's `transform` changes within 2 s; (b) reduced motion: transform unchanged after 2 s; (c) JS off: first hero image visible and h1 visible.
- [ ] **Step 2: Run** `npm run build && npx vitest run test/dist.test.ts` → FAIL.
- [ ] **Step 3: Implement** Hero.astro (layout per spec; columns from `PHOTOS`, ~5 photos each, no neighbour repeats), `startColumns` (GSAP `fromTo yPercent 0 → -50` / `-50 → 0`, `repeat:-1`, `ease:'none'`, `gsap.matchMedia` reduced-motion guard, visibility pause), Reviews.astro (drop the count sentence). Delete `hero-slideshow.ts`.
- [ ] **Step 4: Run** `npm run build && npx vitest run` → PASS; `npx playwright test e2e/hero.spec.ts e2e/visual.spec.ts e2e/review-fixes.spec.ts` → PASS.
- [ ] **Step 5: Commit** `feat(home): photo-column hero with brand name`

### Task 2: Footer "TÓTEM" fits its box

**Files:** Modify `src/components/Footer.astro`; Create test in `e2e/visual.spec.ts`.

- [ ] **Step 1: Add e2e (RED)** for 360, 768, 1440, 1920 widths: the text rect of `.giant` (via `Range`) has `top ≥` the bottom of the footer grid and `left ≥ 0`, `right ≤ innerWidth`.
- [ ] **Step 2: Run** `npx playwright test e2e/visual.spec.ts` → FAIL (text top above box by ~157px at 1440).
- [ ] **Step 3: Fix** `.giant` line-height (≈ 1) and spacing so glyphs stay inside; keep it full-width and decorative.
- [ ] **Step 4: Run** `npm run build && npx vitest run && npx playwright test e2e/visual.spec.ts e2e/hero.spec.ts` → PASS.
- [ ] **Step 5: Commit** `fix(footer): giant name no longer overlaps`
