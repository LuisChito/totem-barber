// Datos del negocio para el build: se leen de la API de Barberout y, si no responde,
// se usan los JSON locales de respaldo (src/data). Así la web nunca deja de compilar.
import type { Barber, Business, Service } from './types';
import businessFallback from '../data/business.json';
import servicesFallback from '../data/services.json';
import barbersFallback from '../data/barbers.json';

export function apiBase(): string {
  const env = ((import.meta as any).env ?? {}) as Record<string, string | undefined>;
  const v = env.PUBLIC_API_URL ?? (typeof process !== 'undefined' ? process.env.PUBLIC_API_URL : undefined);
  return String(v || 'http://localhost:8080').replace(/\/$/, '');
}

async function load<T>(path: string, fallback: T): Promise<T> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 4000);
  try {
    const res = await fetch(apiBase() + path, { signal: ctrl.signal, headers: { Accept: 'application/json' } });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    return (await res.json()) as T;
  } catch (e) {
    console.warn('[api] fallback ' + path + ': ' + (e as Error).message);
    return fallback;
  } finally {
    clearTimeout(timer);
  }
}

const cache: Record<string, Promise<unknown>> = {};
function once<T>(key: string, fn: () => Promise<T>): Promise<T> {
  return (cache[key] ??= fn()) as Promise<T>;
}

// Si el dueño aún no llenó algún dato en el panel (ej. dirección), se completa con el respaldo local.
function fill(b: Business): Business {
  const fb = businessFallback as Business;
  const out = { ...fb, ...b } as Business;
  for (const k of ['address', 'city', 'maps_url', 'phone', 'email', 'instagram'] as const) if (!out[k]) out[k] = fb[k];
  if (!out.hours?.length) out.hours = fb.hours;
  return out;
}

export const getBusiness = () => once('b', async () => fill(await load<Business>('/api/public/business', businessFallback as Business)));
export const getServices = () => once('s', () => load<Service[]>('/api/public/services', servicesFallback as Service[]));
export const getBarbers = () => once('p', () => load<Barber[]>('/api/public/barbers', barbersFallback as Barber[]));
