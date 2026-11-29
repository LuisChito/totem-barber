// Formatos es-MX compartidos por páginas (build) y scripts del navegador.
export const DAY_NAMES = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
export const TZ = 'America/Merida';

/** 27000 → "$270"; 27050 → "$270.50" */
export function price(cents: number): string {
  const v = cents / 100;
  return '$' + v.toLocaleString('es-MX', { minimumFractionDigits: v % 1 ? 2 : 0, maximumFractionDigits: 2 });
}

/** 90 → "1 h 30 min"; 60 → "1 h"; 40 → "40 min" */
export function duration(min: number): string {
  const h = Math.floor(min / 60);
  const m = min % 60;
  if (!h) return `${m} min`;
  return m ? `${h} h ${m} min` : `${h} h`;
}

/** "11:00" → "11:00 a. m." estilo corto: "11 am", "8 pm" */
export function hour12(hm: string): string {
  const [h, m] = hm.split(':').map(Number);
  const suf = h >= 12 ? 'pm' : 'am';
  const hh = h % 12 || 12;
  return m ? `${hh}:${String(m).padStart(2, '0')} ${suf}` : `${hh} ${suf}`;
}

/** Partes de una fecha en la zona de Mérida. */
function parts(iso: string) {
  const d = new Date(iso);
  const f = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false, weekday: 'short' });
  const p = Object.fromEntries(f.formatToParts(d).map((x) => [x.type, x.value]));
  const wd = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(p.weekday);
  return { y: +p.year, mo: +p.month, d: +p.day, h: p.hour === '24' ? '00' : p.hour, mi: p.minute, wd };
}

/** "2026-12-01T11:00:00-06:00" → "martes 1 de diciembre" */
export function longDate(iso: string): string {
  const p = parts(iso);
  return `${DAY_NAMES[p.wd].toLowerCase()} ${p.d} de ${MONTHS[p.mo - 1]}`;
}

/** → "11:00" (hora de Mérida) */
export function hm(iso: string): string {
  const p = parts(iso);
  return `${p.h}:${p.mi}`;
}

/** YYYY-MM-DD de "hoy" en Mérida */
export function todayISO(now = new Date()): string {
  const p = parts(now.toISOString());
  return `${p.y}-${String(p.mo).padStart(2, '0')}-${String(p.d).padStart(2, '0')}`;
}

export function waLink(number: string, text: string): string {
  return `https://wa.me/${number.replace(/\D/g, '').replace(/^(?!52)/, '52')}?text=${encodeURIComponent(text)}`;
}

/** "tb7k3q", "TB 7K3Q", "7k3q" → "TB-7K3Q" */
export function normalizeCode(s: string): string {
  const raw = (s || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  const body = raw.startsWith('TB') && raw.length === 6 ? raw.slice(2) : raw;
  return body.length === 4 ? 'TB-' + body : raw;
}

/** Escapa texto para iCalendar (RFC 5545). */
export function icsEscape(s: string): string {
  return s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
}
