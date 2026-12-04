// Columnas de la portada: cada [data-hero-track] repite su lista `data-copies` veces; moverlo exactamente una copia
// y repetir da un bucle sin salto. Con "reducir movimiento" o sin JS se quedan quietas.
import { gsap } from 'gsap';

export function startColumns(root: HTMLElement): () => void {
  const tracks = Array.from(root.querySelectorAll<HTMLElement>('[data-hero-track]'));
  let tweens: gsap.core.Tween[] = [];
  const mm = gsap.matchMedia();
  mm.add('(prefers-reduced-motion: no-preference)', () => {
    tweens = tracks.map((t) => {
      const up = t.dataset.dir !== 'down';
      const duration = Number(t.dataset.speed) || 44;
      const step = -100 / (Number(t.dataset.copies) || 2);
      return gsap.fromTo(t, { yPercent: up ? 0 : step }, { yPercent: up ? step : 0, duration, ease: 'none', repeat: -1 });
    });
    return () => { tweens = []; };
  });
  const onVis = () => tweens.forEach((tw) => (document.hidden ? tw.pause() : tw.resume()));
  document.addEventListener('visibilitychange', onVis);
  return () => { mm.revert(); document.removeEventListener('visibilitychange', onVis); };
}
