# Tótem Barber Studio — Web pública + sistema Barberout

Fecha: 2026-11-28 · Estado: borrador para aprobación

## 1. Intención

Tótem Barber Studio (Mérida, Yucatán) hoy agenda por Setmore y lleva sus números a mano.
Se quiere:

1. **Una web pública propia** que posicione bien en Google ("barbería en Mérida") y convierta visitas en citas.
2. **Un sistema interno ("Barberout")** donde los barberos y el dueño solo capturen lo que pasa en el día
   (citas, ventas, gastos, contenido grabado) y el sistema haga las cuentas: corte de caja, comisiones,
   reportes, recordatorios por WhatsApp y motivación por puntos.

Éxito = el dueño cierra el día en < 5 minutos desde el celular, los clientes agendan solos desde la web
y reciben recordatorio, y los barberos tienen una meta semanal visible de contenido.

## 2. Metas, no-metas, anti-metas

**Metas**
- Web estática rápida (Astro), SEO local, todas las imágenes en WebP.
- Agenda online desde la web conectada en tiempo real a la disponibilidad del sistema.
- Panel interno mobile-first, operable con pulgares, en español.
- Login por roles.
- Recordatorios WhatsApp: modo manual hoy, API oficial de Meta lista por `.env`.
- Ventas (servicios + productos), gastos, corte de caja diario con conteo de billetes y monedas.
- Sistema de puntos por creación de contenido con metas semanales y catálogo de canjes editable por el dueño.

**No-metas (v1)**
- Pagos en línea / anticipos.
- Multi-sucursal (el modelo de datos no lo impide, pero no se construye UI).
- App nativa (el panel es web/PWA instalable).
- Facturación CFDI.
- Migración desde Setmore: **no se importa nada** (ni clientes ni citas). Arranque limpio; Setmore se apaga el día de lanzamiento.

**Anti-metas** (sería un fracaso aunque "funcione")
- Que capturar una venta tome más de ~3 toques.
- Que la web pública se caiga o se vuelva lenta si el sistema interno falla (la web debe seguir mostrando info y un botón de WhatsApp/llamada como respaldo).
- Que se pueda empalmar dos citas del mismo barbero.
- Pantallas tipo "ERP" con tablas enormes en el celular.

## 3. Restricciones y datos conocidos

- Repos: web → `github.com/LuisChito/totem-barber`; sistema → `github.com/LuisChito/barberout` (ambos vacíos).
- Carpetas locales: la carpeta de trabajo actual es la web (`totem-barber`); el sistema vive en la carpeta hermana `../barberout`.
- Entorno: Go 1.26, Node 24, Docker disponible (Postgres corre en Docker).
- Datos del negocio (de Setmore): tel. 990 206 5981, totembarberstudio@gmail.com, Instagram @totem_barber.studio.
  - Horario: Dom 11–17, Lun/Mié/Jue/Vie/Sáb 11–20, **Martes cerrado**. Zona horaria `America/Merida`.
  - Servicios: Delineado de cejas (30 min, $100), Corte de cabello (60 min, $270), Corte de barba (40 min, $200),
    Corte + Barba (90 min, $390), Tótem Plus (120 min, $580). Descripciones se toman de Setmore.
  - 18 reseñas, promedio 5.0. Barbero conocido por reseña: "Leo". El equipo completo y fotos se extraen de Setmore/Instagram con el navegador.
  - Dirección exacta: pendiente (se busca en IG/Google Maps; si no aparece, queda como placeholder en config).

## 4. Enfoques considerados

| Enfoque | Pros | Contras |
|---|---|---|
| **A. Go sirve API + panel con plantillas (html/template + htmx)** — *elegido* | Un solo binario + Postgres; rápido en celular; poco código; fácil de desplegar | Menos "efectos" que una SPA |
| B. Go solo API + panel SPA (React/Astro) | Más flexible visualmente | Dos despliegues, más código y mantenimiento |
| C. Panel dentro de la web Astro en `/clean` | Un solo dominio | Mezcla web pública con sistema interno; la web depende del backend |

El usuario eligió **A**. El sistema es independiente ("sistema aparte") y la web lo consume vía API pública.

Para WhatsApp: el usuario eligió **modo manual ahora + Meta Cloud API preparada por `.env`**.

## 5. Arquitectura

```
[Cliente] ──> totembarber web (Astro estático, CDN)
                 │  fetch JSON (CORS)
                 ▼
           barberout (Go, un binario)
             ├── /api/public/*   API pública para la web (servicios, barberos, slots, crear/consultar/cancelar cita)
             ├── /app/*          panel interno (HTML server-rendered + htmx), sesión por cookie
             ├── worker interno  recordatorios WhatsApp (goroutine con ticker)
             └── PostgreSQL 16 (Docker)
```

### 5.1 Web pública (Astro) — repo `totem-barber`
- Astro estático + CSS propio (diseño guiado por la skill ui-ux-pro-max; estética oscura/premium, acorde a la marca del logo).
- Páginas: `/` (hero, servicios, equipo, galería, reseñas, ubicación/horario, CTA), `/servicios`, `/equipo`, `/agendar`,
  `/cita/[codigo]` (estado de la cita, cancelar), `/aviso-de-privacidad`, 404.
- `/agendar`: flujo en pasos — servicio → barbero (o "cualquiera") → día → hora → nombre + WhatsApp → confirmación con código.
  Es una isla interactiva (JS vanilla o Preact) que llama a `PUBLIC_API_URL`.
- Respaldo si la API no responde: mensaje + botón "Agendar por WhatsApp" (wa.me con texto prellenado) y "Llamar".
- Imágenes: script `scripts/images.mjs` (sharp) convierte todo a WebP en varios tamaños; se usa `<Image>`/`<Picture>` de Astro con `loading="lazy"` y dimensiones.
- SEO:
  - `<title>`/meta description por página con keywords locales ("barbería en Mérida", "corte de cabello Mérida", "barber shop Mérida").
  - JSON-LD `BarberShop` (LocalBusiness): nombre, tel, horario (`openingHoursSpecification`), geo, `aggregateRating` (5.0/18), `sameAs` Instagram, `hasOfferCatalog` con servicios y precios.
  - Open Graph + Twitter cards, `sitemap.xml` (@astrojs/sitemap), `robots.txt`, canonical, `lang="es-MX"`.
  - Rendimiento: objetivo Lighthouse ≥ 95 en SEO/Performance; fuentes self-hosted con `font-display: swap`.
  - Checklist post-deploy en el README: alta en Google Business Profile, Search Console, enlazar web desde IG.
- Contenido del equipo y servicios: en v1 vive en archivos de contenido de Astro (content collections) para no depender del backend al renderizar.
  El flujo de agenda sí obtiene servicios/barberos/precios en vivo de la API (fuente de verdad para reservar).

### 5.2 Sistema Barberout — repo `barberout`
- Go stdlib `net/http` (router de Go 1.22+), `pgx/v5`, migraciones SQL embebidas (goose), `html/template` + htmx, CSS propio (sin build de Node).
- Assets embebidos con `embed`, un solo binario. `docker-compose.yml` con `postgres` + `barberout`.
- Configuración por `.env` (ver §8).
- Seed inicial: negocio, horario, 5 servicios, usuario dueño (credenciales desde `.env`), barberos extraídos.

## 6. Roles y permisos

| Rol | Puede |
|---|---|
| **Dueño** (`owner`) | Todo: usuarios, servicios, precios, horarios, comisiones, reportes, cortes, gastos, puntos (aprobar, metas, catálogo de canjes), configuración WhatsApp |
| **Encargado** (`manager`) | Agenda de todos, ventas, gastos, hacer corte de caja, aprobar contenido. No ve configuración ni reportes de utilidad |
| **Barbero** (`barber`) | Su agenda, registrar sus ventas, ver sus comisiones y puntos, subir contenido, solicitar canjes |

Login: usuario + contraseña (bcrypt), sesión en cookie HttpOnly/Secure/SameSite=Lax guardada en tabla `sessions`, expira a 30 días.
Rate limit en login. CSRF token en formularios del panel.

## 7. Módulos funcionales

### 7.1 Agenda y citas
- Disponibilidad = horario del negocio ∩ horario del barbero − descansos/días libres − citas existentes; slots cada 15 min, se requiere bloque continuo = duración del servicio.
- Anti-empalme garantizado en BD (constraint de exclusión `tstzrange` por barbero sobre citas no canceladas).
- Estados: `confirmada` → `en_curso` → `completada` | `no_asistio` | `cancelada`. *(Mi decisión: citas web se confirman automáticamente si el slot está libre; el dueño puede cambiarlo a "requiere aprobación" en config — opción `BOOKING_AUTO_CONFIRM`.)*
- Citas web generan un código corto (ej. `TB-7K3Q`) para la página `/cita/[codigo]`; el cliente puede cancelar hasta N horas antes (config, default 2 h).
- Panel: vista "Hoy" por barbero (lista cronológica), vista semana, crear cita manual/walk-in, mover/cancelar.
- Al marcar `completada` se abre la venta prellenada con el servicio.

### 7.2 Clientes
- Se identifican por teléfono (normalizado E.164 +52). Nombre, notas, historial de visitas y gasto.
- Extra: lista "clientes que no vienen hace 30+ días" con botón WhatsApp para invitarlos (modo manual).

### 7.3 WhatsApp
- `WHATSAPP_MODE=manual|meta|off`.
- **manual**: pantalla "Recordatorios" con citas de mañana/hoy y botón que abre `https://wa.me/52XXXXXXXXXX?text=...`; al tocarlo se marca como enviado.
- **meta**: el worker envía plantilla aprobada vía Cloud API (`POST /{PHONE_NUMBER_ID}/messages`) a las 24 h y 2 h antes (configurable `WHATSAPP_REMINDER_OFFSETS=24h,2h`). Registra cada intento en `notifications` (estado, error, id de mensaje). Reintentos con backoff, sin duplicados (clave única cita+offset).
- También mensaje de confirmación al agendar (plantilla aparte).
- README incluye el texto de las plantillas listo para someter a aprobación en Meta y los pasos para obtener token y Phone Number ID.

### 7.4 Ventas (físico)
- Una venta = barbero + cliente (opcional) + líneas (servicios y/o productos) + propina + método de pago (`efectivo`, `tarjeta`, `transferencia`; permite pago mixto).
- Captura rápida: botones grandes de servicios frecuentes; precio editable por el dueño/encargado (descuentos).
- Productos simples (pomadas, etc.) con stock que baja al vender.

### 7.5 Gastos
- Fecha, categoría (renta, insumos, luz, agua, sueldos, publicidad, otros — editables), monto, nota, método, "pagado de la caja" (sí/no). Foto de ticket opcional.

### 7.6 Corte de caja diario
- Por día: fondo inicial + ventas en efectivo − gastos pagados de caja = **efectivo esperado**.
- Conteo físico por denominación (billetes 1000/500/200/100/50/20, monedas 20/10/5/2/1/0.50) → total contado → **diferencia** (sobrante/faltante).
- Resumen: ventas por método, por barbero, propinas, comisiones del día. Una vez cerrado queda bloqueado (solo el dueño reabre). Exportable/compartible por WhatsApp como resumen de texto.

### 7.7 Comisiones y reportes
- Comisión por barbero (% sobre servicios, % sobre productos, configurable por barbero). Propinas 100% al barbero.
- Reportes (dueño): ventas vs gastos = utilidad por semana/mes, ranking de servicios, ventas por barbero, ocupación de agenda, no-shows. Gráficas simples.
- Exportación CSV.

### 7.8 Puntos por contenido (gamificación)
- **Tipos de contenido** configurables por el dueño con puntos por tipo (default: Reel/TikTok 30, Post 15, Historia 5, Video antes/después 40).
- **Registro**: el barbero sube "Grabé contenido" → tipo, link de la publicación o archivo/foto de evidencia, nota.
- **Aprobación**: dueño/encargado aprueba o rechaza (con motivo). Solo aprobado suma puntos.
- **Meta semanal**: el dueño define meta de puntos por semana (global o por barbero). Semana lunes–domingo hora Mérida. Barra de progreso en el inicio del barbero y tabla de posiciones del equipo. Racha de semanas cumplidas.
- **Bono por meta**: puntos extra opcionales al cumplir la meta semanal (config).
- **Catálogo de canjes**: el dueño crea/edita premios (nombre, descripción, foto, costo en puntos, stock opcional, activo). Vacío al inicio.
- **Canje**: barbero solicita → dueño aprueba/entrega → se descuentan puntos.
- Saldo calculado desde un **libro de movimientos** (`points_ledger`: +aprobación, +bono, −canje, ±ajuste manual del dueño con motivo). Nunca se edita un saldo directamente.

### 7.9 Configuración (dueño)
Negocio (nombre, tel, dirección, horario, días festivos cerrados), servicios, productos, barberos (foto, bio, horario, días libres, comisión, si aparece en la web), usuarios/roles, WhatsApp, puntos.

## 8. `.env` de Barberout (referencia)
```
APP_ENV=production
APP_BASE_URL=https://app.totembarber.mx
PUBLIC_WEB_ORIGIN=https://totembarber.mx      # CORS
DATABASE_URL=postgres://barberout:***@db:5432/barberout?sslmode=disable
SESSION_SECRET=
TZ=America/Merida
OWNER_EMAIL= / OWNER_PASSWORD=                 # solo para seed inicial
BOOKING_AUTO_CONFIRM=true
BOOKING_CANCEL_HOURS=2
WHATSAPP_MODE=manual                           # manual | meta | off
WHATSAPP_PHONE_NUMBER_ID=
WHATSAPP_ACCESS_TOKEN=
WHATSAPP_API_VERSION=v21.0
WHATSAPP_TEMPLATE_CONFIRMACION=confirmacion_cita
WHATSAPP_TEMPLATE_RECORDATORIO=recordatorio_cita
WHATSAPP_TEMPLATE_LANG=es_MX
WHATSAPP_REMINDER_OFFSETS=24h,2h
```

## 9. Modelo de datos (resumen)
`users(id, name, email, password_hash, role, active)` · `sessions` · `barbers(id, user_id, display_name, slug, bio, photo, commission_service_pct, commission_product_pct, show_on_web, sort)` ·
`business_hours(weekday, open, close)` · `barber_hours(barber_id, weekday, start, end)` · `time_off(barber_id null=todos, starts_at, ends_at, reason)` ·
`services(id, name, slug, description, duration_min, price, active, sort)` · `barber_services` · `customers(id, name, phone_e164 unique, notes)` ·
`appointments(id, code, customer_id, barber_id, service_id, starts_at, ends_at, status, source web|panel, notes, cancelled_reason)` + EXCLUDE constraint ·
`notifications(id, appointment_id, kind, channel, offset, status, provider_msg_id, error, sent_at)` ·
`products(id, name, price, stock, active)` · `sales(id, date, barber_id, customer_id, appointment_id, tip, total, created_by)` · `sale_items(sale_id, kind service|product, ref_id, qty, unit_price)` · `sale_payments(sale_id, method, amount)` ·
`expense_categories` · `expenses(id, date, category_id, amount, method, from_cash_drawer, note, receipt_path)` ·
`cash_closures(date unique, opening_float, expected_cash, counted_cash, difference, denominations jsonb, closed_by, closed_at, reopened_at)` ·
`content_types(id, name, points, active)` · `content_submissions(id, barber_id, type_id, url, evidence_path, note, status, reviewed_by, reject_reason, week_start)` ·
`weekly_goals(week_start null=default, barber_id null=todos, target_points, bonus_points)` · `rewards(id, name, description, photo, cost_points, stock, active)` ·
`redemptions(id, barber_id, reward_id, status solicitado|aprobado|entregado|rechazado, cost_points)` · `points_ledger(id, barber_id, delta, reason, ref_type, ref_id, created_by)`.
Dinero en `numeric(10,2)` (MXN). Timestamps `timestamptz`.

## 10. API pública (para la web)
- `GET /api/public/services` · `GET /api/public/barbers`
- `GET /api/public/availability?service=&barber=&date=` → slots
- `POST /api/public/appointments` {service, barber|any, starts_at, name, phone, privacy_accepted} → {code, status}
- `GET /api/public/appointments/{code}` · `POST /api/public/appointments/{code}/cancel` (requiere últimos 4 dígitos del teléfono)
- Rate limit por IP, honeypot anti-spam, validación estricta, CORS restringido a `PUBLIC_WEB_ORIGIN`.

## 11. Calidad y entrega
- Tests en Go para lo que puede romper dinero/agenda: cálculo de slots, anti-empalme, corte de caja, comisiones, saldo de puntos, worker WhatsApp (cliente HTTP falso).
- `docker compose up` levanta todo en local; README de despliegue (VPS con Docker + Caddy para HTTPS, o Railway/Fly). Web en Netlify/Vercel/Cloudflare Pages.
- Backups: `pg_dump` diario vía cron en compose (documentado).
- Panel instalable como PWA (manifest + icono).

## 12. Decisiones mías (revisables)
- Carpeta actual = repo web; `../barberout` = repo sistema.
- Citas web autoconfirmadas (configurable).
- "Ventas en físico (monedas)" interpretado como efectivo con conteo por denominación en el corte.
- Rol extra "Encargado" para quien atiende caja sin ser dueño.
- Productos con inventario simple incluidos.
- Puntos default por tipo de contenido (editables).
- Dominios de ejemplo `totembarber.mx` / `app.totembarber.mx` hasta que se defina el real.

- **Movimientos de caja**: además de gastos, el corte registra *salidas de caja* (pago de comisiones/propinas a barberos, retiros del dueño) y *entradas* (cambio, fondo). Efectivo esperado = fondo + ventas efectivo + entradas − gastos de caja − salidas. Propinas pagadas con tarjeta pero entregadas en efectivo se registran como salida "propina" automáticamente sugerida.
- **Comisiones en utilidad**: el reporte muestra Ventas − Gastos − Comisiones generadas = Utilidad; el pago de comisiones es una salida de caja ligada al barbero (tabla `payouts`) para saber qué se debe a cada uno.
- **Sincronía web ↔ panel**: la web Astro, al compilarse, lee servicios, precios, horario y barberos de la API (`/api/public/*`), con archivos JSON de respaldo si la API no responde. Al guardar cambios en esos datos, el panel dispara un *deploy hook* (`WEB_DEPLOY_HOOK_URL` en `.env`) para recompilar la web. Así el JSON-LD y la página siempre coinciden con la agenda.
- **Hosting y archivos**: VPS con Docker (compose: postgres + barberout + Caddy HTTPS). Archivos subidos (tickets, evidencias, fotos de premios/barberos) en un volumen Docker `uploads/`, convertidos a WebP al subir, máx. 8 MB por imagen. Evidencia de contenido = link a la publicación (obligatorio) + captura opcional; no se suben videos. El backup diario incluye `pg_dump` + carpeta `uploads/`.
- **"Cualquier barbero"**: se asigna al barbero con menos citas ese día entre los que tienen el slot libre (empate → orden configurado).
- **Equipo inicial** (de Setmore): RAY, LEO (Barbero VIP, +8 años; tijera, servicio VIP, grecas y dibujos), PABLO (Barbero).

## 13. Lo que queda al constructor
Estructura interna de paquetes Go, estilo visual exacto (guiado por ui-ux-pro-max), librería de gráficas ligera, detalles de copy, orden de implementación.
