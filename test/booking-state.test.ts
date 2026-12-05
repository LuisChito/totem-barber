import { describe, it, expect } from 'vitest';
import { init, reduce, nextAvailableDate, type State } from '../src/lib/booking-state';
import { cleanPhone, isValidMX } from '../src/lib/phone';

const services = [{ id: 1, slug: 'corte-de-cabello' }, { id: 3, slug: 'corte-y-barba' }];
const barbers = [{ id: 2, slug: 'leo' }];

describe('phone', () => {
  it('limpia y valida', () => {
    expect(isValidMX('999 123 4567')).toBe(true);
    expect(cleanPhone('+52 1 999 123 4567')).toBe('9991234567');
    expect(cleanPhone('(999) 123-4567')).toBe('9991234567');
    expect(isValidMX('12345')).toBe(false);
    expect(isValidMX('0991234567')).toBe(false);
  });
});

describe('booking state', () => {
  it('flujo completo', () => {
    let s = init({}, services, barbers);
    expect(s.step).toBe('servicio');
    s = reduce(s, { type: 'PICK_SERVICE', id: 1 });
    expect(s.step).toBe('barbero');
    s = reduce(s, { type: 'PICK_BARBER', id: null });
    expect(s).toMatchObject({ step: 'fecha', barberId: null });
    s = reduce(s, { type: 'PICK_DATE', date: '2026-12-02' });
    expect(s.step).toBe('hora');
    s = reduce(s, { type: 'PICK_SLOT', slot: { time: '2026-12-02T11:00:00-06:00', barber_ids: [1, 2] } });
    expect(s.step).toBe('datos');
    s = reduce(s, { type: 'SET_FIELD', field: 'name', value: 'Juan' });
    s = reduce(s, { type: 'SET_FIELD', field: 'phone', value: '999 123 4567' });
    s = reduce(s, { type: 'SUBMIT' });
    expect(s).toMatchObject({ step: 'datos', fieldError: 'privacy' }); // falta aceptar aviso
    s = reduce(s, { type: 'SET_FIELD', field: 'privacy', value: true });
    s = reduce(s, { type: 'SUBMIT' });
    expect(s.step).toBe('enviando');
    s = reduce(s, { type: 'SUCCESS', result: { code: 'TB-7K3Q', status: 'confirmada', starts_at: '2026-12-02T11:00:00-06:00', service: 'Corte', barber: 'Leo' } });
    expect(s).toMatchObject({ step: 'listo', result: { code: 'TB-7K3Q' } });
  });

  it('SUBMIT sin teléfono válido no envía', () => {
    let s: State = { ...init({}, services, barbers), step: 'datos', serviceId: 1, barberId: null, date: '2026-12-02', slot: { time: 'x', barber_ids: [1] }, name: 'Juan', phone: '123' };
    s = reduce(s, { type: 'SUBMIT' });
    expect(s.step).toBe('datos');
    expect(s.fieldError).toBe('phone');
  });

  it('slot_taken regresa a hora sin perder datos', () => {
    let s: State = { ...init({}, services, barbers), step: 'enviando', serviceId: 1, barberId: 2, date: '2026-12-02', slot: { time: 'x', barber_ids: [2] }, name: 'Juan', phone: '9991234567' };
    s = reduce(s, { type: 'ERROR', code: 'slot_taken' });
    expect(s.step).toBe('hora');
    expect(s.slot).toBeUndefined();
    expect(s.notice).toBe('Ese horario acaba de ocuparse, elige otro.');
    expect(s.name).toBe('Juan');
    expect(s.phone).toBe('9991234567');
  });

  it('invalid_phone de la API marca el campo', () => {
    let s: State = { ...init({}, services, barbers), step: 'enviando', name: 'J', phone: '9991234567' };
    s = reduce(s, { type: 'ERROR', code: 'invalid_phone' });
    expect(s).toMatchObject({ step: 'datos', fieldError: 'phone' });
  });

  it('BACK desde datos vuelve a hora y conserva campos', () => {
    let s: State = { ...init({}, services, barbers), step: 'datos', serviceId: 1, barberId: null, date: 'd', slot: { time: 't', barber_ids: [1] }, name: 'Juan', phone: '999' };
    s = reduce(s, { type: 'BACK' });
    expect(s.step).toBe('hora');
    expect(s.name).toBe('Juan');
  });

  it('preselección por query', () => {
    expect(init({ servicio: 'corte-y-barba' }, services, barbers)).toMatchObject({ step: 'barbero', serviceId: 3 });
    expect(init({ servicio: 'corte-y-barba', barbero: 'leo' }, services, barbers)).toMatchObject({ step: 'fecha', serviceId: 3, barberId: 2 });
    expect(init({ barbero: 'leo' }, services, barbers)).toMatchObject({ step: 'servicio', barberId: 2 });
    expect(init({ servicio: 'nope' }, services, barbers).step).toBe('servicio');
  });

  it('API caída', () => {
    expect(reduce(init({}, services, barbers), { type: 'API_DOWN' }).step).toBe('sin_api');
  });
});

describe('empty day', () => {
  it('salta el martes cerrado', () => {
    expect(nextAvailableDate('2026-12-01', [2])).toBe('2026-12-02'); // 1 dic 2026 es martes
    expect(nextAvailableDate('2026-12-02', [2])).toBe('2026-12-02');
    expect(nextAvailableDate('2026-12-31', [4])).toBe('2027-01-01'); // 31 dic es jueves
  });
});

describe('review fixes', () => {
  it('BACK desde hora va directo a barbero (fecha y hora son la misma pantalla)', () => {
    let s: State = { ...init({}, services, barbers), step: 'hora', serviceId: 1, barberId: 2, date: 'd', name: '', phone: '' };
    s = reduce(s, { type: 'BACK' });
    expect(s.step).toBe('barbero');
    s = { ...s, step: 'fecha' };
    expect(reduce(s, { type: 'BACK' }).step).toBe('barbero');
  });

  it('rate_limited da un mensaje claro y conserva datos', () => {
    let s: State = { ...init({}, services, barbers), step: 'enviando', name: 'Juan', phone: '9991234567' };
    s = reduce(s, { type: 'ERROR', code: 'rate_limited' });
    expect(s.step).toBe('datos');
    expect(s.notice).toMatch(/Demasiados intentos/);
    expect(s.name).toBe('Juan');
  });

  it('timeout al confirmar no dice que la agenda no existe', () => {
    let s: State = { ...init({}, services, barbers), step: 'enviando', name: 'Juan', phone: '9991234567' };
    s = reduce(s, { type: 'ERROR', code: 'timeout' });
    expect(s.step).toBe('datos');
    expect(s.notice).toMatch(/No pudimos confirmar/);
  });
});
