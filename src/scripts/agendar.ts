// Isla del flujo /agendar. Renderiza el estado de booking-state.ts y habla con la API pública de Barberout.
import { init, reduce, nextAvailableDate, type State, type Event } from '../lib/booking-state';
import { cleanPhone } from '../lib/phone';
import { price, duration, longDate, hm, todayISO, waLink, DAY_NAMES, icsEscape } from '../lib/format';
import type { Availability, Barber, Service, AppointmentInfo } from '../lib/types';

interface Config { api: string; phone: string; services: Service[]; barbers: Barber[]; closed: number[]; address: string }

const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

function addDays(iso: string, n: number): string {
  const d = new Date(iso + 'T12:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
const weekday = (iso: string) => new Date(iso + 'T12:00:00Z').getUTCDay();

export function mount(root: HTMLElement, cfg: Config) {
  const panel = root.querySelector<HTMLElement>('#panel')!;
  const summary = root.querySelector<HTMLElement>('#summary')!;
  const steps = root.querySelectorAll<HTMLElement>('#steps li');
  const q = new URLSearchParams(location.search);
  let state: State = init({ servicio: q.get('servicio'), barbero: q.get('barbero') }, cfg.services, cfg.barbers);
  let slots: Availability['slots'] | null = null;
  let loadingSlots = false;
  let website = ''; // honeypot
  let slotsSeq = 0; // descarta respuestas de días anteriores que llegan tarde
  let slotsError = '';
  const status = root.querySelector<HTMLElement>('#bk-status');
  let lastStep = state.step;

  const svc = () => cfg.services.find((s) => s.id === state.serviceId);
  const barberName = (id?: number | null) => (id == null ? 'El primero disponible' : cfg.barbers.find((b) => b.id === id)?.name ?? '');

  function send(e: Event) {
    state = reduce(state, e);
    render();
    if (e.type === 'PICK_DATE' || (e.type === 'ERROR' && e.code === 'slot_taken')) loadSlots();
    if (state.step === 'enviando') submit();
  }

  async function api<T>(path: string, init?: RequestInit): Promise<{ status: number; data: T }> {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 10000);
    try {
      const res = await fetch(cfg.api + path, { ...init, signal: ctrl.signal, headers: { 'Content-Type': 'application/json', ...(init?.headers || {}) } });
      const data = (await res.json().catch(() => ({}))) as T;
      if (res.status >= 500) throw new Error('server');
      return { status: res.status, data };
    } finally {
      clearTimeout(t);
    }
  }

  async function loadSlots() {
    if (!state.date || !state.serviceId) return;
    const seq = ++slotsSeq;
    const date = state.date;
    loadingSlots = true;
    slots = null;
    slotsError = '';
    render();
    const qs = new URLSearchParams({ service_id: String(state.serviceId), date });
    if (state.barberId != null) qs.set('barber_id', String(state.barberId));
    let res: { status: number; data: Availability };
    try {
      res = await api<Availability>('/api/public/availability?' + qs);
    } catch {
      if (seq === slotsSeq) send({ type: 'API_DOWN' });
      return;
    }
    if (seq !== slotsSeq || state.date !== date) return; // el usuario ya eligió otro día
    loadingSlots = false;
    if (res.status === 429) slotsError = 'Demasiados intentos desde tu conexión. Espera unos minutos o agenda por WhatsApp.';
    slots = res.status === 200 ? res.data.slots : [];
    render();
  }

  async function submit() {
    const body = {
      service_id: state.serviceId, barber_id: state.barberId ?? null, starts_at: state.slot?.time,
      name: state.name.trim(), phone: cleanPhone(state.phone), notes: state.notes || '', privacy_accepted: !!state.privacy, website,
    };
    try {
      const { status, data } = await api<AppointmentInfo & { error?: string }>('/api/public/appointments', { method: 'POST', body: JSON.stringify(body) });
      if (status === 201) send({ type: 'SUCCESS', result: data });
      else send({ type: 'ERROR', code: status === 429 ? 'rate_limited' : data.error || 'unknown' });
    } catch (e) {
      // si se agotó el tiempo la cita pudo crearse: no decir que la agenda no existe
      send((e as Error).name === 'AbortError' ? { type: 'ERROR', code: 'timeout' } : { type: 'API_DOWN' });
    }
  }

  // ---------- render ----------

  function renderSteps() {
    const order = ['servicio', 'barbero', 'hora', 'datos'];
    const cur = state.step === 'fecha' ? 'hora' : state.step;
    const idx = order.indexOf(cur);
    steps.forEach((li, i) => {
      li.classList.toggle('is-current', i === idx);
      li.classList.toggle('is-done', idx === -1 ? state.step === 'listo' : i < idx);
      if (i === idx) li.setAttribute('aria-current', 'step');
      else li.removeAttribute('aria-current');
    });
  }

  function renderSummary() {
    const s = svc();
    const rows: string[] = [];
    if (s) rows.push(`<div class="sum-row"><span>Servicio</span><b>${esc(s.name)}</b><small class="muted">${duration(s.duration_min)}</small></div>`);
    if (state.barberId !== undefined) rows.push(`<div class="sum-row"><span>Barbero</span><b>${esc(barberName(state.barberId))}</b></div>`);
    if (state.date) rows.push(`<div class="sum-row"><span>Día</span><b>${esc(longDate(state.date + 'T12:00:00-06:00'))}</b>${state.slot ? `<b>${hm(state.slot.time)} h</b>` : ''}</div>`);
    if (s) rows.push(`<div class="sum-row"><span>Total</span><b class="sum-price">${price(s.price_cents)}</b><small class="muted">Pagas en la barbería</small></div>`);
    summary.innerHTML = rows.length ? rows.join('') : '<p class="muted">Elige un servicio para empezar.</p>';
    summary.hidden = state.step === 'listo' || state.step === 'sin_api';
  }

  const back = () => `<div class="bk-nav"><button type="button" class="bk-back" data-back>Regresar</button></div>`;
  const notice = () => (state.notice ? `<p class="bk-notice" role="alert">${esc(state.notice)}</p>` : '');

  function viewServicio() {
    return `<h2 class="bk-title" tabindex="-1">¿Qué te vas a hacer?</h2>${notice()}<div class="bk-list">${cfg.services
      .map((s) => `<button type="button" class="bk-opt" data-svc="${s.id}" aria-pressed="${s.id === state.serviceId}">
        <strong>${esc(s.name)}</strong><span class="bk-price">${price(s.price_cents)}</span><small>${duration(s.duration_min)}</small></button>`)
      .join('')}</div>`;
  }

  function viewBarbero() {
    const ok = cfg.barbers.filter((b) => !state.serviceId || b.service_ids.includes(state.serviceId));
    return `<h2 class="bk-title" tabindex="-1">¿Con quién?</h2><div class="bk-list">
      <button type="button" class="bk-opt" data-bar="any" aria-pressed="${state.barberId === null}"><strong>El primero disponible</strong><small>Más horarios para elegir</small></button>
      ${ok.map((b) => `<button type="button" class="bk-opt" data-bar="${b.id}" aria-pressed="${b.id === state.barberId}"><strong>${esc(b.name)}</strong><small>${esc(b.title)}</small></button>`).join('')}
    </div>${back()}`;
  }

  function viewDias() {
    const start = todayISO();
    const days = Array.from({ length: 14 }, (_, i) => addDays(start, i));
    return `<div class="bk-days" role="group" aria-label="Elige el día">${days
      .map((d) => {
        const wd = weekday(d);
        const closed = cfg.closed.includes(wd);
        const label = d === start ? 'hoy' : DAY_NAMES[wd].slice(0, 3);
        return `<button type="button" class="bk-day" data-day="${d}" aria-pressed="${d === state.date}" ${closed ? 'disabled aria-label="' + DAY_NAMES[wd] + ' cerrado"' : ''}>
          <span>${label}</span><b>${Number(d.slice(8))}</b><span>${closed ? 'cerrado' : ''}</span></button>`;
      })
      .join('')}</div>`;
  }

  function viewHora() {
    let body = '';
    if (!state.date) body = '<p class="bk-hint">Elige un día para ver los horarios libres.</p>';
    else if (slotsError) body = '<p class="bk-notice" role="alert">' + esc(slotsError) + '</p><div class="bk-nav"><a class="btn btn-oro" href="' + waLink(cfg.phone, 'Hola Tótem, quiero agendar una cita') + '" target="_blank" rel="noopener">Agendar por WhatsApp</a></div>';
    else if (loadingSlots || slots === null) body = '<p class="bk-spin">Buscando horarios libres…</p>';
    else if (!slots.length) {
      const next = nextAvailableDate(addDays(state.date, 1), cfg.closed);
      body = `<p class="bk-hint">Sin horarios este día.</p><div class="bk-nav"><button type="button" class="btn" data-day="${next}">Ver ${esc(longDate(next + 'T12:00:00-06:00'))}</button></div>`;
    } else {
      body = `<div class="bk-times" role="group" aria-label="Elige la hora">${slots
        .map((s, i) => `<button type="button" class="bk-time" data-slot="${i}">${hm(s.time)}</button>`)
        .join('')}</div>`;
    }
    return `<h2 class="bk-title" tabindex="-1">¿Qué día y a qué hora?</h2>${notice()}${viewDias()}${body}${back()}`;
  }

  function viewDatos() {
    const fe = state.fieldError;
    return `<h2 class="bk-title" tabindex="-1">Tus datos</h2>${notice()}
    <form class="bk-form" novalidate data-form>
      <div class="bk-field"><label for="bk-name">Nombre</label>
        <input id="bk-name" name="name" autocomplete="name" value="${esc(state.name)}" required ${fe === 'name' ? 'aria-invalid="true"' : ''}></div>
      <div class="bk-field"><label for="bk-phone">WhatsApp</label>
        <input id="bk-phone" name="phone" type="tel" inputmode="tel" autocomplete="tel-national" placeholder="999 123 4567" value="${esc(state.phone)}" required aria-describedby="bk-phone-h${fe === 'phone' ? ' bk-phone-e' : ''}" ${fe === 'phone' ? 'aria-invalid="true"' : ''}>
        <span class="bk-hint" id="bk-phone-h">Te mandamos la confirmación y un recordatorio.</span>
        ${fe === 'phone' ? '<span class="bk-err" id="bk-phone-e">Escribe 10 dígitos, por ejemplo 999 123 4567.</span>' : ''}</div>
      <div class="bk-field"><label for="bk-notes">Algo que debamos saber (opcional)</label>
        <textarea id="bk-notes" name="notes" rows="2" maxlength="300">${esc(state.notes || '')}</textarea></div>
      <div class="bk-hp" aria-hidden="true"><label>No llenar<input name="website" tabindex="-1" autocomplete="off"></label></div>
      <label class="bk-check"><input type="checkbox" name="privacy" ${state.privacy ? 'checked' : ''} ${fe === 'privacy' ? 'aria-invalid="true"' : ''}>
        <span>Acepto el <a href="/aviso-de-privacidad" target="_blank">aviso de privacidad</a>.</span></label>
      <button class="btn btn-oro" type="submit">Confirmar cita</button>
    </form>${back()}`;
  }

  function ics(r: AppointmentInfo) {
    const f = (iso: string) => new Date(iso).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
    const end = r.ends_at || new Date(new Date(r.starts_at).getTime() + (svc()?.duration_min ?? 60) * 60000).toISOString();
    const body = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Totem Barber Studio//ES', 'BEGIN:VEVENT', `UID:${r.code}@totembarber`, `DTSTAMP:${f(new Date().toISOString())}`,
      `DTSTART:${f(r.starts_at)}`, `DTEND:${f(end)}`, `SUMMARY:${icsEscape(r.service + ' en Tótem Barber Studio')}`, `LOCATION:${icsEscape(cfg.address)}`, `DESCRIPTION:${icsEscape('Código ' + r.code)}`, 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
    return URL.createObjectURL(new Blob([body], { type: 'text/calendar' }));
  }

  function viewListo() {
    const r = state.result!;
    return `<div class="bk-done"><h2 class="bk-title" tabindex="-1">¡Listo, ${esc(r.customer_first_name || state.name.split(' ')[0])}! Tu cita quedó agendada.</h2>
      <p class="bk-hint">Tu código</p><p class="bk-code">${esc(r.code)}</p>
      <p>${esc(r.service)} con ${esc(r.barber)} · ${esc(longDate(r.starts_at))} a las ${hm(r.starts_at)} h</p>
      <p class="bk-hint">Te enviaremos un recordatorio por WhatsApp. Guarda tu código para consultar o cancelar.</p>
      <div class="bk-nav"><a class="btn btn-oro" href="/cita/?codigo=${encodeURIComponent(r.code)}">Ver mi cita</a>
      <a class="btn" href="${ics(r)}" download="cita-totem-${esc(r.code)}.ics">Agregar a mi calendario</a></div></div>`;
  }

  function viewSinApi() {
    const s = svc();
    const text = `Hola Tótem, quiero agendar${s ? ' ' + s.name : ''}${state.date ? ' el ' + longDate(state.date + 'T12:00:00-06:00') : ''}.`;
    return `<h2 class="bk-title" tabindex="-1">Agenda en línea no disponible por ahora</h2>
      <p class="lead">Escríbenos y te apartamos tu lugar en minutos.</p>
      <div class="bk-nav"><a class="btn btn-oro" href="${waLink(cfg.phone, text)}" target="_blank" rel="noopener">Agendar por WhatsApp</a>
      <a class="btn" href="tel:${esc(cfg.phone)}">Llamar</a></div>`;
  }

  function render() {
    renderSteps();
    renderSummary();
    const views: Record<string, () => string> = {
      servicio: viewServicio, barbero: viewBarbero, fecha: viewHora, hora: viewHora, datos: viewDatos,
      enviando: () => '<p class="bk-spin">Confirmando tu cita…</p>', listo: viewListo, sin_api: viewSinApi,
    };
    const changed = lastStep !== state.step;
    lastStep = state.step;
    panel.innerHTML = views[state.step]();
    if (state.step === 'datos' && (changed || state.fieldError)) {
      const sel = state.fieldError === 'phone' ? '#bk-phone' : state.fieldError === 'privacy' ? 'input[name=privacy]' : '#bk-name';
      panel.querySelector<HTMLInputElement>(sel)?.focus();
    } else if (changed) {
      panel.querySelector<HTMLElement>('.bk-title')?.focus({ preventScroll: true });
    } else if (state.date) {
      panel.querySelector<HTMLElement>('.bk-day[data-day="' + state.date + '"]')?.focus({ preventScroll: true });
    }
    if (changed && status) status.textContent = (panel.querySelector('.bk-title')?.textContent || '').trim();
    if (changed && panel.getBoundingClientRect().top < 0) panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  // ---------- eventos ----------
  panel.addEventListener('click', (ev) => {
    const t = (ev.target as HTMLElement).closest<HTMLElement>('button, [data-back]');
    if (!t) return;
    if (t.dataset.svc) send({ type: 'PICK_SERVICE', id: Number(t.dataset.svc) });
    else if (t.dataset.bar) send({ type: 'PICK_BARBER', id: t.dataset.bar === 'any' ? null : Number(t.dataset.bar) });
    else if (t.dataset.day) send({ type: 'PICK_DATE', date: t.dataset.day });
    else if (t.dataset.slot && slots) send({ type: 'PICK_SLOT', slot: slots[Number(t.dataset.slot)] });
    else if ('back' in t.dataset) send({ type: 'BACK' });
  });
  panel.addEventListener('input', (ev) => {
    const el = ev.target as HTMLInputElement;
    if (el.name === 'name' || el.name === 'phone' || el.name === 'notes') state = reduce(state, { type: 'SET_FIELD', field: el.name, value: el.value });
    if (el.name === 'website') website = el.value;
  });
  panel.addEventListener('change', (ev) => {
    const el = ev.target as HTMLInputElement;
    if (el.name === 'privacy') state = reduce(state, { type: 'SET_FIELD', field: 'privacy', value: el.checked });
  });
  panel.addEventListener('submit', (ev) => {
    ev.preventDefault();
    send({ type: 'SUBMIT' });
  });

  render();
  if (state.step === 'fecha') {
    // preselección completa: arrancar en el primer día abierto
    send({ type: 'PICK_DATE', date: nextAvailableDate(todayISO(), cfg.closed) });
  }
}
