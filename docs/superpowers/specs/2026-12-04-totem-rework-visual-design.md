# Tótem Barber Studio — Rework visual de la web

Fecha: 2026-12-04 · Estado: borrador para aprobación · Rama base: `feat/v1`

## 1. Intención

La web actual funciona (agenda en línea, SEO, página de cita), pero **se ve hecha por IA**: fondo oscuro + dorado,
serif Cormorant + Montserrat, foto con degradado negro y frases genéricas ("donde cada corte se trabaja con calma").
Es el molde que sale de cualquier generador y no se distingue de nada.

Se quiere un rework **solo visual** que se sienta **callejero, con fuerza y estético**, propio de Tótem, a partir de
referencias reales de barberías premiadas que el dueño eligió. Éxito = el dueño ve la portada y dice "esto sí es Tótem",
y nadie la confunde con una plantilla.

## 2. Metas, no-metas, anti-metas

**Metas**
- Nuevo sistema visual (color, tipografía, fotos, movimiento) aplicado a **todas** las páginas: inicio, servicios,
  equipo, agendar, cita, 404 y aviso de privacidad.
- Portada con galería de fotos reales de Tótem en tono oscuro que pasan una tras otra.
- Usar las fotos reales del Instagram de Tótem (ya descargadas) en lugar de las capturas de reel actuales.
- Animaciones con GSAP (skills oficiales instaladas), siempre con alternativa para "reducir movimiento".

**No-metas**
- No cambia la lógica: flujo de agendar, API, página de cita, SEO/JSON-LD, sitemap y redirects se quedan como están.
- No se cambian textos legales ni datos del negocio.
- No hay video real en esta versión (la galería de fotos lo sustituye; ver §7).

**Anti-metas** (fracaso aunque "funcione")
- Que vuelva a verse genérico: nada de cintas de texto corriendo (marquee), secciones numeradas (01/02/03), etiquetas
  pequeñitas en mayúsculas encima de títulos, tarjetas con íconos en fila, degradados ni brillos.
- Que se rompa o se vuelva más difícil agendar.
- Que la portada pese tanto que tarde en cargar en celular (LCP malo) o que el contenido dependa de JavaScript para verse.

## 3. Restricciones

- Stack actual: **Astro 7**, CSS propio (sin Tailwind), fuentes con `@fontsource`, imágenes WebP generadas por
  `scripts/images.mjs` (el build falla si hay JPG/PNG fuera de `src/assets/raw/`).
- Las pruebas existentes deben seguir pasando: `vitest` (unitarias) y `playwright` (`e2e/booking.spec.ts`,
  `e2e/cita.spec.ts`). Los `id`, `name` y atributos `data-*` que usan `src/scripts/agendar.ts` y `cita.ts` y las
  pruebas no se renombran.
- Tema **oscuro en todo el sitio** (decisión del dueño).
- **Reseñas:** la calificación 5.0/18 viene de clientes que agendaron en línea y `reviews.json` son resúmenes. Nunca decir "en Google" ni presentarlas como citas textuales (en las maquetas decía "en Google": es incorrecto).
- Accesibilidad: contraste ≥ 4.5:1 en texto, foco visible, objetivos táctiles ≥ 44px, `prefers-reduced-motion` respetado.

## 4. Referencias y cómo se llegó aquí

Proceso (visor visual, 4 rondas):
1. Barberías mexicanas top (Barbería Capital, Bardo's; Scalper/Royal/Bravos sin sitio): webs débiles → **se descartan como referencia**; en México nadie tiene una web buena, es la oportunidad.
2. Ronda editorial (Bodoni, B/N): "muy seria". De ahí se quedó: **tipografía póster (Anton)** y **paleta con oro protagonista**.
3. Ronda calle/color (taste-skill): gustaron "el nombre como monumento" y "el póster fijo", pero no convencieron.
4. Barberías de Awwwards: el dueño eligió **Freshcut** (bloques de color sólido + tipografía enorme), **Rendezvous**
   (secciones enteras de un color), **Balls Barbershop** (oscuro, fotos de cerca, un solo acento) y **Premium Barber Shop**
   (fondo en movimiento, reseñas de Google a la vista, agendar + llamar).
5. Portada final elegida: **V2-B** — galería oscura a pantalla completa + titular grande, sin logo al centro y sin partir el nombre.

Maquetas de referencia (no son código de producción): `.superpowers/brainstorm/1261-1796406918/content/`
(`portada-final.html`, `pagina-v3.html`).

## 5. Enfoques considerados

| Enfoque | Qué es | Resultado |
|---|---|---|
| A. Revista / editorial | Bodoni, fotos B/N, mucho aire | Rechazado: "muy serio" |
| B. Concreto / taller | Brutalista, retícula visible | No elegido en la primera ronda |
| C. Yucateco contemporáneo | Fondo claro, mosaicos | Descartado: el dueño quiere oscuro |
| **D. Calle oscura con bloques de oro** | Anton, fotos a color oscurecidas, secciones de color sólido (oro / carbón / tinto) | **Elegido** (mezcla de Freshcut + Rendezvous + Balls + Premium) |

## 6. Sistema visual (decidido)

**Color** (tokens CSS; se reemplazan los actuales de `src/styles/global.css`)
| Token | Valor | Uso |
|---|---|---|
| `--carbon` | `#0d0c0b` | Fondo general |
| `--carbon-2` | `#171513` | Superficies (un escalón de tono, no líneas) |
| `--oro` | `#d4a72c` | Botón principal, secciones enteras (precios, cierre) |
| `--oro-claro` | `#f0c64a` | Texto en oro sobre oscuro (titular, calificación, precios destacados) |
| `--tinto` | `#5a1a14` | Segundo color de bloque (sección Equipo) |
| `--hueso` | `#f1ebdf` | Texto principal |
Texto corrido siempre en `--hueso` (sobre oscuro) o `--carbon` (sobre oro); gris solo para notas secundarias.

**Tipografía**
- Títulos: **Anton** (condensada, mayúsculas), interlineado 0.85–0.95, tracking ligeramente negativo.
- Texto: **Inter Tight** 16–18px, interlineado 1.5.
- Se quitan Cormorant Garamond y Montserrat. Ambas nuevas vía `@fontsource` (`@fontsource/anton`, `@fontsource-variable/inter-tight`).
- Escala corta: titular gigante, títulos de sección grandes, texto. Máximo ~5 tamaños.

**Fotos**
- Fuente: `src/assets/raw/instagram/` (18 fotos elegidas del Instagram de Tótem, ya en el proyecto) + la foto actual de portada.
- Tratamiento uniforme: a color, con tono cálido y contraste (`contrast ~1.1, sepia ~0.1`); en la portada además oscurecidas (`brightness ~0.6`).
- Esquinas rectas. Sin collage de miniaturas.
- Se procesan con `scripts/images.mjs` (hay que agregar la carpeta y sus textos alternativos a `ALTS`).

**Componentes**
- Botones planos, esquinas rectas: principal en oro con texto carbón; secundario con borde hueso.
- Barra de navegación simple: logo chico + "TÓTEM", 4 enlaces, botón "Agendar". Sin vidrio/blur.
- Sin sombras en reposo, sin degradados (salvo un velo plano oscuro sobre fotos para legibilidad), sin líneas finas divisorias.

**Movimiento (GSAP + ScrollTrigger, desde npm)**
- Portada: galería que pasa de foto en foto (fundido ~1.2s, cada foto ~5s, acercamiento lento), barritas de progreso y pie de foto.
- Entrada por sección: título → texto → imagen, escalonado 60–90ms, sube 16–32px con opacidad, una sola vez.
- Retroalimentación en botones/enlaces (hover, foco, presionar).
- Todo con `gsap.matchMedia()`; con `prefers-reduced-motion` se muestra el estado final sin desplazamiento y la galería queda en la primera foto.
- El contenido es visible sin JavaScript (las animaciones solo se aplican si el script corre).

## 7. Páginas

### Inicio (`src/pages/index.astro`)
1. **Portada (V2-B)**: galería a pantalla completa de 5 fotos oscuras (inicial: 43 máquina, 33 humo, 29 toalla/vapor,
   44 barbero, 27 textura) · calificación "5.0 ★★★★★ · 18 reseñas" (sin decir "Google": ver §3) · titular **"FADE Y NAVAJA / EN MONTEJO"**
   (segunda línea en oro) · botones "Agenda tu corte" (→ `/agendar`) y "WhatsApp". La primera foto se carga con
   prioridad (LCP); las demás en diferido.
2. **Precios** — bloque de oro completo con título grande "Precios fijos, sin sorpresas" y la lista real de
   `services.json` (nombre, precio, duración, qué incluye); "Tótem Plus" destacado en bloque carbón.
3. **"En cada visita"** (toalla caliente, ozono, mascarilla negra, bebida) — se integra a Precios o a una foto de detalle; sin tarjetas con íconos.
4. **Trabajos** — "Salido de la silla": fotos de distintos tamaños, una enmarcada en oro; enlace a Instagram.
5. **Equipo** — bloque tinto, "Elige a tu barbero", Ray / Leo / Pablo con bio. Retratos **pendientes** (ver §9).
6. **Reseñas** — "5.0" gigante en oro + 2–3 reseñas de `reviews.json`, presentadas como resumen (igual que hoy), no como cita textual.
7. **Ubicación y FAQ** — se conservan los datos y el contenido actual con el nuevo estilo (FAQ con preguntas grandes).
8. **Cierre** — bloque de oro "Tu silla te espera en Montejo" + botón agendar.
9. **Pie** — columnas (dónde, horario, contacto) y "TÓTEM" a todo lo ancho.

### Resto de páginas
Mismo sistema, sin rediseñar la lógica: **servicios** (lista grande de precios como la del inicio), **equipo**
(tarjetas grandes sobre tinto), **agendar** y **cita** (formularios con el estilo nuevo: campos con etiqueta visible,
pasos claros, botones planos), **404** y **aviso de privacidad** (tipografía y colores nuevos).
`Header`, `Footer`, `CtaBar` (barra fija en celular) se rehacen con el nuevo estilo.

## 8. Lo que queda al constructor
- La composición exacta en celular de cada sección (debe ser una composición propia, no la de escritorio encogida).
- Qué foto va en cada hueco de Trabajos/Precios dentro de las 18 disponibles.
- Si "En cada visita" vive dentro de Precios o como franja con foto de detalle (siempre sin tarjetas con íconos).
- Cómo cargar GSAP sin penalizar (import dinámico en el cliente).

## 9. Pendientes del cliente
- **Retratos de Ray, Leo y Pablo** (mensaje de WhatsApp ya redactado). Mientras tanto, la sección Equipo usa una
  foto de cada barbero trabajando si se identifica, o un bloque sólido con su nombre; nunca una foto de otra persona.
- Confirmar qué barbero aparece en las fotos de Instagram, para los pies de foto.
- Opcional a futuro: video corto del local para reemplazar la galería.
