/* mediaflag.js — fotos reales de estadio, ACTIVAS por defecto
   (factory F-24, 2026-12-28: respuesta 5 del usuario — «sí» a activarlas
   en Estadio y Base de datos).

   CONTRATO VIGENTE:
   - El script va enlazado en index.html y las dos superficies viven del
     renderer: la ficha de club de la Base de datos (database.js, por
     club_qid) y el recinto del manager (app.js mountStadiumPhoto, por
     team.id — que en los packs reales ES el club_qid).
   - Regla dura: con el flag apagado no cambia absolutamente nada — todas
     las vías de resolución devuelven null y queda el arte procedural.
   - Apagado manual (sin UI, deliberado): window.PCF_MEDIA_REAL = false
     antes de cargar, o localStorage['pcf7-media-real'] = '0' y recargar.
   - Las fotos viven en public/media/estadios/<slug>.webp (almacén
     patrimonial cosechado de Wikimedia Commons, gitignored) y el índice
     public/media/estadios/indice.json lo genera tools/db/
     export_stadium_index.py: por_club (club_qid -> slug, vía exacta),
     exacto (nombre crudo -> slug) y por_nombre (normalizado -> slug),
     todo podado a lo que existe en disco y sin ambigüedades (mejor hueco
     que foto equivocada). En La Liga 2000/01 el techo medido es 17/20
     clubes con foto — sin asset, arte procedural y no es un fallo.
   - Uso del renderer: const url = await PCFMediaFlag.resolver({
     cid, stadium }); si es null se pinta el arte actual (fallback siempre).

   API pública (window.PCFMediaFlag):
     activo()                          -> bool: ¿flag puesto?
     cargarIndice()                    -> Promise<índice|null> (cacheado)
     urlEstadio({cid, stadium})        -> Promise<ruta relativa|null>
     probar(url)                       -> Promise<bool> (carga real de la img)
     resolver({cid, stadium})          -> Promise<url|null> = urlEstadio+probar
     iniciar()/parar()                 -> potenciador pasivo (ver abajo)

   El potenciador pasivo (iniciar) observa el DOM y, cuando aparece la ficha
   de club de la Base de datos (.db-stadium-wrap), lee el nombre del estadio
   que la propia ficha muestra y sustituye el arte SVG por la foto real SI
   existe el fichero; ante cualquier fallo deja el arte intacto. Es un
   demo del mecanismo: la integración limpia corresponde al renderer, que
   conoce el club_qid sin parsear texto visible. */
(function () {
  'use strict';

  var indice = null;
  var cargaPromise = null;
  var observador = null;

  function activo() {
    if (window.PCF_MEDIA_REAL === false) return false;
    try { return window.localStorage.getItem('pcf7-media-real') !== '0'; } catch (e) { return true; }
  }

  /* Plegado carácter a carácter equivalente al norm() de harvest_stadiums.py
     (minúsculas, NFD sin marcas Mn U+0300-U+036F, CADA no alfanumérico ->
     un espacio, sin colapsar ni recortar). Las claves del índice se generaron
     en python con esa misma normalización y la búsqueda exige igualdad
     exacta — no vale una versión "parecida". Matiz: isalnum() de python
     incluye algún dígito unicode fuera de \p{N}; sin efecto práctico en
     nombres de estadio y la vía 'exacto' (cadena cruda) no pasa por aquí. */
  function norm(s) {
    return (s || '').toLowerCase().normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^\p{L}\p{N}]/gu, ' ');
  }

  function cargarIndice() {
    if (!activo()) return Promise.resolve(null);
    if (indice) return Promise.resolve(indice);
    if (cargaPromise) return cargaPromise;
    cargaPromise = fetch('media/estadios/indice.json')
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (idx) { indice = idx; return idx; })
      .catch(function () { return null; });
    return cargaPromise;
  }

  /* Resolución en cascada: club_qid (exacta) -> nombre crudo -> norm.
     Devuelve la ruta relativa 'media/estadios/<slug>.webp' o null.
     El índice ya viene podado a ficheros existentes, pero la cosecha sigue
     viva: si el índice es viejo y el fichero no está, probar() lo detecta. */
  function urlEstadio(opts) {
    if (!activo()) return Promise.resolve(null);
    opts = opts || {};
    return cargarIndice().then(function (idx) {
      if (!idx) return null;
      var slug = null;
      if (opts.cid && idx.por_club) slug = idx.por_club[opts.cid] || null;
      if (!slug && opts.stadium && idx.exacto) slug = idx.exacto[opts.stadium] || null;
      if (!slug && opts.stadium && idx.por_nombre) slug = idx.por_nombre[norm(opts.stadium)] || null;
      return slug ? 'media/estadios/' + slug + '.webp' : null;
    });
  }

  function probar(url) {
    return new Promise(function (resolve) {
      if (!url) return resolve(false);
      var img = new Image();
      img.onload = function () { resolve(true); };
      img.onerror = function () { resolve(false); };
      img.src = url;
    });
  }

  function resolver(opts) {
    return urlEstadio(opts).then(function (url) {
      if (!url) return null;
      return probar(url).then(function (ok) { return ok ? url : null; });
    });
  }

  /* --- potenciador pasivo: demo del mecanismo sobre la ficha de club --- */

  function pintarFoto(wrap) {
    if (!activo() || wrap.dataset.mediaflag || wrap.dataset.foto) return;
    wrap.dataset.mediaflag = '1';
    // El nombre del estadio visible en la propia ficha (primer campo de la
    // columna de datos del estadio). Si el renderer cambia el markup esto
    // simplemente no encuentra nada y no hace nada.
    var fields = wrap.parentElement && wrap.parentElement.querySelector('.db-stadium-fields .dbf__v');
    var stadium = fields ? fields.textContent.trim() : '';
    if (!stadium || stadium === '—') return;
    resolver({ stadium: stadium }).then(function (url) {
      if (!url || !activo()) return;
      var img = document.createElement('img');
      img.src = url;
      img.alt = stadium;
      img.className = 'db-stadium db-stadium--real';
      img.style.width = '100%';
      img.style.height = 'auto';
      img.style.borderRadius = 'inherit';
      var svg = wrap.querySelector('svg.db-stadium');
      if (svg) svg.replaceWith(img); else wrap.prepend(img);
    });
  }

  function barrer() {
    if (!activo()) return;
    var wraps = document.querySelectorAll('.db-stadium-wrap');
    for (var i = 0; i < wraps.length; i++) pintarFoto(wraps[i]);
  }

  function iniciar() {
    if (observador || !activo()) return;
    observador = new MutationObserver(function () { barrer(); });
    observador.observe(document.body, { childList: true, subtree: true });
    barrer();
  }

  function parar() {
    if (observador) { observador.disconnect(); observador = null; }
  }

  window.PCFMediaFlag = {
    activo: activo, cargarIndice: cargarIndice, urlEstadio: urlEstadio,
    probar: probar, resolver: resolver, iniciar: iniciar, parar: parar,
    _norm: norm
  };

  // Sin auto-arranque del observador pasivo: era la demo del mecanismo y
  // la integracion limpia del renderer (database.js, por club_qid) ya cubre
  // la ficha de club — los dos a la vez duplicaban la foto. iniciar() queda
  // disponible a mano para experimentos.
})();
