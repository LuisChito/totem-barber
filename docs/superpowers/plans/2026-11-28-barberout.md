# Barberout Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Sistema interno de Tótem Barber Studio: API pública de citas + panel por roles (agenda, ventas, gastos, corte de caja, comisiones, reportes, WhatsApp, puntos por contenido).

**Architecture:** Un binario Go (`net/http` stdlib) que sirve `/api/public/*` (JSON para la web Astro) y `/app/*` (HTML server-rendered con `html/template` + htmx). Lógica de negocio pura en paquetes sin BD (probada con tests unitarios); acceso a datos en `internal/store` con pgx; Postgres 16 en Docker.

**Tech Stack:** Go 1.26, pgx/v5, pressly/goose v3 (migraciones embebidas), golang.org/x/crypto/bcrypt, htmx 2 (servido desde `static/`), HugoSmits86/nativewebp (WebP puro Go), Docker Compose, Caddy.

**Spec:** `docs/superpowers/specs/2026-11-28-totem-barberout-design.md` (repo totem-barber). Copiar a `barberout/docs/spec.md` en Task 1.

## Global Constraints

- Ruta del repo: `C:\Users\lssal\OneDrive\Escritorio\LuisChito\clientes\barberout`, remoto `https://github.com/LuisChito/barberout`.
- Zona horaria de negocio: `America/Merida`. Toda hora mostrada/calculada se convierte a esa zona; BD guarda `timestamptz`.
- Dinero: `bigint` en centavos MXN en BD (columnas `*_cents`), `int64` en Go. *(Desviación deliberada de `numeric(10,2)` del spec: evita errores de redondeo; formato `$1,234.50` solo en plantillas.)*
- Roles exactos: `owner`, `manager`, `barber`.
- Estados de cita exactos: `confirmada`, `en_curso`, `completada`, `no_asistio`, `cancelada`.
- Métodos de pago exactos: `efectivo`, `tarjeta`, `transferencia`.
- Denominaciones exactas: billetes `1000,500,200,100,50,20`; monedas `20,10,5,2,1,0.50`.
- Slots cada 15 min; cancelación cliente hasta `BOOKING_CANCEL_HOURS` (default 2) antes.
- UI en español (es-MX), mobile-first, botones táctiles ≥ 44px, diseño guiado por skill `ui-ux-pro-max` (oscuro/premium, acento dorado del logo).
- Variables `.env` exactamente como §8 del spec, más `WEB_DEPLOY_HOOK_URL`, `UPLOADS_DIR=./uploads`, `HTTP_ADDR=:8080`.
- Tests de BD usan `TEST_DATABASE_URL`; si no está definida se hace `t.Skip`. Base de test: `docker compose -f docker-compose.test.yml up -d` (Postgres en puerto 55432).
- Commits pequeños, mensajes en inglés convencional (`feat:`, `test:`…), con trailer `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. **Hora de cierre/zona horaria:** servidor en UTC; un servicio de 60 min no debe ofrecerse a las 19:15 si cierra 20:00; un domingo cierra 17:00. → test `TestSlots_RespectsCloseAndTZ` (Task 4).
2. **Doble reserva simultánea:** dos POST al mismo barbero/hora → uno 201, otro 409 `slot_taken`. → test `TestCreateAppointment_ConcurrentConflict` (Task 5).
3. **Formatos de teléfono:** `999 123 4567`, `+52 1 999 123 4567`, `(999)123-4567`, `529991234567` → mismo cliente `+529991234567`; `12345` → error. → `TestNormalizeMX` (Task 5).
4. **Reserva forjada:** cliente manda martes, día con `time_off`, hora pasada o slot desalineado → 422 aunque la UI no lo ofrezca. → `TestCreateAppointment_RejectsUnavailable` (Task 5).
5. **Día cerrado:** venta/gasto/movimiento con fecha de un corte cerrado → error `day_closed`, salvo que el owner reabra. → `TestClosedDayBlocksWrites` (Task 9).

---

## File Structure

```
barberout/
  cmd/barberout/main.go            # wiring: config, db, migrate, seed, router, worker, server
  internal/config/config.go        # Config struct + Load()
  internal/db/db.go                # Open(ctx,url) (*pgxpool.Pool, error); Migrate(pool)
  internal/db/migrations/*.sql     # goose SQL, embebidas
  internal/db/seed.go              # Seed(ctx,pool,cfg) idempotente
  internal/money/money.go          # Format(cents) string, Parse("270.50") (int64,error)
  internal/phone/phone.go          # NormalizeMX
  internal/schedule/schedule.go    # OpenIntervals, Slots (puro)
  internal/booking/booking.go      # NewCode, reglas de cancelación (puro)
  internal/cash/cash.go            # CountedCents, ExpectedCents (puro)
  internal/commission/commission.go
  internal/points/points.go        # WeekStart, Progress (puro)
  internal/whatsapp/{text.go,manual.go,meta.go,worker.go}
  internal/store/*.go              # un archivo por dominio: users, catalog, appointments, sales, cash, points, notifications, reports
  internal/auth/{password.go,session.go,middleware.go,csrf.go,ratelimit.go}
  internal/api/public.go           # handlers /api/public/*
  internal/web/{router.go,render.go,*_handlers.go}
  internal/web/templates/**.html   # layout + páginas
  internal/web/static/{app.css,htmx.min.js,manifest.webmanifest,icon-*.png}
  internal/uploads/uploads.go      # Save(io.Reader) → webp path
  Dockerfile, docker-compose.yml, docker-compose.test.yml, Caddyfile, .env.example, README.md, scripts/backup.sh
```

---

### Task 1: Scaffold, config, BD y migraciones base

**Files:**
- Create: `go.mod` (module `github.com/LuisChito/barberout`), `cmd/barberout/main.go`, `internal/config/config.go`, `internal/db/db.go`, `internal/db/migrations/00001_init.sql`, `Dockerfile`, `docker-compose.yml`, `docker-compose.test.yml`, `.env.example`, `.gitignore`, `docs/spec.md`
- Test: `internal/config/config_test.go`, `internal/db/db_test.go`

**Interfaces:**
- Produces: `config.Load() (config.Config, error)` con campos `Env, BaseURL, PublicWebOrigin, DatabaseURL, SessionSecret, HTTPAddr, UploadsDir, Loc *time.Location, OwnerEmail, OwnerPassword, BookingAutoConfirm bool, BookingCancelHours int, WhatsApp WhatsAppConfig{Mode, PhoneNumberID, AccessToken, APIVersion, TemplateConfirm, TemplateReminder, Lang string; Offsets []time.Duration}, WebDeployHookURL string`.
- Produces: `db.Open(ctx, url) (*pgxpool.Pool, error)`, `db.Migrate(ctx, pool) error`.
- Produces: esquema completo de §9 del spec en `00001_init.sql` (todas las tablas de una vez, con `_cents`), incluyendo `CREATE EXTENSION btree_gist` y en `appointments`: `EXCLUDE USING gist (barber_id WITH =, tstzrange(starts_at, ends_at) WITH &&) WHERE (status <> 'cancelada')`. Tablas extra: `cash_movements(id, date, kind entrada|salida, concept, amount_cents, barber_id null, created_by)`, `payouts(id, barber_id, amount_cents, cash_movement_id, period_from, period_to)`, `settings(key text pk, value jsonb)`.

- [ ] **Step 1:** `git init`, remoto, `.gitignore` (`.env`, `uploads/`, `bin/`). Copiar spec a `docs/spec.md`.
- [ ] **Step 2: Test** `TestLoad_Defaults` (solo `DATABASE_URL` y `SESSION_SECRET` puestos → `HTTPAddr==":8080"`, `Loc.String()=="America/Merida"`, `WhatsApp.Mode=="manual"`, `Offsets=={24h,2h}`, `BookingCancelHours==2`); `TestLoad_MissingSecret` → error; `TestLoad_BadWhatsAppMode` (`"xyz"`) → error; `TestLoad_MetaRequiresToken` (mode meta sin token) → error.
- [ ] **Step 3:** Ejecutar `go test ./internal/config/...` → FAIL.
- [ ] **Step 4:** Implementar `Load()` leyendo `os.Getenv` (cargar `.env` con `github.com/joho/godotenv` si existe).
- [ ] **Step 5:** `go test ./internal/config/...` → PASS.
- [ ] **Step 6: Test** `TestMigrate_Applies` (con `TEST_DATABASE_URL`): Migrate dos veces sin error; tabla `appointments` existe.
- [ ] **Step 7:** Implementar `db.Open`/`db.Migrate` (goose con `embed.FS`, dialecto postgres vía `stdlib.OpenDBFromPool`). `docker-compose.test.yml` con `postgres:16-alpine` en 55432. Correr → PASS.
- [ ] **Step 8:** `main.go`: Load → Open → Migrate → `http.ListenAndServe` con `GET /healthz` → `ok`. `Dockerfile` multi-stage (golang:1.26-alpine → distroless/static, `CGO_ENABLED=0`). `docker-compose.yml`: `db` (volumen `pgdata`), `app` (volumen `uploads`, `env_file: .env`), `caddy`. Verificar `docker compose up -d --build` y `curl localhost:8080/healthz` → `ok`.
- [ ] **Step 9:** Commit `feat: scaffold barberout with config, db and migrations`.

### Task 2: Autenticación, sesiones, roles, CSRF, seed del dueño

**Files:**
- Create: `internal/auth/*.go`, `internal/store/users.go`, `internal/db/seed.go`, `internal/web/router.go`, `internal/web/render.go`, `internal/web/templates/layout.html`, `templates/login.html`, `templates/home.html`, `internal/web/static/app.css`, `static/htmx.min.js`
- Test: `internal/auth/auth_test.go`, `internal/web/auth_handlers_test.go`

**Interfaces:**
- Produces: `auth.Hash(pw string) (string, error)`, `auth.Check(hash, pw string) bool`.
- Produces: `auth.Sessions` con `Create(ctx, userID int64) (token string, err error)`, `Lookup(ctx, token) (store.User, error)`, `Delete(ctx, token)`; cookie `bo_session`, HttpOnly, Secure si `Env=="production"`, SameSite=Lax, 30 días. Token = 32 bytes aleatorios; en BD se guarda SHA-256.
- Produces: middleware `auth.RequireRole(roles ...string) func(http.Handler) http.Handler`; `auth.UserFrom(ctx) (store.User, bool)`.
- Produces: `auth.CSRF` — token por sesión, campo oculto `_csrf` y header `X-CSRF-Token` (htmx vía `hx-headers` en layout); POST sin token válido → 403.
- Produces: `auth.LoginLimiter` — 5 intentos fallidos por IP+email en 15 min → 429.
- Produces: `store.User{ID int64; Name, Email, Role string; Active bool; BarberID *int64}`; `web.Render(w, name string, data any)`; `web.New(deps web.Deps) http.Handler` con `Deps{Pool, Cfg, Sessions, ...}` (cada task siguiente añade sus campos).
- Rutas: `GET/POST /app/login`, `POST /app/logout`, `GET /app/` (inicio según rol). `/` redirige a `/app/`.

- [ ] **Step 1: Test** `TestHashCheck` (correcto true, incorrecto false); `TestLoginLimiter` (6º intento → bloqueado; tras 15 min simulados → libre).
- [ ] **Step 2:** FAIL → implementar → PASS.
- [ ] **Step 3: Test (BD)** `TestLoginFlow`: seed owner; POST `/app/login` credenciales buenas → 303 a `/app/` + cookie; `GET /app/` con cookie → 200; credenciales malas → 200 con mensaje "Correo o contraseña incorrectos"; `TestRequireRole`: barber pidiendo `/app/config` → 403; `TestCSRF`: POST sin `_csrf` → 403.
- [ ] **Step 4:** FAIL → implementar handlers, layout (nav inferior móvil con íconos: Hoy, Agenda, Caja, Puntos, Más) → PASS.
- [ ] **Step 5:** `Seed`: crea owner desde `OWNER_EMAIL/OWNER_PASSWORD` solo si no existe ningún owner.
- [ ] **Step 6:** Invocar skill `ui-ux-pro-max` para definir tokens (`app.css`: colores, tipografía, espaciado) antes de maquetar login/home. Verificar en navegador a 390px de ancho.
- [ ] **Step 7:** Commit `feat: auth with roles, sessions, csrf and login limiter`.

### Task 3: Catálogo — negocio, horario, servicios, barberos, usuarios

**Files:**
- Create: `internal/store/catalog.go`, `internal/web/config_handlers.go`, `templates/config/*.html`, `internal/uploads/uploads.go`
- Modify: `internal/db/seed.go`
- Test: `internal/store/catalog_test.go`, `internal/uploads/uploads_test.go`

**Interfaces:**
- Produces: `store.Service{ID; Name, Slug, Description string; DurationMin int; PriceCents int64; Active bool; Sort int}`, `store.Barber{ID; UserID *int64; DisplayName, Slug, Title, Bio, PhotoPath string; CommissionServiceBP, CommissionProductBP int /*basis points, 4000=40%*/; ShowOnWeb bool; Sort int}`, `store.WeeklyRange{Weekday time.Weekday; Start, End string /*"11:00"*/}`, `store.TimeOff{ID; BarberID *int64; StartsAt, EndsAt time.Time; Reason string}`.
- Produces: `catalog` funcs: `ListServices(ctx, onlyActive bool)`, `UpsertService`, `ListBarbers(ctx, onlyWeb bool)`, `UpsertBarber`, `BusinessHours(ctx) []WeeklyRange`, `SetBusinessHours`, `BarberHours(ctx, barberID)`, `SetBarberHours`, `ListTimeOff(ctx, from, to)`, `AddTimeOff`, `DeleteTimeOff`, `BarberServices(ctx, barberID) []int64` (vacío = todos).
- Produces: `uploads.SaveImage(dir string, r io.Reader, maxBytes int64) (relPath string, err error)` — decodifica jpeg/png/webp, redimensiona a máx 1600px lado largo, guarda `.webp`; > 8 MB → `ErrTooLarge`.
- Produces: `deployhook.Trigger(url string)` (POST asíncrono, no bloquea, log en error) — llamado tras guardar servicios/precios/horario/barberos.
- Seed (idempotente por slug): horario §3 del spec (dom 11–17; lun, mié–sáb 11–20; martes sin fila = cerrado); 5 servicios con duraciones y precios exactos del spec y descripciones de Setmore; barberos `ray`, `leo` (Title "Barbero VIP", bio "+8 años de experiencia. Especialidad: cortes a tijera, servicio completo VIP, grecas y dibujos"), `pablo` (Title "Barbero"), comisión default 4000 BP *(mi decisión, editable)*; tipos de contenido y categorías de gasto del spec.
- Panel (owner): `/app/config` con secciones Negocio, Horario, Servicios, Productos (Task 8), Barberos, Usuarios (crear usuario con rol y barbero ligado, reset de contraseña, desactivar).

- [ ] **Step 1: Test (BD)** `TestSeed_Idempotent` (dos veces → 5 servicios, 3 barberos, 6 filas de horario); `TestBusinessHours_TuesdayClosed`.
- [ ] **Step 2: Test** `TestSaveImage_ConvertsToWebP` (png 2000×1000 → archivo `.webp`, ancho 1600); `TestSaveImage_TooLarge`.
- [ ] **Step 3:** FAIL → implementar → PASS.
- [ ] **Step 4:** Handlers + plantillas de configuración; verificar en navegador que owner edita precio de "Corte de cabello" y se refleja.
- [ ] **Step 5:** Commit `feat: business catalog, config screens and webp uploads`.

### Task 4: Motor de disponibilidad (puro)

**Files:**
- Create: `internal/schedule/schedule.go`
- Test: `internal/schedule/schedule_test.go`

**Interfaces:**
- Produces: `schedule.Interval{Start, End time.Time}`.
- Produces: `schedule.OpenIntervals(date time.Time, loc *time.Location, business, barber []store.WeeklyRange, timeOff []schedule.Interval) []schedule.Interval` — intersección de horario de negocio y del barbero (si el barbero no tiene filas, usa el del negocio), menos time-off. `date` se interpreta como día local en `loc`.
- Produces: `schedule.Slots(open, busy []schedule.Interval, dur, step time.Duration, notBefore time.Time) []time.Time` — inicios alineados a `step` desde el inicio de cada intervalo abierto, donde `[s, s+dur)` cabe en un intervalo abierto, no se cruza con `busy`, y `s >= notBefore`.
- Lead time mínimo (`notBefore = now + 30min`) *(mi decisión)*.

- [ ] **Step 1: Tests:**
  - `TestSlots_RespectsCloseAndTZ`: domingo, loc Mérida, negocio 11:00–17:00, dur 60m → primer slot 11:00, último 16:00; lunes 11–20 dur 90m → último 18:30; no aparece 19:15.
  - `TestOpenIntervals_TuesdayEmpty`.
  - `TestSlots_SkipsBusy`: busy 13:00–14:00, dur 40m → no 12:30, 12:45, 13:00…13:45; sí 12:15 y 14:00.
  - `TestSlots_NotBefore`: now 15:07 → primer slot 15:45 (15:37 redondeado al siguiente múltiplo de 15).
  - `TestOpenIntervals_TimeOffSplits`: time-off 14–15 → dos intervalos.
  - `TestOpenIntervals_BarberNarrower`: barbero 14–20 en día 11–20 → 14–20.
- [ ] **Step 2:** FAIL → implementar → PASS.
- [ ] **Step 3:** Commit `feat: availability engine`.

### Task 5: Clientes, citas y reglas de reserva

**Files:**
- Create: `internal/phone/phone.go`, `internal/booking/booking.go`, `internal/store/appointments.go`, `internal/store/customers.go`
- Test: `internal/phone/phone_test.go`, `internal/booking/booking_test.go`, `internal/store/appointments_test.go`

**Interfaces:**
- Produces: `phone.NormalizeMX(raw string) (string, error)` → `"+52"+10 dígitos`; quita espacios, guiones, paréntesis, `+`, prefijo `52`, y `1` móvil antiguo tras `52`.
- Produces: `booking.NewCode() string` → `"TB-"` + 4 chars de `ABCDEFGHJKMNPQRSTUVWXYZ23456789`.
- Produces: `booking.CanCustomerCancel(startsAt, now time.Time, hours int, status string) bool` (solo `confirmada`).
- Produces: `booking.CanTransition(from, to string) bool` — permitido: confirmada→en_curso|cancelada|no_asistio|completada; en_curso→completada|cancelada; resto false.
- Produces: `store.Appointment{ID; Code string; CustomerID, BarberID, ServiceID int64; StartsAt, EndsAt time.Time; Status, Source, Notes, CancelledReason string}` + joins `CustomerName, CustomerPhone, BarberName, ServiceName`.
- Produces: `store.BookingService` con `Availability(ctx, serviceID int64, barberID *int64, date time.Time) (map[int64][]time.Time, error)` (por barbero) y `Create(ctx, store.NewAppointment{ServiceID; BarberID *int64 /*nil=cualquiera*/; StartsAt time.Time; Name, Phone, Notes, Source string}) (store.Appointment, error)`. Create re-valida contra `Availability` (slot debe estar en la lista), asigna "cualquiera" al barbero con menos citas no canceladas ese día (empate → `Sort`), upsert cliente por teléfono (actualiza nombre), inserta; si el EXCLUDE falla (SQLSTATE `23P01`) → `ErrSlotTaken`. Si slot no disponible → `ErrUnavailable`.
- Produces: `GetByCode`, `CancelByCode(ctx, code, last4 string, now)` (`ErrForbidden` si last4 no coincide, `ErrTooLate`), `SetStatus(ctx, id, to, by)`, `ListDay(ctx, date, barberID *int64)`, `ListRange`.
- Produces: `store.Customer{ID; Name, PhoneE164, Notes string; LastVisit *time.Time; Visits int; SpentCents int64}`, `ListCustomers(ctx, q string)`, `InactiveCustomers(ctx, since time.Duration)`.

- [ ] **Step 1: Test** `TestNormalizeMX` con los casos de Review Focus 3.
- [ ] **Step 2: Test** `TestNewCode_Format` (regex `^TB-[A-HJKMNP-Z2-9]{4}$`), `TestCanCustomerCancel` (3h antes true, 1h antes false con hours=2, cancelada false), `TestCanTransition`.
- [ ] **Step 3:** FAIL → implementar → PASS.
- [ ] **Step 4: Tests (BD):** `TestCreateAppointment_ConcurrentConflict` (2 goroutines mismo barbero/slot → exactamente un `ErrSlotTaken`); `TestCreateAppointment_RejectsUnavailable` (martes, time-off, pasado, 11:07 desalineado → `ErrUnavailable`); `TestCreateAppointment_AnyBarberLeastBusy`; `TestCreateAppointment_ReusesCustomerByPhone`; `TestCancelByCode_WrongLast4`.
- [ ] **Step 5:** FAIL → implementar → PASS.
- [ ] **Step 6:** Commit `feat: appointments, customers and booking rules`.

### Task 6: API pública para la web

**Files:**
- Create: `internal/api/public.go`, `internal/api/middleware.go`
- Modify: `internal/web/router.go` (montar `/api/public/`)
- Test: `internal/api/public_test.go`

**Interfaces:**
- Consumes: `store.BookingService`, catalog funcs.
- Produces (JSON, snake_case):
  - `GET /api/public/business` → `{name, phone, email, instagram, address, hours:[{weekday:0..6, open:"11:00", close:"17:00"}], rating:{value, count}}`
  - `GET /api/public/services` → `[{id, slug, name, description, duration_min, price_cents}]`
  - `GET /api/public/barbers` → `[{id, slug, name, title, bio, photo_url, service_ids:[]}]`
  - `GET /api/public/availability?service_id=&barber_id=(opcional)&date=YYYY-MM-DD` → `{date, slots:[{time:"2026-12-01T11:00:00-06:00", barber_ids:[..]}]}`
  - `POST /api/public/appointments` body `{service_id, barber_id|null, starts_at, name, phone, notes, privacy_accepted:true, website:""}` → 201 `{code, status, starts_at, barber, service}`; errores `{error:"slot_taken"|"unavailable"|"invalid_phone"|"validation"}` con 409/422/422/422. `website` no vacío (honeypot) → 201 falso sin guardar.
  - `GET /api/public/appointments/{code}` → `{code, status, starts_at, service, barber, customer_first_name, can_cancel}` (sin teléfono completo).
  - `POST /api/public/appointments/{code}/cancel` body `{last4}` → 200 / 403 / 409 `too_late`.
- CORS: solo `PUBLIC_WEB_ORIGIN` (y `http://localhost:4321` si `Env!="production"`). Rate limit por IP: 60 req/min GET, 10 POST/10min.
- Tras crear cita web: encolar notificación de confirmación (Task 11 implementa; aquí llamar `notify.OnBooked(ctx, appt)` vía interfaz `Notifier` con implementación no-op por defecto).

- [ ] **Step 1: Tests (BD, httptest):** `TestPublicServices`, `TestAvailability_Shape`, `TestCreate_Honeypot`, `TestCreate_InvalidPhone`, `TestCreate_Conflict409`, `TestGetByCode_HidesPhone`, `TestCORS_RejectsOtherOrigin`.
- [ ] **Step 2:** FAIL → implementar → PASS.
- [ ] **Step 3:** Commit `feat: public booking api`.

### Task 7: Agenda en el panel

**Files:**
- Create: `internal/web/agenda_handlers.go`, `templates/agenda/{today.html,week.html,new.html,detail.html}`
- Test: `internal/web/agenda_handlers_test.go`

**Interfaces:**
- Consumes: Task 5.
- Rutas: `GET /app/hoy` (barber ve solo lo suyo; owner/manager con filtro por barbero), `GET /app/agenda?semana=YYYY-MM-DD`, `GET/POST /app/citas/nueva` (walk-in: elegir servicio, barbero, hora libre — reutiliza `Availability` incluyendo "ahora mismo" si cabe; source=`panel`), `POST /app/citas/{id}/estado` (htmx swap de la tarjeta), `GET /app/citas/{id}`.
- Al pasar a `completada` → redirige a `/app/ventas/nueva?cita={id}` (Task 8).
- Barber solo puede cambiar estado de sus citas.

- [ ] **Step 1: Tests:** `TestToday_BarberSeesOnlyOwn`, `TestStatus_InvalidTransition400`, `TestStatus_BarberOtherBarber403`, `TestCompleteRedirectsToSale`.
- [ ] **Step 2:** FAIL → implementar → PASS. Verificar en navegador a 390px (tarjetas con hora grande, cliente, servicio, botones de estado).
- [ ] **Step 3:** Commit `feat: panel agenda`.

### Task 8: Ventas y productos

**Files:**
- Create: `internal/money/money.go`, `internal/store/sales.go`, `internal/web/sales_handlers.go`, `templates/ventas/{new.html,list.html}`, `templates/config/productos.html`
- Test: `internal/money/money_test.go`, `internal/store/sales_test.go`

**Interfaces:**
- Produces: `money.Format(int64) string` (`27050`→`"$270.50"`, `123450000`→`"$1,234,500.00"`), `money.Parse(string) (int64, error)` (`"270"`, `"270.5"`, `"$1,270.50"`).
- Produces: `store.Sale{ID; Date time.Time /*día local*/; BarberID int64; CustomerID, AppointmentID *int64; Items []SaleItem; Payments []SalePayment; TipCents, TotalCents int64; CreatedBy int64}`, `SaleItem{Kind "service"|"product"; RefID int64; Name string; Qty int; UnitPriceCents int64}`, `SalePayment{Method string; AmountCents int64}`.
- Produces: `CreateSale(ctx, s) (int64, error)` — en transacción: valida suma de pagos == total + propina (`ErrPaymentMismatch`), descuenta stock de productos (`ErrOutOfStock` si queda < 0), revisa día cerrado (`ErrDayClosed`, de Task 9 — en esta task crear la función `store.IsDayClosed(ctx, tx, date) (bool, error)` que consulta `cash_closures`).
- Produces: `ListSales(ctx, from, to time.Time, barberID *int64)`, `VoidSale(ctx, id, by)` (solo owner/manager; regresa stock).
- Produces: productos `ListProducts`, `UpsertProduct{ID; Name; PriceCents; Stock int; Active}`.
- UI de captura: grid de botones grandes con servicios (precio visible) y productos; propina con atajos ($0/$20/$50/otro); método de pago (pago mixto con "Dividir"); barber solo puede vender como sí mismo; precio editable solo owner/manager.

- [ ] **Step 1: Test** `TestFormat`, `TestParse` (incluye `"abc"` → error, `"-5"` → error).
- [ ] **Step 2: Tests (BD):** `TestCreateSale_PaymentMismatch`, `TestCreateSale_StockDecrements`, `TestCreateSale_OutOfStock`, `TestVoidSale_RestoresStock`.
- [ ] **Step 3:** FAIL → implementar → PASS. Verificar flujo cita completada → venta prellenada en ≤ 3 toques.
- [ ] **Step 4:** Commit `feat: sales and products`.

### Task 9: Gastos, movimientos de caja y corte del día

**Files:**
- Create: `internal/cash/cash.go`, `internal/store/cash.go`, `internal/web/cash_handlers.go`, `templates/caja/{index.html,gasto.html,movimiento.html,corte.html,resumen.txt}`
- Test: `internal/cash/cash_test.go`, `internal/store/cash_test.go`

**Interfaces:**
- Produces: `cash.Denoms map[string]int` con claves exactas de Global Constraints; `cash.CountedCents(d Denoms) (int64, error)` (clave desconocida o cantidad negativa → error); `cash.ExpectedInput{OpeningFloat, CashSales, CashIn, CashExpenses, CashOut int64}`; `cash.ExpectedCents(in) int64` = OpeningFloat + CashSales + CashIn − CashExpenses − CashOut. (CashSales incluye propinas pagadas en efectivo.)
- Produces: `store.Expense{ID; Date; CategoryID; AmountCents; Method; FromCashDrawer bool; Note; ReceiptPath}`, `CreateExpense`, `ListExpenses`; `CreateCashMovement{Date; Kind "entrada"|"salida"; Concept; AmountCents; BarberID *int64}`; `DaySummary(ctx, date) (store.DaySummary, error)` con `ByMethod map[string]int64, ByBarber []BarberDay{BarberID, Name, ServicesCents, ProductsCents, TipsCents, CommissionCents}, Expected cash.ExpectedInput, CardTipsCents int64`; `CloseDay(ctx, date, openingFloat int64, d cash.Denoms, by int64) (store.CashClosure, error)`; `ReopenDay(ctx, date, by)` (solo owner).
- Toda escritura de venta/gasto/movimiento con fecha cerrada → `ErrDayClosed`.
- UI `/app/caja`: resumen del día en vivo, botones "Gasto", "Entrada/Salida", "Pagar a barbero" (crea salida + `payouts`), sugerencia "Propinas con tarjeta a entregar: $X" (botón crea salida). `/app/caja/corte`: inputs numéricos por denominación con total en vivo (htmx), esperado vs contado, diferencia en verde/rojo; "Cerrar día"; "Compartir por WhatsApp" abre `wa.me/?text=` con `resumen.txt` renderizado.

- [ ] **Step 1: Tests:** `TestCountedCents` (`{"500":2,"0.50":3}` → 100150), `TestCountedCents_UnknownKey`, `TestExpectedCents`.
- [ ] **Step 2: Tests (BD):** `TestClosedDayBlocksWrites` (cerrar día → CreateSale/CreateExpense/CreateCashMovement con esa fecha → `ErrDayClosed`; tras `ReopenDay` → OK); `TestCloseDay_DifferenceComputed`; `TestCloseDay_Twice` → error `already_closed`.
- [ ] **Step 3:** FAIL → implementar → PASS.
- [ ] **Step 4:** Commit `feat: expenses, cash movements and daily closure`.

### Task 10: Comisiones y reportes

**Files:**
- Create: `internal/commission/commission.go`, `internal/store/reports.go`, `internal/web/reports_handlers.go`, `templates/reportes/*.html`
- Test: `internal/commission/commission_test.go`, `internal/store/reports_test.go`

**Interfaces:**
- Produces: `commission.Compute(serviceCents, productCents int64, serviceBP, productBP int) int64` (redondeo half-up al centavo). Propinas no entran.
- Produces: `store.Report(ctx, from, to time.Time) (store.ReportData, error)` con `SalesCents, ExpensesCents, CommissionsCents, ProfitCents (=Sales−Expenses−Commissions; Sales excluye propinas), ByBarber, TopServices []{Name, Count, Cents}, ByDay []{Date, SalesCents, ExpensesCents}, NoShows, Occupancy float64 (min agendados / min abiertos)`; `BarberBalance(ctx, barberID, from, to) (owedCents = comisiones+propinas − payouts)`.
- Rutas: `/app/reportes?desde=&hasta=` (owner; presets Hoy/Semana/Mes), `/app/reportes.csv` (ventas detalladas), `/app/mis-ganancias` (barber: sus comisiones, propinas, pagado, pendiente).
- Gráficas: barras SVG renderizadas en Go template (sin librería JS).

- [ ] **Step 1: Test** `TestCompute` (27000 servicios a 4000 BP → 10800; 15050 a 1000 → 1505; productos 9999 a 1500 → 1500).
- [ ] **Step 2: Test (BD)** `TestReport_ProfitFormula` (venta 39000 + propina 5000, gasto 10000, comisión 40% → profit 39000−10000−15600=13400); `TestBarberBalance_AfterPayout`.
- [ ] **Step 3:** FAIL → implementar → PASS.
- [ ] **Step 4:** Commit `feat: commissions and reports`.

### Task 11: WhatsApp (manual + Meta Cloud API + worker)

**Files:**
- Create: `internal/whatsapp/{text.go,manual.go,meta.go,worker.go}`, `internal/store/notifications.go`, `internal/web/reminders_handlers.go`, `templates/recordatorios.html`, `templates/clientes/{list.html,inactivos.html}`
- Test: `internal/whatsapp/*_test.go`, `internal/store/notifications_test.go`

**Interfaces:**
- Produces: `whatsapp.ReminderText(firstName, service, barber string, at time.Time, loc) string` → exactamente: `"Hola {firstName} 👋, te recordamos tu cita en Tótem Barber Studio: {service} con {barber} el {lunes 1 de diciembre} a las {11:00}. Si no puedes asistir, responde a este mensaje. ¡Te esperamos! 💈"`; `ConfirmText(...)` análogo con `"tu cita quedó agendada"` + link `{webURL}/cita?codigo={code}`.
- Produces: `whatsapp.ManualLink(phoneE164, text string) string` → `https://wa.me/52XXXXXXXXXX?text=<url-encoded>` (sin `+`).
- Produces: `whatsapp.Sender` interface `SendTemplate(ctx, toE164, template, lang string, params []string) (msgID string, err error)`; `whatsapp.Meta{BaseURL /*default https://graph.facebook.com*/, Version, PhoneNumberID, Token string; HTTP *http.Client}` implementándolo (`POST {BaseURL}/{Version}/{PhoneNumberID}/messages`, body `{"messaging_product":"whatsapp","to":"52…","type":"template","template":{"name":…,"language":{"code":…},"components":[{"type":"body","parameters":[{"type":"text","text":…}]}]}}`, header `Authorization: Bearer`). Parámetros de plantilla recordatorio: `[firstName, service, barber, fecha, hora]`; confirmación: `[firstName, service, barber, fecha, hora, code]`.
- Produces: `whatsapp.Due(now time.Time, appts []store.Appointment, offsets []time.Duration, sent map[string]bool) []Job{AppointmentID int64; Offset time.Duration}` — una cita confirmada con `starts_at - offset <= now < starts_at` y clave `"{id}:{offset}"` no enviada. (Cita agendada a menos de 24h → solo se manda lo que aún aplica, sin spam: si varios offsets vencidos a la vez, manda solo el menor.)
- Produces: `whatsapp.Worker{Store, Sender, Cfg}.Run(ctx)` — ticker 1 min si `Mode=="meta"`; registra en `notifications` (UNIQUE `appointment_id, kind, offset`) con status `sent|failed`, reintento máx 3 con backoff 1/5/15 min.
- Produces: implementación de `Notifier` de Task 6: en `meta` envía confirmación; en `manual` crea fila `pending` que aparece en `/app/recordatorios`.
- `/app/recordatorios` (owner/manager): pestañas "Confirmaciones", "Mañana", "Hoy"; cada fila con botón "Enviar por WhatsApp" (abre `ManualLink` en pestaña nueva y via htmx marca `sent`). En modo `meta` muestra el estado de cada envío.
- `/app/clientes`: búsqueda; `/app/clientes/inactivos` (30+ días) con botón WhatsApp "¡Te extrañamos!".
- README: sección "Activar WhatsApp Meta" con pasos y texto de las 2 plantillas en el formato de Meta (`{{1}}…{{5}}`).

- [ ] **Step 1: Tests:** `TestReminderText` (fecha en español, zona Mérida), `TestManualLink` (`+529991234567` → `https://wa.me/529991234567?text=Hola%20...`), `TestDue` (24h y 2h; cita creada 3h antes → solo 2h; cancelada → nada; ya enviada → nada).
- [ ] **Step 2: Test** `TestMeta_SendTemplate` con `httptest.Server`: verifica URL, header Bearer, JSON del body; respuesta `{"messages":[{"id":"wamid.X"}]}` → `"wamid.X"`; 401 → error con cuerpo.
- [ ] **Step 3: Test (BD)** `TestWorker_NoDuplicates` (dos ticks → un registro por cita/offset, Sender fake llamado una vez).
- [ ] **Step 4:** FAIL → implementar → PASS.
- [ ] **Step 5:** Commit `feat: whatsapp reminders with manual and meta modes`.

### Task 12: Puntos por contenido

**Files:**
- Create: `internal/points/points.go`, `internal/store/points.go`, `internal/web/points_handlers.go`, `templates/puntos/{index.html,subir.html,revisar.html,premios.html,config.html}`
- Test: `internal/points/points_test.go`, `internal/store/points_test.go`

**Interfaces:**
- Produces: `points.WeekStart(t time.Time, loc) time.Time` (lunes 00:00 local); `points.Progress(points, target int) int` (0–100, target 0 → 0); `points.Streak(weeks []bool /*más reciente primero*/) int`.
- Produces store: `ContentType{ID; Name; Points int; Active}`; `Submit(ctx, barberID, typeID int64, url, evidencePath, note string) (int64, error)` (url obligatorio, debe ser http/https); `Review(ctx, id int64, approve bool, reason string, by int64)` — aprobar inserta en `points_ledger` (+type.Points, `ref_type='submission'`) y, si con esa aprobación el barbero alcanza la meta de esa semana por primera vez, inserta bono (`ref_type='weekly_bonus'`, UNIQUE barber+week); `Balance(ctx, barberID) int`; `WeekPoints(ctx, barberID, weekStart) int`; `GoalFor(ctx, barberID, weekStart) (target, bonus int)` (prioridad: semana+barbero > semana global > default barbero > default global); `SetGoal`; `Leaderboard(ctx, weekStart) []{BarberID, Name, Points, Target}`; `Rewards` CRUD `{ID; Name; Description; PhotoPath; CostPoints int; Stock *int; Active}`; `RequestRedemption(ctx, barberID, rewardID)` — en transacción con `SELECT … FOR UPDATE` sobre el barbero: saldo < costo → `ErrInsufficientPoints`, stock 0 → `ErrOutOfStock`; inserta redemption `solicitado` y ledger −costo (reserva); `ResolveRedemption(ctx, id, status "aprobado"|"entregado"|"rechazado", by)` — rechazar devuelve puntos (+costo) y stock; `Adjust(ctx, barberID, delta int, reason string, by)` (owner, motivo obligatorio).
- UI barber `/app/puntos`: saldo, barra de meta semanal con %, racha 🔥, botón grande "Subí contenido", historial, catálogo de premios con "Canjear" (deshabilitado si no alcanza), tabla de posiciones. Si el catálogo está vacío: estado vacío "El dueño aún no agrega premios". UI owner/manager `/app/puntos/revisar`: cola de pendientes con link abrible, aprobar/rechazar (htmx). Owner `/app/puntos/config`: tipos y puntos, meta default y por barbero, bono; `/app/puntos/premios`: CRUD con foto (WebP).

- [ ] **Step 1: Tests:** `TestWeekStart` (domingo 23:30 Mérida → lunes anterior; lunes 00:00 → mismo día), `TestProgress` (30/100→30, 150/100→100, x/0→0), `TestStreak`.
- [ ] **Step 2: Tests (BD):** `TestApprove_AddsPointsAndBonusOnce` (meta 50, bono 20: aprobar 30, 30 → saldo 80; aprobar otro 30 → 110, sin segundo bono); `TestReject_NoPoints`; `TestRedemption_Insufficient`; `TestRedemption_ConcurrentOverspend` (saldo 100, dos canjes de 80 en paralelo → uno `ErrInsufficientPoints`); `TestRedemption_RejectRefunds`.
- [ ] **Step 3:** FAIL → implementar → PASS.
- [ ] **Step 4:** Commit `feat: content points, weekly goals and rewards`.

### Task 13: PWA, despliegue, backups y README

**Files:**
- Create: `internal/web/static/manifest.webmanifest`, `static/icon-192.png`, `static/icon-512.png`, `Caddyfile`, `scripts/backup.sh`, `README.md`
- Modify: `docker-compose.yml` (servicio `backup` con cron diario 03:00: `pg_dump` + tar de `uploads/`, retiene 14 días), `templates/layout.html` (manifest, theme-color)

- [ ] **Step 1:** Íconos a partir del logo de Setmore (descargado a `internal/web/static/`), manifest `name:"Barberout · Tótem"`, `start_url:"/app/"`, `display:"standalone"`.
- [ ] **Step 2:** `Caddyfile` con `{$APP_DOMAIN}` → `reverse_proxy app:8080`.
- [ ] **Step 3:** README: requisitos, `cp .env.example .env`, `docker compose up -d`, primer login, roles, cómo cambiar a `WHATSAPP_MODE=meta` (con plantillas), restaurar backup, deploy hook de la web.
- [ ] **Step 4:** Verificación final: `go vet ./... && go test ./...` (con BD de test arriba) → todo PASS; `docker compose up -d --build`; recorrido en navegador a 390px: login owner → crear usuario barber → reservar vía API (`curl`) → ver en Hoy → completar → venta → gasto → corte → subir contenido como barber → aprobar como owner → crear premio → canjear.
- [ ] **Step 5:** Commit `chore: pwa, deployment, backups and docs`.
