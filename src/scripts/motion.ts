// Entradas por sección: dentro de cada [data-reveal-group], los [data-reveal] suben y aparecen
// escalonados una sola vez. El contenido es visible sin JS; con "reducir movimiento" no se anima nada.
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

export function initMotion(): void {
  const mm = gsap.matchMedia();
  mm.add('(prefers-reduced-motion: no-preference)', () => {
    gsap.registerPlugin(ScrollTrigger);
    gsap.utils.toArray<HTMLElement>('[data-reveal-group]').forEach((group) => {
      const items = group.querySelectorAll<HTMLElement>('[data-reveal]');
      if (!items.length) return;
      gsap.from(items, {
        y: 24, opacity: 0, duration: 0.8, ease: 'power3.out', stagger: 0.075,
        scrollTrigger: { trigger: group, start: 'top 85%', once: true },
      });
    });
  });
}
