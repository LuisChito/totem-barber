// Isla de /cita: consulta el estado por código y permite cancelar con los últimos 4 dígitos.
import { longDate, hm, price, waLink, normalizeCode } from '../lib/format';
import type { AppointmentInfo } from '../lib/types';

interface Config { api: string; phone: string }

const LABELS: Record<string, string> = { confirmada: 'Confirmada', en_curso: 'En curso', completada: 'Completada', no_asistio: 'No asistió', cancelada: 'Cancelada' };
const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

export function mountCita(root: HTMLElement, cfg: Config) {
  const code = normalizeCode(new URLSearchParams(location.search).get('codigo') || location.pathname.split('/cita/')[1] || '');
  let appt: AppointmentInfo | null = null;
  let cancelOpen = false;
  let error = '';

  const wa = (text: string) => waLink(cfg.phone, text);

  function askCode(msg = '') {
    root.innerHTML = `${msg ? `<p class="cita-err">${esc(msg)}</p>` : ''}
      <form class="cita-form cita-card" data-lookup>
        <label for="c-code">Código de tu cita</label>
        <input id="c-code" name="code" placeholder="TB-XXXX" autocapitalize="characters" autocomplete="off" required>
        <p class="muted">Lo recibiste al agendar y en tu mensaje de WhatsApp.</p>
        <button class="btn btn-oro" type="submit">Buscar</button>
      </form>`;
  }

  function notFound() {
    root.innerHTML = `<div class="cita-card"><h2>No encontramos esa cita</h2>
      <p class="muted">Revisa el código (${esc(code)}). Si agendaste por WhatsApp, pregúntanos por ahí.</p>
      <div class="cita-actions"><a class="btn btn-oro" href="/agendar">Agendar una cita</a><a class="btn" href="/cita/">Buscar otro código</a></div></div>`;
  }

  function render() {
    const a = appt!;
    const cancel = a.can_cancel
      ? cancelOpen
        ? `<form class="cita-form" data-cancel>
             <label for="c-last4">Últimos 4 dígitos de tu WhatsApp</label>
             <input id="c-last4" name="last4" inputmode="numeric" maxlength="4" pattern="\\d{4}" required autocomplete="off">
             ${error ? `<p class="cita-err" role="alert">${esc(error)}</p>` : ''}
             <div class="cita-actions"><button class="btn btn-oro" type="submit">Sí, cancelar</button><button class="btn" type="button" data-close>No, conservar</button></div>
           </form>`
        : `<div class="cita-actions"><button class="btn" type="button" data-open>Cancelar cita</button>
             <a class="btn" href="${wa(`Hola Tótem, quiero cambiar mi cita ${a.code}`)}" target="_blank" rel="noopener">Cambiar por WhatsApp</a></div>`
      : a.status === 'confirmada'
        ? `<p class="muted">Ya no es posible cancelar en línea. <a href="${wa(`Hola Tótem, sobre mi cita ${a.code}`)}" target="_blank" rel="noopener">Escríbenos por WhatsApp</a>.</p>`
        : '';
    root.innerHTML = `<div class="cita-card">
        <p class="cita-code">${esc(a.code)}</p>
        <span class="status status-${esc(a.status)}">${esc(LABELS[a.status] || a.status)}</span>
        ${a.customer_first_name ? `<p>Hola, ${esc(a.customer_first_name)}.</p>` : ''}
        <div class="cita-row"><span>Servicio</span><span>${esc(a.service)}</span></div>
        <div class="cita-row"><span>Barbero</span><span>${esc(a.barber)}</span></div>
        <div class="cita-row"><span>Fecha</span><span>${esc(longDate(a.starts_at))}</span></div>
        <div class="cita-row"><span>Hora</span><span>${hm(a.starts_at)} h</span></div>
        ${a.price_cents ? `<div class="cita-row"><span>Total</span><span>${price(a.price_cents)}</span></div>` : ''}
      </div>${cancel}
      ${a.status === 'cancelada' ? '<a class="btn btn-oro" href="/agendar">Agendar otra cita</a>' : ''}`;
    root.querySelector<HTMLInputElement>('#c-last4')?.focus();
  }

  async function load() {
    try {
      const res = await fetch(`${cfg.api}/api/public/appointments/${encodeURIComponent(code)}`);
      if (res.status === 404) return notFound();
      if (!res.ok) throw new Error();
      appt = await res.json();
      render();
    } catch {
      root.innerHTML = `<div class="cita-card"><h2>No pudimos consultar tu cita</h2><p class="muted">Intenta de nuevo en un momento o escríbenos.</p>
        <div class="cita-actions"><a class="btn btn-oro" href="${wa(`Hola Tótem, quiero consultar mi cita ${code}`)}" target="_blank" rel="noopener">WhatsApp</a></div></div>`;
    }
  }

  async function doCancel(last4: string) {
    try {
      const res = await fetch(`${cfg.api}/api/public/appointments/${encodeURIComponent(code)}/cancel`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ last4 }),
      });
      if (res.status === 403) error = 'Esos dígitos no coinciden con el WhatsApp de la cita.';
      else if (res.status === 409) error = 'Ya no es posible cancelar en línea. Escríbenos por WhatsApp.';
      else if (res.status === 429) error = 'Demasiados intentos. Espera unos minutos.';
      else if (res.ok) {
        cancelOpen = false;
        error = '';
        return load();
      } else error = 'No se pudo cancelar. Intenta de nuevo.';
    } catch {
      error = 'Sin conexión. Intenta de nuevo.';
    }
    render();
  }

  root.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    if (t.closest('[data-open]')) { cancelOpen = true; error = ''; render(); }
    if (t.closest('[data-close]')) { cancelOpen = false; render(); }
  });
  root.addEventListener('submit', (e) => {
    e.preventDefault();
    const f = e.target as HTMLFormElement;
    if (f.matches('[data-lookup]')) {
      const v = normalizeCode(String(new FormData(f).get('code') || ''));
      if (v) location.search = '?codigo=' + encodeURIComponent(v);
    } else if (f.matches('[data-cancel]')) {
      doCancel(String(new FormData(f).get('last4') || '').trim());
    }
  });

  if (!code) askCode();
  else if (!/^TB-[A-Z0-9]{4}$/.test(code)) notFound();
  else load();
}
