import { describe, it, expect, vi, beforeEach } from 'vitest';

describe('api fallback', () => {
  beforeEach(() => { vi.resetModules(); });

  it('usa el JSON local si la API no responde', async () => {
    vi.stubEnv('PUBLIC_API_URL', 'http://127.0.0.1:9');
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { getServices, getBusiness, getBarbers } = await import('../src/lib/api');
    const svcs = await getServices();
    expect(svcs).toHaveLength(5);
    expect(svcs[0].name).toBe('Corte de cabello');
    expect(svcs[0].price_cents).toBe(27000);
    const biz = await getBusiness();
    expect(biz.phone).toBe('9902065981');
    expect(biz.hours.find((h) => h.weekday === 2)).toBeUndefined(); // martes cerrado
    const barbers = await getBarbers();
    expect(barbers.map((b) => b.slug)).toEqual(['ray', 'leo', 'pablo']);
    expect(warn).toHaveBeenCalled();
  });

  it('usa la API cuando responde', async () => {
    vi.stubEnv('PUBLIC_API_URL', 'http://api.test');
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify([{ id: 9, slug: 'x', name: 'X', description: '', duration_min: 10, price_cents: 100 }]), { status: 200 })));
    const { getServices } = await import('../src/lib/api');
    const svcs = await getServices();
    expect(svcs[0].id).toBe(9);
    vi.unstubAllGlobals();
  });
});
