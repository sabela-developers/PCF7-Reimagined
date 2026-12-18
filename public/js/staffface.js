/* =========================================================================
   STAFFFACE — retratos fotográficos del cuerpo técnico y empleados
   (trasplante de las láminas generadas por el usuario, drop 2026-12-12).

   Las láminas se trocean con tools/db/slice_staff_portraits.py a
   public/media/staff/<lamina>/<nn>.webp (lienzo cuadrado transparente de
   256px). Este módulo decide QUÉ retrato le toca a cada empleado:

   - El reparto es DETERMINISTA por emp.id (ya persistido en el save): el
     mismo profesional enseña la misma cara siempre, en cualquier partida
     cargada, sin migración ni metadatos nuevos.
   - El género se lee del nombre de pila (la bolsa de nombres de staff.js
     tiene 10 femeninos conocidos) y el retrato sale del subconjunto
     etiquetado de la lámina — nunca una cara masculina para una Elena.
   - Todo empleado activo recibe una cara de las láminas aportadas. Si su
     rol aún no tiene una lámina específica, se usa el conjunto completo de
     retratos en lugar de volver al monigote vectorial.

   Mapa rol → lámina (decisión documentada del trasplante):
     secretario/director/dirección/administración → secretario (chaqueta)
     financiero y oficina comercial                → psicologo (casual de
                                                     oficina; la lámina se
                                                     llama así pero es la
                                                     bolsa de oficinistas)
     medico/fisioterapeuta/rehabilitador           → fisio (batas y scrubs)
     preparador                                    → forma (ropas de físico)
     porteros                                      → porteros (guantes)
     ojeadores de cualquier red y analista mercado → ojeador (chaqueta de
                                                     grada)
     cantera/inferiores/entrenador juvenil         → juveniles
     entrenador de pase                            → pase (su especialista
                                                     real desde F5.1)
     segundo/entrenador/analista                   → pase+tiro+remate
                                                     (técnico de campo en
                                                     chándal; las tres
                                                     láminas son la misma
                                                     bolsa de técnicos —
                                                     los especialistas por
                                                     demarcación de F5 ya
                                                     tienen cada uno la suya)
     cualquier otro rol                                  → conjunto completo
                                                         de retratos locales

   El etiquetado de género (fem) es VISUAL sobre las hojas de contacto
   numeradas de artifacts/media/staff-contact/ y vale para el orden de corte
   actual — si la herramienta cambia el orden, hay que reetiquetar.
   ========================================================================= */
(function () {
  /* n = retratos de la lámina; fem = índices femeninos etiquetados a ojo
     sobre las hojas de contacto numeradas (artifacts/media/staff-contact/)
     tras el corte final — verificados uno a uno los casos ambiguos. */
  const SHEETS = {
    secretario: { n: 30, fem: [1, 2, 5, 7, 9, 10, 12, 14, 16, 18, 20, 23, 24, 26, 27, 29] },
    ojeador:    { n: 30, fem: [1, 2, 4, 6, 8, 10, 13, 15, 17, 19, 21, 23, 24, 26, 29] },
    juveniles:  { n: 30, fem: [0, 2, 4, 7, 9, 11, 12, 14, 16, 18, 20, 22, 23, 25, 27, 29] },
    psicologo:  { n: 30, fem: [1, 3, 6, 9, 13, 15, 19, 21, 22, 23, 26, 27] },
    porteros:   { n: 30, fem: [1, 2, 4, 6, 8, 10, 12, 13, 16, 17, 20, 22, 24, 26, 28, 29] },
    pase:       { n: 30, fem: [1, 2, 4, 5, 8, 10, 13, 15, 17, 18, 20, 22, 23, 26, 28] },
    tiro:       { n: 30, fem: [1, 3, 4, 7, 8, 10, 11, 14, 16, 19, 20, 23, 25, 26, 29] },
    remate:     { n: 30, fem: [1, 2, 4, 5, 8, 9, 11, 14, 16, 18, 20, 21, 23, 24, 27, 29] },
    fisio:      { n: 30, fem: [1, 2, 4, 6, 8, 10, 11, 13, 14, 17, 18, 21, 23, 25, 27, 29] },
    forma:      { n: 30, fem: [1, 3, 5, 7, 9, 11, 13, 15, 17, 19, 21, 23, 25, 27, 29] },
  };

  const ROLE_SHEETS = {
    secretario: ['secretario'], director: ['secretario'], director_general: ['secretario'],
    administracion: ['secretario'],
    financiero: ['psicologo'], contable: ['psicologo'], comunicacion: ['psicologo'],
    prensa: ['psicologo'], marketing: ['psicologo'], comercial: ['psicologo'],
    medico: ['fisio'], fisioterapeuta: ['fisio'], rehabilitador: ['fisio'],
    preparador: ['forma'],
    porteros: ['porteros'],
    entrenador_pase: ['pase'],
    /* F5.2: el técnico defensivo retrata con las láminas de campo de tiro
       y remate — mismo banquillo de entrenamiento, otro plumero de caras
       para no clonar al técnico de pase. */
    entrenador_entradas: ['tiro', 'remate'],
    /* F5.3: el técnico de remate retrata con las láminas de remate y pase
       — la misma bolsa de técnicos de campo en otra permutación, para no
       clonar ni al técnico de pase (pase sola) ni al de entradas
       (tiro+remate). */
    entrenador_remate: ['remate', 'pase'],
    /* F5.4: el técnico de regate retrata con las láminas de pase y tiro
       — la misma bolsa de técnicos de campo en la permutación que queda,
       para no clonar ni al técnico de pase (pase sola) ni al de entradas
       (tiro+remate) ni al de remate (remate+pase). */
    entrenador_regate: ['pase', 'tiro'],
    /* F5.5: el técnico de tiro retrata con la lámina de tiro sola — la
       permutación simétrica de la del técnico de pase (pase sola) que
       quedaba libre: la bolsa la soporta (30 retratos con su etiquetado
       femenino propio) y no clona a nadie — entradas usa tiro+remate,
       remate remate+pase y regate pase+tiro. */
    entrenador_tiro: ['tiro'],
    /* F5.6: el psicólogo deportivo retrata con la lámina que lleva su
       nombre — casual de oficina, que es exactamente su look de consulta.
       La comparte con la bolsa de oficinistas (financiero y oficina
       comercial): son láminas de 30 caras y el reparto determinista por
       id hace que las colisiones sean raras y rotativas, jamás clones
       dentro de la misma plaza. */
    psicologo: ['psicologo'],
    /* F5.7: el asistente retrata con las dos bolsas de oficina juntas —
       chaqueta de dirección y casual de consulta. Es la figura transversal
       del club: vive entre el despacho del míster y la oficina, y la
       permutación cruzada no clona a nadie (secretario/dirección usan
       chaqueta sola; financiero/oficina comercial y psicólogo usan la
       casual sola). */
    asistente: ['secretario', 'psicologo'],
    ojeador: ['ojeador'], oj_nacional: ['ojeador'], oj_internacional: ['ojeador'],
    oj_juvenil: ['ojeador'], analista_mercado: ['ojeador'],
    cantera: ['juveniles'], coord_inferiores: ['juveniles'], entrenador_juvenil: ['juveniles'],
    segundo: ['pase', 'tiro', 'remate'], entrenador: ['pase', 'tiro', 'remate'],
    analista: ['pase', 'tiro', 'remate'],
  };

  /* Nombres de pila femeninos de la bolsa de staff.js (10 de 39). */
  const FEMENINOS = ['Elena', 'Carmen', 'Marta', 'Isabel', 'Lucia', 'Ana', 'Teresa', 'Rosa', 'Pilar', 'Silvia'];

  function esFemenino(name) {
    const first = String(name || '').split(' ')[0].normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    return FEMENINOS.indexOf(first) >= 0;
  }

  /* fnv-1a de bolsillo — estable entre sesiones y navegadores. */
  function hash(str) {
    let h = 0x811c9dc5;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = (h * 0x01000193) >>> 0;
    }
    return h >>> 0;
  }

  /* El espacio de retratos de un rol para un género: las láminas en orden,
     cada una con sus índices del género pedido — el femenino es el etiquetado
     visual y el masculino el resto. Red de seguridad: si un género quedara
     con menos de 4 caras en la lámina (etiquetado escaso o erróneo), entra
     la lámina entera antes que dejar al empleado sin retrato. */
  function espacio(sheets, fem) {
    const out = [];
    sheets.forEach(k => {
      const sh = SHEETS[k];
      if (!sh) return;
      const all = [];
      for (let i = 0; i < sh.n; i++) all.push(i);
      const fems = sh.fem.filter(i => i < sh.n);
      let idxs = fem ? fems : all.filter(i => fems.indexOf(i) < 0);
      if (idxs.length < 4) idxs = all;
      idxs.forEach(i => out.push(k + '/' + (i < 10 ? '0' : '') + i));
    });
    return out;
  }

  const DEFAULT_SHEETS = Object.keys(SHEETS);

  /* Ruta local estable para cualquier empleado activo. */
  function faceFor(emp) {
    if (!emp || !emp.name) return null;
    const role = String(emp.role || '');
    const sheets = ROLE_SHEETS[role] || DEFAULT_SHEETS;
    const pool = espacio(sheets, esFemenino(emp.name));
    if (!pool.length) return null;
    const pickIdx = hash(String(emp.id || role + ':' + emp.name)) % pool.length;
    return 'media/staff/' + pool[pickIdx] + '.webp';
  }

  window.STAFFFACE = {
    faceFor: faceFor,
    esFemenino: esFemenino,
    SHEETS: SHEETS,
    ROLE_SHEETS: ROLE_SHEETS,
    _hash: hash,
  };
})();
