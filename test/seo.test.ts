import { describe, it, expect } from 'vitest';
import { buildBarberShopJsonLd, buildFaqJsonLd } from '../src/lib/seo';
import business from '../src/data/business.json';
import services from '../src/data/services.json';
import type { Business, Service } from '../src/lib/types';

describe('JSON-LD BarberShop', () => {
  const ld = buildBarberShopJsonLd(business as Business, services as Service[], 'https://totembarber.mx') as any;

  it('tipo, nombre, teléfono y dirección local', () => {
    expect(ld['@context']).toBe('https://schema.org');
    expect(ld['@type']).toBe('BarberShop');
    expect(ld.name).toBe('Tótem Barber Studio');
    expect(ld.telephone).toBe('+529902065981');
    expect(ld.address).toMatchObject({ '@type': 'PostalAddress', addressLocality: 'Mérida', addressRegion: 'Yucatán', addressCountry: 'MX' });
    expect(ld.url).toBe('https://totembarber.mx/');
    expect(ld.sameAs).toContain('https://www.instagram.com/totem_barber.studio/');
  });

  it('horario sin martes', () => {
    const days = ld.openingHoursSpecification.flatMap((o: any) => o.dayOfWeek);
    expect(days).not.toContain('Tuesday');
    expect(days).toContain('Sunday');
    const sun = ld.openingHoursSpecification.find((o: any) => o.dayOfWeek.includes('Sunday'));
    expect(sun).toMatchObject({ opens: '11:00', closes: '17:00' });
  });

  it('calificación y catálogo de servicios', () => {
    expect(ld.aggregateRating).toMatchObject({ '@type': 'AggregateRating', ratingValue: 5, reviewCount: 18 });
    const offers = ld.hasOfferCatalog.itemListElement;
    expect(offers).toHaveLength(5);
    expect(offers[0]).toMatchObject({ '@type': 'Offer', price: '270.00', priceCurrency: 'MXN' });
    expect(offers[0].itemOffered.name).toBe('Corte de cabello');
    expect(ld.priceRange).toBe('$100 - $580');
  });

  it('FAQ', () => {
    const faq = buildFaqJsonLd([{ q: '¿Necesito cita?', a: 'Te recomendamos agendar.' }]) as any;
    expect(faq['@type']).toBe('FAQPage');
    expect(faq.mainEntity[0]).toMatchObject({ '@type': 'Question', name: '¿Necesito cita?', acceptedAnswer: { '@type': 'Answer', text: 'Te recomendamos agendar.' } });
  });
});
