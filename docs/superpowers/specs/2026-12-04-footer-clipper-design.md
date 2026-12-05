# Pie: máquina que "rapa" el TÓTEM — diseño corto

**Por qué:** el "TÓTEM" gigante del pie es estático; el cliente quiere algo con más carácter y de barbería.

**Enfoques:** (1) las letras aparecen detrás de una máquina que cruza de izquierda a derecha — elegido; (2) letras con textura de pelo que la máquina deja lisas — descartado por el cliente ("me da asco").

**Diseño:**
- Máquina dibujada en SVG (hueso, carbón, oro; cuerpo, interruptor, cuchillas, cable), decorativa (`aria-hidden`).
- Al entrar el pie en pantalla (ScrollTrigger, `top 80%`), ~2 s: la máquina cruza el nombre y el `clip-path` del texto se abre a la par; vibra un poco. Se repite al volver a entrar desde arriba.
- Sin JS o con "reducir movimiento": el nombre completo visible y sin máquina.
- Se mantienen las medidas del pie (no se encima ni se sale, 360–1920 px).
