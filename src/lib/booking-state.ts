// Máquina de estados pura del flujo /agendar (sin DOM, probada con Vitest).
import type { AppointmentInfo, Slot } from './types';
import { isValidMX } from './phone';

export type Step = 'servicio' | 'barbero' | 'fecha' | 'hora' | 'datos' | 'enviando' | 'listo' | 'sin_api';

export interface State {
  step: Step;
  serviceId?: number;
  barberId?: number | null; // null = cualquiera
  date?: string;
  slot?: Slot;
  name: string;
  phone: string;
  notes?: string;
  privacy?: boolean;
  notice?: string;
  fieldError?: 'name' | 'phone' | 'privacy';
  result?: AppointmentInfo;
}

export type Event =
  | { type: 'PICK_SERVICE'; id: number }
  | { type: 'PICK_BARBER'; id: number | null }
  | { type: 'PICK_DATE'; date: string }
  | { type: 'PICK_SLOT'; slot: Slot }
  | { type: 'SET_FIELD'; field: 'name' | 'phone' | 'notes' | 'privacy'; value: string | boolean }
  | { type: 'SUBMIT' }
  | { type: 'SUCCESS'; result: AppointmentInfo }
  | { type: 'ERROR'; code: string }
  | { type: 'API_DOWN' }
  | { type: 'BACK' };

interface Ref { id: number; slug: string }

export function init(q: { servicio?: string | null; barbero?: string | null }, services: Ref[], barbers: Ref[]): State {
  const s: State = { step: 'servicio', name: '', phone: '', privacy: false };
  const svc = services.find((x) => x.slug === q.servicio);
  const bar = barbers.find((x) => x.slug === q.barbero);
  if (bar) s.barberId = bar.id;
  if (svc) {
    s.serviceId = svc.id;
    s.step = bar ? 'fecha' : 'barbero';
  }
  return s;
}

// 'fecha' y 'hora' son la misma pantalla: al regresar se salta 'fecha'.
const ORDER: Step[] = ['servicio', 'barbero', 'hora', 'datos'];

export function reduce(s: State, e: Event): State {
  const clear = { notice: undefined, fieldError: undefined };
  switch (e.type) {
    case 'PICK_SERVICE':
      return { ...s, ...clear, serviceId: e.id, slot: undefined, step: s.barberId !== undefined ? 'fecha' : 'barbero' };
    case 'PICK_BARBER':
      return { ...s, ...clear, barberId: e.id, slot: undefined, step: 'fecha' };
    case 'PICK_DATE':
      return { ...s, ...clear, date: e.date, slot: undefined, step: 'hora' };
    case 'PICK_SLOT':
      return { ...s, ...clear, slot: e.slot, step: 'datos' };
    case 'SET_FIELD':
      return { ...s, [e.field]: e.value, fieldError: s.fieldError === e.field ? undefined : s.fieldError };
    case 'SUBMIT': {
      if (!s.name.trim()) return { ...s, fieldError: 'name', notice: 'Escribe tu nombre.' };
      if (!isValidMX(s.phone)) return { ...s, fieldError: 'phone', notice: 'Tu WhatsApp debe tener 10 dígitos.' };
      if (!s.privacy) return { ...s, fieldError: 'privacy', notice: 'Acepta el aviso de privacidad para continuar.' };
      return { ...s, ...clear, step: 'enviando' };
    }
    case 'SUCCESS':
      return { ...s, ...clear, step: 'listo', result: e.result };
    case 'ERROR':
      if (e.code === 'slot_taken') return { ...s, step: 'hora', slot: undefined, fieldError: undefined, notice: 'Ese horario acaba de ocuparse, elige otro.' };
      if (e.code === 'invalid_phone') return { ...s, step: 'datos', fieldError: 'phone', notice: 'Revisa tu número de WhatsApp (10 dígitos).' };
      if (e.code === 'rate_limited') return { ...s, step: 'datos', notice: 'Demasiados intentos desde tu conexión. Espera unos minutos o agenda por WhatsApp.' };
      if (e.code === 'timeout') return { ...s, step: 'datos', notice: 'No pudimos confirmar tu cita. Antes de reintentar, revisa si ya te llegó el código o escríbenos por WhatsApp.' };
      return { ...s, step: 'datos', notice: 'No pudimos agendar. Revisa tus datos e inténtalo de nuevo.' };
    case 'API_DOWN':
      return { ...s, ...clear, step: 'sin_api' };
    case 'BACK': {
      const i = ORDER.indexOf(s.step === 'fecha' ? 'hora' : s.step);
      return i > 0 ? { ...s, ...clear, step: ORDER[i - 1] } : s;
    }
  }
}

/** Primer día >= fromISO cuyo día de la semana no está cerrado. */
export function nextAvailableDate(fromISO: string, closedWeekdays: number[]): string {
  const d = new Date(fromISO + 'T12:00:00Z');
  for (let i = 0; i < 14; i++) {
    if (!closedWeekdays.includes(d.getUTCDay())) break;
    d.setUTCDate(d.getUTCDate() + 1);
  }
  return d.toISOString().slice(0, 10);
}
