import type { Business, Service } from './types';

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export function e164(phone: string): string {
  const d = phone.replace(/\D/g, '');
  return '+52' + d.slice(-10);
}

function pesos(cents: number): string {
  return (cents / 100).toFixed(2);
}

/** JSON-LD schema.org BarberShop (LocalBusiness) para SEO local. */
export function buildBarberShopJsonLd(b: Business, services: Service[], siteUrl: string) {
  const url = siteUrl.replace(/\/$/, '') + '/';
  const [street] = b.address.split(',');
  const prices = services.map((s) => s.price_cents);
  const min = Math.min(...prices) / 100;
  const max = Math.max(...prices) / 100;
  // agrupa días con el mismo horario
  const groups = new Map<string, string[]>();
  for (const h of b.hours) {
    const k = h.open + '-' + h.close;
    groups.set(k, [...(groups.get(k) ?? []), DAYS[h.weekday]]);
  }
  return {
    '@context': 'https://schema.org',
    '@type': 'BarberShop',
    '@id': url + '#barbershop',
    name: b.name,
    url,
    image: url + 'og-image.webp',
    logo: url + 'logo.webp',
    telephone: e164(b.phone),
    email: b.email,
    priceRange: `$${min} - $${max}`,
    address: {
      '@type': 'PostalAddress',
      streetAddress: b.address || street,
      addressLocality: 'Mérida',
      addressRegion: 'Yucatán',
      addressCountry: 'MX',
    },
    areaServed: { '@type': 'City', name: 'Mérida' },
    hasMap: b.maps_url,
    sameAs: [b.instagram].filter(Boolean),
    openingHoursSpecification: [...groups.entries()].map(([k, days]) => {
      const [opens, closes] = k.split('-');
      return { '@type': 'OpeningHoursSpecification', dayOfWeek: days, opens, closes };
    }),
    aggregateRating: { '@type': 'AggregateRating', ratingValue: b.rating.value, reviewCount: b.rating.count, bestRating: 5 },
    hasOfferCatalog: {
      '@type': 'OfferCatalog',
      name: 'Servicios de barbería',
      itemListElement: services.map((s) => ({
        '@type': 'Offer',
        price: pesos(s.price_cents),
        priceCurrency: 'MXN',
        itemOffered: { '@type': 'Service', name: s.name, description: s.description },
      })),
    },
    potentialAction: {
      '@type': 'ReserveAction',
      target: { '@type': 'EntryPoint', urlTemplate: url + 'agendar', inLanguage: 'es-MX', actionPlatform: ['http://schema.org/DesktopWebPlatform', 'http://schema.org/MobileWebPlatform'] },
      result: { '@type': 'Reservation', name: 'Cita en ' + b.name },
    },
  };
}

export function buildFaqJsonLd(items: { q: string; a: string }[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: items.map((i) => ({ '@type': 'Question', name: i.q, acceptedAnswer: { '@type': 'Answer', text: i.a } })),
  };
}

/** URL canónica con barra final (igual que el sitemap y el formato de directorios del hosting). */
export function canonicalURL(site: string, path: string): string {
  const base = site.replace(/\/$/, '');
  if (path === '/' || path === '') return base + '/';
  return base + '/' + path.replace(/^\/|\/$/g, '') + '/';
}
