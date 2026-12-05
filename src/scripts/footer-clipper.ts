// Pie: una máquina de cortar cruza el "TÓTEM" de izquierda a derecha y las letras aparecen detrás de ella.
// Sin JS o con "reducir movimiento" no corre: el nombre queda completo y la máquina oculta.
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

export function startClipper(stage: HTMLElement): () => void {
  const word = stage.querySelector<HTMLElement>('.giant');
  const clipper = stage.querySelector<HTMLElement>('.clipper');
  if (!word || !clipper) return () => {};
  const mm = gsap.matchMedia();
  mm.add('(prefers-reduced-motion: no-preference)', () => {
    // centrada en el alto de las letras
    const place = () => {
      const r = document.createRange();
      r.selectNodeContents(word);
      const t = r.getBoundingClientRect();
      const s = stage.getBoundingClientRect();
      const h = clipper.getBoundingClientRect().height;
      gsap.set(clipper, { top: t.top - s.top + t.height * 0.5 - h / 2 });
    };
    place();
    const state = { p: 0 };
    const render = () => {
      const w = stage.clientWidth;
      const cw = clipper.getBoundingClientRect().width;
      // el borde de corte va en la punta de los dientes (x=206 de 240 en el dibujo)
      const tip = cw * (206 / 240);
      const edge = state.p * (w + tip);
      gsap.set(clipper, { x: edge - tip });
      word.style.clipPath = `inset(0 ${Math.max(0, 100 - (edge / w) * 100)}% 0 0)`;
    };
    const buzz = gsap.to(clipper, { yPercent: 4, duration: 0.05, repeat: -1, yoyo: true, ease: 'none', paused: true });
    const tl = gsap.timeline({
      paused: true,
      onStart: () => { gsap.set(clipper, { visibility: 'visible' }); buzz.play(); },
      onComplete: () => { gsap.set(clipper, { visibility: 'hidden' }); buzz.pause(); word.style.clipPath = 'inset(0 0% 0 0)'; },
    }).fromTo(state, { p: 0 }, { p: 1, duration: 2.2, ease: 'power1.inOut', onUpdate: render, immediateRender: false });
    const hide = () => { state.p = 0; render(); gsap.set(clipper, { visibility: 'hidden' }); };
    hide();
    const st = ScrollTrigger.create({
      trigger: stage,
      start: 'top 80%',
      onEnter: () => { place(); tl.restart(); },
      onLeaveBack: () => { tl.pause(0); buzz.pause(); hide(); },
    });
    return () => { st.kill(); tl.kill(); buzz.kill(); word.style.clipPath = ''; gsap.set(clipper, { clearProps: 'all' }); };
  });
  return () => mm.revert();
}
