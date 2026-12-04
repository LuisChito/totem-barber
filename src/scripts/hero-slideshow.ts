// Galería de la portada: cada foto se queda `hold` segundos con un zoom lento y se funde en la siguiente.
// Sin JS o con "reducir movimiento" se queda la primera foto fija.
import { gsap } from 'gsap';

export function startSlideshow(root: HTMLElement, opts: { hold?: number; fade?: number } = {}): () => void {
  const { hold = 5, fade = 1.2 } = opts;
  const slides = Array.from(root.querySelectorAll<HTMLElement>('.hero-slide'));
  const bars = Array.from(root.querySelectorAll<HTMLElement>('[data-hero-bars] > i'));
  const cap = root.querySelector<HTMLElement>('[data-hero-cap]');
  if (slides.length < 2 || matchMedia('(prefers-reduced-motion: reduce)').matches) return () => {};

  const setBar = (i: number, p: number) => bars[i]?.style.setProperty('--p', String(p));
  const tl = gsap.timeline({ repeat: -1 });
  slides.forEach((slide, i) => {
    const next = slides[(i + 1) % slides.length];
    const bar = { p: 0 };
    tl.call(() => {
      slides.forEach((s) => s.classList.toggle('is-on', s === slide));
      if (cap) cap.textContent = slide.dataset.cap ?? '';
      bars.forEach((_, j) => setBar(j, j < i ? 1 : 0));
    });
    tl.fromTo(slide, { scale: 1.02 }, { scale: 1.1, duration: hold + fade, ease: 'none' }, '<');
    tl.to(bar, { p: 1, duration: hold, ease: 'none', onUpdate: () => setBar(i, bar.p) }, '<');
    tl.to(slide, { opacity: 0, duration: fade, ease: 'power2.inOut' }, '>');
    tl.set(next, { scale: 1.02 }, '<'); // la siguiente entra desde su zoom inicial (sin salto al repetir)
    tl.to(next, { opacity: 1, duration: fade, ease: 'power2.inOut' }, '<');
  });

  const onVis = () => (document.hidden ? tl.pause() : tl.resume());
  document.addEventListener('visibilitychange', onVis);
  return () => { tl.kill(); document.removeEventListener('visibilitychange', onVis); };
}
