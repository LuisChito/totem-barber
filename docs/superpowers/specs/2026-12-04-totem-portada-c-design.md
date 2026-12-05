# Tótem — Portada "Tótem de fotos" (opción C) — diseño corto

**Fecha:** 2026-12-04 · **Aprobado por el cliente:** sí ("sí, dale")
**Contexto:** sigue a `2026-12-04-totem-rework-visual-design.md`. Al ver el inicio construido, el cliente sintió la portada genérica y "muy IA": "5.0 de 5 · 18 reseñas / Fade y navaja en Montejo" no dice qué es ni quién es, y no causa "wow" al entrar.

## Intención
Que al entrar se entienda en un segundo que es **la barbería Tótem** (nombre al frente + "barbería en Mérida") y que impacte, mostrando muchos cortes reales a la vez.

## Enfoques considerados (maqueta `.superpowers/brainstorm/.../portadas-v3.html`)
- **A. El nombre como ventana:** fotos visibles a través de las letras de "TÓTEM". Impactante, pero las letras se pierden en zonas oscuras de la foto.
- **B. Bloque de oro + foto:** nombre y precios en medio bloque de oro. Muy claro, menos "wow".
- **C. Tótem de fotos (elegida):** nombre grande a la izquierda y tres columnas de fotos de cortes que se desplazan despacio (arriba / abajo / arriba), apiladas como el tótem del logo. El cliente: "me gusta esa galería de fotos".

## Diseño
- **Escritorio:** a la izquierda, h1 "Tótem" (Anton, enorme, hueso) con "Barber Studio" debajo en oro claro; luego la frase "Barbería en Francisco de Montejo, Mérida. Fade, barba a navaja, toalla caliente y una bebida mientras esperas.", los botones "Agenda tu corte" (/agendar) y "WhatsApp", y las 5 estrellas. A la derecha, tres columnas de fotos de Instagram (aprox. 52% del ancho) bajo la barra del menú; algunas fotos de la columna central van enmarcadas en oro.
- **Celular:** el texto va encima y las columnas quedan detrás, oscurecidas, para que se lea.
- **Calificación:** solo ★★★★★ (texto para lectores de pantalla: "Calificación 5 de 5"). **No se muestra "18 reseñas"** en la portada ni en la sección de reseñas (allí queda el 5.0 grande + estrellas). El JSON-LD conserva `reviewCount` para buscadores.
- **Movimiento:** desplazamiento continuo y lento (40–52 s por vuelta) con GSAP. Con "reducir movimiento", las columnas quedan quietas. Sin JS, las fotos se ven igual, quietas. Se pausa cuando la pestaña no está visible.
- **Rendimiento:** las primeras fotos visibles de cada columna cargan sin `lazy` (la primera con prioridad alta); el resto en diferido. Las fotos duplicadas para el bucle son `aria-hidden` con `alt=""`.
- **Se elimina:** la galería que cambia de foto (`hero-slideshow.ts`), la leyenda y las barras de progreso.
- **Pie:** el "TÓTEM" gigante se salía **hacia arriba** (interlineado .78 → las letras suben hasta 157 px fuera de su caja y se enciman con las columnas). Se corrige el interlineado y el espacio para que nunca se encime ni se salga a los lados, a ningún ancho.

## Sin cambios
Barra superior, precios, trabajos, equipo, ubicación, preguntas, cierre, páginas internas, lógica de agendar y SEO.

## Restricciones
Las mismas del rework: sin degradados ni sombras, contraste ≥ 4.5:1, foco visible, objetivos táctiles ≥ 44 px, sin scroll horizontal, contenido visible sin JS, imágenes WebP.

## Queda al constructor
Qué fotos van en cada columna (mezclar cortes, ritual y local, sin repetir vecinas), el oscurecido exacto en celular y el tamaño fino de la tipografía, siempre que el h1 quede en máximo dos líneas.
