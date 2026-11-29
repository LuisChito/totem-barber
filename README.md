# Tótem Barber Studio · Web

Sitio público de Tótem Barber Studio (Mérida), hecho con [Astro](https://astro.build). Estático, rápido y optimizado para Google.
Las citas se agendan contra la API de **Barberout** (repo `barberout`).

- Páginas: inicio, servicios, equipo, **/agendar** (reserva en línea), **/cita** (consultar/cancelar con código), aviso de privacidad.
- Todas las imágenes en **WebP** (el build falla si hay JPG/PNG sueltos).
- SEO local: título y descripción por página, JSON-LD `BarberShop` + `FAQPage`, sitemap, Open Graph, `lang="es-MX"`.
- Lighthouse móvil: 99–100 en Performance, Accesibilidad, Buenas prácticas y SEO.

## Desarrollo

```bash
npm install
cp .env.example .env   # PUBLIC_API_URL apunta a Barberout (default http://localhost:8080)
npm run dev            # http://localhost:4321
```

Si Barberout no está corriendo, el sitio usa los datos de respaldo de `src/data/*.json` y `/agendar` muestra los botones de WhatsApp y llamada.

| Comando | Qué hace |
|---|---|
| `npm run build` | Verifica WebP y genera `dist/` |
| `npm run images` | Convierte `src/assets/raw/**` a WebP (400/800/1200/1600 px) y actualiza `src/data/gallery.json` |
| `npm test` | Pruebas unitarias (Vitest) |
| `npm run e2e` | Pruebas en navegador (Playwright, requiere Barberout en local) |

### Cambiar fotos de la galería

1. Pon las fotos originales (JPG/PNG) en `src/assets/raw/gallery/` con nombres descriptivos (`fade-con-diseno.jpg`).
2. `npm run images`. Edita el texto alternativo en `scripts/images.mjs` (`ALTS`) si quieres.
3. La carpeta `raw/` no se sube a git; solo los `.webp` generados.

> Las fotos actuales se tomaron de los reels del Instagram de la barbería (capturas de cuadro). Si tienen las fotos originales en alta resolución, reemplácenlas en `raw/` y vuelvan a correr `npm run images`.

## Variables

| Variable | Ejemplo | Uso |
|---|---|---|
| `PUBLIC_API_URL` | `https://app.totembarber.mx` | API de Barberout |
| `PUBLIC_SITE_URL` | `https://totembarber.mx` | Dominio (canonical, sitemap) |

## Publicar en Cloudflare Pages

1. Crear un proyecto en Cloudflare Pages conectado a este repo. Build: `npm run build`, salida: `dist`, variables `PUBLIC_API_URL` y `PUBLIC_SITE_URL`.
2. En **Settings → Builds → Deploy hooks** crear un hook y pegar la URL en `WEB_DEPLOY_HOOK_URL` del `.env` de Barberout.
   Así, cuando el dueño cambie precios, horario o barberos en el panel, la web se vuelve a publicar sola.
3. En Barberout poner `PUBLIC_WEB_ORIGIN=https://totembarber.mx` (permite a la web llamar a la API).
4. `public/_redirects` hace que `/cita/TB-XXXX` funcione; `public/_headers` agrega seguridad y caché.
   Si la API vive en otro dominio, agrégalo a `connect-src` en `_headers`.

## Checklist de SEO después de publicar

- [ ] **Google Business Profile**: reclamar/crear el perfil "Tótem Barber Studio", misma dirección y teléfono que la web, botón de reserva → `https://totembarber.mx/agendar`, subir fotos.
- [ ] **Search Console**: verificar el dominio y enviar `https://totembarber.mx/sitemap-index.xml`.
- [ ] Poner el link de la web (o de `/agendar`) en la bio de Instagram y en WhatsApp Business.
- [ ] Pedir a los clientes contentos una reseña en Google (el link de reseña de Business Profile se puede mandar por WhatsApp desde Barberout).
- [ ] Confirmar la dirección exacta y el pin de Google Maps; luego agregar coordenadas (`geo`) en `src/lib/seo.ts`.
- [ ] Cuando subas fotos de los barberos en el panel, aparecen solas en /equipo en el siguiente deploy.
