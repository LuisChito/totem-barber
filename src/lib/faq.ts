// Preguntas frecuentes generadas con los datos reales (precios y horario vienen de la API),
// para que el texto y el JSON-LD nunca contradigan la lista de precios.
import type { Business, Service } from './types';
import { DAY_NAMES, hour12, price, duration } from './format';

export interface FaqItem { q: string; a: string }

function hoursSentence(b: Business): string {
  const order = [1, 2, 3, 4, 5, 6, 0];
  const parts: string[] = [];
  const closed: string[] = [];
  for (const wd of order) {
    const h = b.hours.find((x) => x.weekday === wd);
    if (h) parts.push(`${DAY_NAMES[wd].toLowerCase()} de ${hour12(h.open)} a ${hour12(h.close)}`);
    else closed.push(DAY_NAMES[wd].toLowerCase());
  }
  return `Atendemos ${parts.join(', ')}.` + (closed.length ? ` Los ${closed.join(' y ')} está cerrado.` : '');
}

export function buildFaq(services: Service[], b: Business, cancelHours = 2): FaqItem[] {
  const by = (slug: string) => services.find((s) => s.slug === slug);
  const corte = by('corte-de-cabello');
  const combo = by('corte-y-barba');
  const plus = by('totem-plus');
  const sunday = b.hours.find((h) => h.weekday === 0);
  const items: FaqItem[] = [
    { q: '¿Necesito cita o puedo llegar sin agendar?', a: 'Puedes llegar, pero te atendemos según haya lugar. Con cita aseguras tu horario y tu barbero: agenda en línea desde esta página en menos de un minuto.' },
  ];
  if (corte) {
    items.push({ q: '¿Cuánto cuesta un corte de cabello?', a: `El corte de cabello cuesta ${price(corte.price_cents)} e incluye lavado, mascarilla negra para puntos negros y bebida de cortesía.` + (combo ? ` Corte + barba cuesta ${price(combo.price_cents)}.` : '') });
  }
  items.push({
    q: '¿Abren los domingos?',
    a: (sunday ? `Sí, el domingo abrimos de ${hour12(sunday.open)} a ${hour12(sunday.close)}. ` : 'No, el domingo no abrimos. ') + hoursSentence(b),
  });
  if (plus) {
    items.push({ q: `¿Qué incluye el servicio ${plus.name}?`, a: `${plus.description} Dura alrededor de ${duration(plus.duration_min)} y cuesta ${price(plus.price_cents)}.` });
  }
  items.push({ q: '¿Cómo cancelo o cambio mi cita?', a: `Con el código que recibes al agendar puedes consultar y cancelar tu cita en línea hasta ${cancelHours} horas antes. Para cambiarla, escríbenos por WhatsApp.` });
  return items;
}
