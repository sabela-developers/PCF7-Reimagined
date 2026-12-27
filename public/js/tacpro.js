/* GENERADO por tools/visual/regen-tacpro.mjs desde public/tacpro.html — no editar a mano.
   La pizarra PRO montable: PCF.tacpro.mount(root) — root es el shadowRoot
   del host en el manager ([data-tacpro]) o document en el standalone. */
window.PCF = window.PCF || {};
PCF.tacpro = (() => {
  /* teardown: desata los listeners globales (document/window con {signal})
     y el ResizeObserver del host al remontar — sin él cada montaje fugaría
     listeners vivos al documento padre */
  let teardown = null;
  let hostObserver = null;
  const MARKUP = `  <div class="app-shell">
    <!-- TOP BAR -->
    <header class="top-bar">
      <div class="brand-group">
        <span class="brand-badge">PCF7 PRO</span>
        <div>
          <div class="brand-title">Laboratorio Táctico y Simulador de Jugadas</div>
          <div class="brand-sub" id="lbl-system-name">Sistema: 4-4-2 Clásico · R. Oviedo</div>
          <div class="brand-sub" id="hdr-matchline"></div>
        </div>
      </div>

      <div class="kpi-strip">
        <div class="kpi-chip kpi-chip--primary">
          <span class="kpi-label">Media del once</span>
          <strong id="kpi-avg">77</strong>
        </div>
        <div class="kpi-chip kpi-chip--energy">
          <div class="kpi-chip__head">
            <span class="kpi-label">Energía media</span>
            <strong id="kpi-energy">95%</strong>
          </div>
          <div class="kpi-meter" id="kpi-energy-meter" role="progressbar" aria-label="Energía media del once" aria-valuemin="0" aria-valuemax="100" aria-valuenow="95">
            <i id="kpi-energy-fill"></i>
          </div>
        </div>
        <div class="kpi-chip kpi-chip--lines">
          <span class="kpi-label">Media por demarcación</span>
          <div class="kpi-lines" id="kpi-lines">
            <span class="kpi-line z-POR"><i>POR</i><b data-kpi-dem="POR">75</b></span>
            <span class="kpi-line z-DEF"><i>DEF</i><b data-kpi-dem="DEF">76</b></span>
            <span class="kpi-line z-MED"><i>MED</i><b data-kpi-dem="MED">78</b></span>
            <span class="kpi-line z-DEL"><i>DEL</i><b data-kpi-dem="DEL">78</b></span>
          </div>
        </div>
      </div>

      <div class="top-actions">
        <div class="manager-plan-switch" id="manager-plan-switch" aria-label="Planes tácticos"
          title="Pulsa Plan A, Plan B o Plan C para elegir cuál usar. Cada uno guarda su propia táctica.">
          <span>PLAN</span>
          <button type="button" data-manager-plan="0" class="is-on" aria-pressed="true" aria-label="Activar Plan A">Plan A</button>
          <button type="button" data-manager-plan="1" aria-pressed="false" aria-label="Activar Plan B">Plan B</button>
          <button type="button" data-manager-plan="2" aria-pressed="false" aria-label="Activar Plan C">Plan C</button>
        </div>
        <button class="btn-top" id="btn-position-training" type="button"
          aria-label="Entrenar una demarcación para hacerla principal"
          title="El entrenamiento puede convertir una demarcación secundaria en principal">Entrenar posición</button>
        <button class="btn-top gold" id="btn-open-predef">Tácticas Predef. (11)</button>
        <button class="btn-top" id="btn-open-saved"><svg viewBox="0 0 24 24" width="13" height="13" aria-hidden="true" style="vertical-align:-2px;margin-right:5px"><path fill="currentColor" d="M3 3h14l4 4v14H3V3zm2 2v14h14V8.4L16.6 6H15v6H8V6H5zm5 1v4h4V6h-4zm-3 9h10v4H7v-4z"/></svg>Grabar Táctica</button>
      </div>
    </header>

    <!-- MAIN 3-COLUMN WORKSPACE -->
    <main class="main-grid">
      <!-- LEFT PANEL: TITULARES -->
      <section class="panel">
        <div class="panel-head">
          <h2>Once titular</h2>
          <div class="mode-switch">
            <button class="mode-btn active" id="btn-mode-param">PARÁM.</button>
            <button class="mode-btn" id="btn-mode-calif">CALIF.</button>
          </div>
        </div>
        <div class="squad-list">
          <table class="tbl squad-table">
            <colgroup>
            <col style="width:28px" />
            <col />
            <col style="width:60px" />
            <col style="width:24px" />
            <col style="width:30px" />
            <col style="width:30px" />
            <col style="width:30px" />
            <col style="width:30px" />
            <col style="width:30px" />
            <col style="width:30px" />
            </colgroup>
            <thead>
              <tr>
                <th>Nº</th><th>Titulares</th><th>DEM</th><th title="Edad">ED</th>
                <th id="th-attr-0" title="Media del jugador">MED</th>
                <th id="th-attr-1" title="Velocidad">VEL</th>
                <th id="th-attr-2" title="Resistencia">RES</th>
                <th id="th-attr-3" title="Defensa">DEF</th>
                <th id="th-attr-4" title="Pase">PAS</th>
                <th id="th-attr-5" title="Regate">REG</th>
              </tr>
            </thead>
            <tbody id="squad-list"></tbody>
          </table>
          <section class="assistant-card" id="assistant-card" aria-label="Abrir conversación con el segundo entrenador" role="button" tabindex="0" aria-haspopup="dialog" aria-controls="modal-analyst" hidden>
            <div class="assistant-photo-wrap">
              <img id="assistant-photo" alt="" />
            </div>
            <div class="assistant-content">
              <div class="assistant-eyebrow">
                <span>SEGUNDO ENTRENADOR</span>
                <span class="assistant-open-hint">ASESOR TÁCTICO</span>
              </div>
              <div class="assistant-name" id="assistant-name">Vacante</div>
              <div class="assistant-specialty" id="assistant-specialty">Segundo entrenador</div>
              <div class="assistant-level-row">
                <span>NIVEL</span>
                <div class="assistant-level-track" aria-hidden="true"><i id="assistant-level-fill"></i></div>
                <b id="assistant-level-value">0 / 5</b>
              </div>
              <div class="assistant-effects">
                <div><span>FUERZA BASE</span><strong id="assistant-strength">—</strong><small>ajuste por nivel</small></div>
              </div>
              <div class="assistant-signal" id="assistant-signal" data-severity="clear">
                <strong id="assistant-alert-count">—</strong>
                <span id="assistant-alert-text">Revisando el once y el plan…</span>
              </div>
              <div class="assistant-open-cta">
                <span>ABRIR ASESORÍA · ÓRDENES Y JUGADAS</span>
                <span aria-hidden="true">→</span>
              </div>
            </div>
          </section>
        </div>
      </section>

      <!-- CENTER PANEL: PITCH & PLAY SIMULATOR -->
      <section class="panel">
        <div class="panel-head">
          <h2>Pizarra Táctica Interactiva</h2>
          <div class="mode-switch">
            <button class="mode-btn active" data-phase="attack">Ataque</button>
            <button class="mode-btn" data-phase="defense">Defensa</button>
            <button class="mode-btn" data-phase="dual">Dual</button>
          </div>
        </div>

        <div class="center-body">
          <div class="toolbar-row">
            <div class="tool-group" id="tool-group">
              <button class="tool-btn active" data-tool="move">Mover Ficha</button>
              <button class="tool-btn" data-tool="run">+ Desmarque</button>
              <button class="tool-btn" data-tool="pass">+ Pase / Tiro</button>
              <button class="tool-btn" data-tool="back">+ Repliegue</button>
              <button class="tool-btn" data-tool="mark">+ Marcaje</button>
              <button class="tool-btn" data-tool="trap">+ Zona Presión</button>
            </div>

            <div class="tool-group">
              <button class="tool-btn" id="btn-heat-off">Calor Ataque</button>
              <button class="tool-btn" id="btn-heat-def">Calor Defensa</button>
              <button class="tool-btn active" id="btn-zones">Áreas</button>
            </div>

            <div class="tool-group">
              <button class="tool-btn" id="btn-undo-pitch">↶ Deshacer</button>
              <button class="tool-btn" id="btn-clear-draw">✕ Limpiar</button>
            </div>
          </div>

          <div class="guide-banner">
            <span id="guide-text">Haz clic en cualquier ficha para ver y estirar/contraer su área de influencia o arrastrarla.</span>
            <span id="play-count-badge" style="color:var(--gold); font-weight:800;">0 pasos ensayados</span>
          </div>

          <div class="pitch-stage-wrap">
            <div class="pitch-field" id="pitch-field">
              <div class="pitch-line-mid"></div>
              <div class="pitch-circle-mid"></div>
              <div class="pitch-box-l"></div>
              <div class="pitch-box-r"></div>
              <div class="pitch-6y-l"></div>
              <div class="pitch-6y-r"></div>
              <canvas class="heatmap-canvas" id="heatmap-canvas"></canvas>
              <div class="pressure-line-bar" id="pressure-line-bar" style="left:50%;">
                <div class="pressure-tag" id="pressure-tag">Línea Presión: 50%</div>
              </div>
              <svg class="tactic-svg" id="tactic-svg" viewBox="0 0 100 100" preserveAspectRatio="none"></svg>
              <div class="sim-banner" id="sim-banner">SIMULANDO JUGADA...</div>
              <div class="sim-ball" id="sim-ball"></div>
            </div>
          </div>

          <div class="bottom-pitch-bar">
            <div class="pressure-slider-box">
              <label>
                <span>Línea de Presión Proporcional</span>
                <span id="lbl-press-val">50% (Bloque Medio)</span>
              </label>
              <input type="range" id="rng-pressure" min="20" max="80" value="50" />
            </div>

      <div class="sim-controls-row">
              <button class="btn-sim play icon-only" id="btn-sim-run" type="button" aria-label="Simular jugada" title="Simular jugada">
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13L19 12 8 5.5Z" fill="currentColor"/></svg>
              </button>
              <button class="btn-sim spd" id="btn-sim-spd">1x</button>
              <button class="btn-sim stop icon-only" id="btn-sim-stop" type="button" aria-label="Parar simulación" title="Parar simulación">
                <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6.5" y="6.5" width="11" height="11" rx="1.5" fill="currentColor"/></svg>
              </button>
            </div>
          </div>
        </div>
      </section>

      <!-- RIGHT PANEL: PRO COMMAND PANEL -->
      <section class="panel">
        <div class="cmd-tabs" id="cmd-tabs">
          <button class="ctab active" data-tab="player">Jugador</button>
          <button class="ctab" data-tab="team">Equipo</button>
          <button class="ctab" data-tab="plays">Jugadas</button>
        </div>

        <div class="cmd-body">
          <!-- TAB 1: PLAYER PROFILE & INFLUENCE AREA -->
          <div class="cpane active" id="tab-player">
            <div class="player-hero-card">
              <div class="player-avatar-wrap">
                <img id="hero-avatar" src="" alt="Jugador" />
                <span class="avatar-dorsal-tag" id="hero-num">#9</span>
              </div>
              <div>
                <div class="player-meta-top">
                  <div>
                    <div id="hero-name" style="font-size:14px; font-weight:800; color:#fff;">Dely Valdés</div>
                    <div id="hero-role" style="font-size:10.5px; color:var(--cyan); font-weight:700;">DEL · DELANTERO CENTRO</div>
                  </div>
                  <span class="flag-badge" id="hero-flag" aria-label="Nacionalidad"></span>
                </div>
                <div class="mini-stat-pills">
                  <div class="m-stat"><small>MED</small><strong id="h-me">78</strong></div>
                  <div class="m-stat"><small>VE</small><strong id="h-ve">78</strong></div>
                  <div class="m-stat"><small>CA</small><strong id="h-ca">78</strong></div>
                  <div class="m-stat"><small>EN</small><strong id="h-en">99</strong></div>
                </div>
              </div>
            </div>

            <div class="setting-card role-select-card">
              <div class="role-head"><span>Rol táctico del motor</span><select class="sel-dark" id="sel-pro-role" aria-label="Rol táctico del motor"></select></div>
              <div id="role-desc" class="role-desc"></div>
            </div>

            <div class="setting-card">
              <label><span>Área Ofensiva (Ancho × Alto)</span><span id="lbl-off-area">22% × 24%</span></label>
              <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px;">
                <input type="range" id="rng-off-w" min="10" max="46" value="22" />
                <input type="range" id="rng-off-h" min="12" max="54" value="24" />
              </div>
            </div>

            <div class="setting-card">
              <label><span>Área Defensiva (Ancho × Alto)</span><span id="lbl-def-area">22% × 24%</span></label>
              <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px;">
                <input type="range" id="rng-def-w" min="10" max="46" value="22" />
                <input type="range" id="rng-def-h" min="12" max="54" value="24" />
              </div>
            </div>

            <div class="setting-card">
              <label><span>Comportamiento Individual</span><span id="lbl-p-duty" style="color:var(--emerald);">Equilibrado</span></label>
              <div class="toggle-grid" id="duty-grid">
                <button class="tog-pill" data-duty="Quedarse Atrás">Quedarse Atrás</button>
                <button class="tog-pill active" data-duty="Equilibrado">Equilibrado</button>
                <button class="tog-pill" data-duty="Subir al Ataque">Subir al Ataque</button>
                <button class="tog-pill" data-duty="Libertad Total">Libertad Total</button>
              </div>
            </div>

            <div class="setting-card" style="border-left:3px solid var(--gold);">
              <label><span>Cobertura y Apoyo de Zona</span><span id="lbl-p-support" style="color:var(--gold);">Relevo Natural</span></label>
              <div class="toggle-grid" id="support-grid">
                <button class="tog-pill active" data-sup="Relevo Natural">Relevo Natural</button>
                <button class="tog-pill" data-sup="Apoyo al Creador">Apoyo al Creador</button>
                <button class="tog-pill" data-sup="Desmarque Espalda">Desmarque Espalda</button>
                <button class="tog-pill" data-sup="Cierre de Banda">Cierre de Banda</button>
              </div>
            </div>

            <div class="setting-card">
              <label><span>Ajuste Rápido de Área</span><span style="color:var(--emerald);">1 Clic</span></label>
              <div class="quick-action-strip">
                <button class="quick-pill-btn" id="btn-area-compact">Compacta</button>
                <button class="quick-pill-btn" id="btn-area-wide">Amplia</button>
                <button class="quick-pill-btn" id="btn-area-reset">Restablecer</button>
              </div>
            </div>
          </div>

          <!-- TAB 2: TEAM PARAMETERS -->
          <div class="cpane" id="tab-team">
            <div class="setting-card">
              <label><span>Ritmo de Pase (Velocidad de jugada)</span><span id="v-tempo">Alto</span></label>
              <input type="range" id="s-tempo" min="1" max="4" value="3" />
            </div>

            <div class="setting-card">
              <label><span>Anchura del Equipo (Abre/Cierra bandas)</span><span id="v-width">Equilibrada</span></label>
              <input type="range" id="s-width" min="1" max="3" value="2" />
            </div>

            <div class="setting-card">
              <label><span>Intensidad de presión</span><span id="v-press-int">Tras Pérdida</span></label>
              <input type="range" id="s-press-int" min="1" max="3" value="3" />
            </div>

            <div class="setting-card">
              <label><span>Salida de Balón (Estilo de jugada base)</span><span id="v-build">Asociativa</span></label>
              <input type="range" id="s-build" min="1" max="3" value="1" />
            </div>

            <div class="setting-card">
              <label><span>Tipo de Marcaje Colectivo</span><span id="v-mark" style="color:var(--gold);">Zonal Mixto</span></label>
              <div class="toggle-grid" id="mark-grid">
                <button class="tog-pill" data-mk="Marcaje Zonal">Marcaje Zonal</button>
                <button class="tog-pill active" data-mk="Zonal Mixto">Zonal Mixto</button>
                <button class="tog-pill" data-mk="Al Hombre">Al Hombre</button>
                <button class="tog-pill" data-mk="Fuera de Juego">Trampa Fuera Juego</button>
              </div>
            </div>

            <div class="setting-card">
              <label><span>Trabajo de Bandas y Bloque</span><span id="v-block" style="color:var(--emerald);">Medio Compacto</span></label>
              <div class="toggle-grid" id="block-grid">
                <button class="tog-pill" data-blk="Bloque Bajo">Bloque Bajo</button>
                <button class="tog-pill active" data-blk="Medio Compacto">Medio Compacto</button>
                <button class="tog-pill" data-blk="Presión Alta">Presión Alta</button>
                <button class="tog-pill" data-blk="2v1 en Bandas">2v1 en Bandas</button>
              </div>
            </div>

            <div class="setting-card" style="border-left:3px solid var(--cyan);">
              <label><span>Transición Tras Robo</span><span id="v-trans" style="color:var(--cyan);">Contra Directa</span></label>
              <div class="toggle-grid" id="trans-grid">
                <button class="tog-pill active" data-tr="Contra Directa">Contra Directa</button>
                <button class="tog-pill" data-tr="Pausa y Control">Pausa y Control</button>
                <button class="tog-pill" data-tr="Balón al Espacio">Balón al Espacio</button>
                <button class="tog-pill" data-tr="Cobertura Escal.">Cobertura Escal.</button>
              </div>
            </div>
            <div class="setting-card">
              <label><span>Enfoque de ataque</span><span id="v-lanes">Todas las zonas</span></label>
              <div class="toggle-grid" id="lane-grid">
                <button class="tog-pill active" data-lane="0">Izquierda</button>
                <button class="tog-pill active" data-lane="1">Centro</button>
                <button class="tog-pill active" data-lane="2">Derecha</button>
              </div>
            </div>
          </div>

          <!-- TAB 3: PLAY CHOREOGRAPHY -->
          <div class="cpane" id="tab-plays">
            <div class="setting-card">
              <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:4px;">
                <span style="font-size:11.5px; font-weight:800; color:var(--gold);">Jugada Fácil en 1 Clic</span>
                <button class="btn-top" style="padding:3px 8px; font-size:10px;" id="btn-auto-combo">Plantilla Rápida</button>
              </div>
              <p style="font-size:11px; color:var(--text-muted); line-height:1.35;">
                Elige <strong>+ Desmarque</strong> o <strong>+ Pase / Tiro</strong> y haz clic en un jugador y luego en el campo. Arrastra los puntos de color para retocar sin complicarte.
              </p>
            </div>
            <div class="step-feed" id="step-feed"></div>
            <div style="display:grid; grid-template-columns:1fr 1fr 1fr; gap:5px;">
              <button class="btn-top" id="btn-pop-step">Deshacer Paso</button>
              <button class="btn-top" id="btn-clear-steps-only">Vaciar Pasos</button>
              <button class="btn-top gold" id="btn-test-play">▶ Simular</button>
            </div>
          </div>

        </div>
      </section>
    </main>

    <!-- FOOTER -->
    <footer class="footer-bar">
      <span id="status-bar-txt">Listo · Sin scroll global · Haz clic en un jugador para ver su área y estirar sus esquinas.</span>
      <span><strong>PC FÚTBOL 7 PRO</strong> · TÁCTICA &amp; SIMULACIÓN</span>
    </footer>
  </div>

  <!-- MODAL: 11 PREDEFINED TACTICS -->
  <div class="modal-bg" id="modal-predef">
    <div class="modal-card">
      <div class="modal-hdr">
        <span>TÁCTICAS PREDEFINIDAS (11 SISTEMAS)</span>
        <button class="modal-close" data-close="modal-predef">✕</button>
      </div>
      <div class="predef-body">
        <div class="predef-menu" id="predef-menu"></div>
        <div class="predef-detail">
          <div style="display:grid; grid-template-columns:225px 1fr; gap:12px; align-items:center;">
            <div class="mini-pitch" id="predef-mini"></div>
            <div>
              <h3 id="pd-title" style="font-size:17px; color:var(--gold); margin-bottom:4px;">4-4-2 Clásico</h3>
              <p id="pd-desc" style="font-size:11.5px; color:#cbd5e1; line-height:1.4;"></p>
            </div>
          </div>
          <div class="notes-grid">
            <div class="note-box"><h4>Puntos Fuertes</h4><p id="pd-str"></p></div>
            <div class="note-box"><h4>Riesgos y Contra</h4><p id="pd-risk"></p></div>
            <div class="note-box"><h4>Perfiles Ideales</h4><p id="pd-prof"></p></div>
            <div class="note-box"><h4>Cuándo Usarla</h4><p id="pd-when"></p></div>
          </div>
          <div style="display:flex; justify-content:flex-end; gap:8px;">
            <button class="btn-top" data-close="modal-predef">Cerrar</button>
            <button class="btn-top gold" id="btn-apply-predef">Aplicar Sistema a la Pizarra</button>
          </div>
        </div>
      </div>
    </div>
  </div>

  <!-- MODAL: SAVED TACTICS MANAGER -->
  <div class="modal-bg" id="modal-saved">
    <div class="modal-card sm">
      <div class="modal-hdr">
        <span>GRABAR TÁCTICA</span>
        <button class="modal-close" data-close="modal-saved">✕</button>
      </div>
      <div style="padding:12px; display:flex; flex-direction:column; gap:10px; overflow-y:auto;">
        <div style="display:flex; gap:8px;">
          <input type="text" id="inp-slot-name" class="inp-dark" style="flex:1;" placeholder="Nombre de la táctica..." />
          <button class="btn-top gold" id="btn-save-slot">Grabar aquí</button>
        </div>
        <div id="saved-slots-list" style="display:flex; flex-direction:column; gap:6px; max-height:290px; overflow-y:auto;"></div>
        <div style="display:flex; justify-content:space-between; gap:8px;">
          <button class="btn-top" id="btn-del-slot">Borrar</button>
          <button class="btn-top gold" id="btn-load-slot">Cargar Táctica</button>
        </div>
      </div>
    </div>
  </div>

  <!-- MODAL: CONFIRMACIÓN (borrado / sobrescritura de huecos) -->
  <div class="modal-bg" id="modal-confirm">
    <div class="modal-card sm">
      <div class="modal-hdr">
        <span id="modal-confirm-title">¿SEGURO?</span>
        <button class="modal-close" data-close="modal-confirm">✕</button>
      </div>
      <div style="padding:14px;">
        <p id="modal-confirm-text" style="margin:0 0 14px; font-size:13px; line-height:1.5;"></p>
        <div style="display:flex; justify-content:flex-end; gap:8px;">
          <button class="btn-top" id="btn-confirm-no">Cancelar</button>
          <button class="btn-top gold" id="btn-confirm-yes">Confirmar</button>
        </div>
      </div>
    </div>
  </div>

  <div class="modal-bg" id="modal-analyst" role="presentation">
    <section class="modal-card analyst-modal" id="analyst-dialog" role="dialog" aria-modal="true" aria-labelledby="analyst-modal-title" tabindex="-1">
      <div class="modal-hdr">
        <strong id="analyst-modal-title">AYUDA DEL ENTRENADOR</strong>
        <button class="modal-close" type="button" data-close="modal-analyst" aria-label="Cerrar asesoría">✕</button>
      </div>
      <div class="analyst-layout">
        <aside class="analyst-profile" aria-label="Analista táctico">
          <div class="analyst-face">
            <span class="analyst-face-fallback" id="analyst-face-fallback" hidden></span>
            <img id="analyst-modal-photo" alt="" />
          </div>
          <strong class="analyst-profile-name" id="analyst-modal-name">—</strong>
          <span class="analyst-profile-role" id="analyst-modal-role">Segundo entrenador</span>
          <div class="analyst-level-meter">
            <span><span>LECTURA TÁCTICA</span><b id="analyst-modal-level">0 / 5</b></span>
            <div class="analyst-level-track"><i id="analyst-modal-level-fill"></i></div>
          </div>
          <p class="analyst-profile-note" id="analyst-modal-quality"></p>
          <button class="analyst-position-training-btn" type="button" id="analyst-position-training">
            Entrenar para hacerla principal
          </button>
          <nav class="analyst-topic-nav" id="analyst-topic-nav" role="tablist" aria-label="Temas de asesoría">
            <button class="analyst-topic-tab" type="button" role="tab" data-advisor-topic="diagnostico">Avisos</button>
            <button class="analyst-topic-tab" type="button" role="tab" data-advisor-topic="ataque">Ataque</button>
            <button class="analyst-topic-tab" type="button" role="tab" data-advisor-topic="defensa">Defensa</button>
            <button class="analyst-topic-tab" type="button" role="tab" data-advisor-topic="esquemas">Esquemas</button>
            <button class="analyst-topic-tab" type="button" role="tab" data-advisor-topic="planes">Planes A/B/C</button>
            <button class="analyst-topic-tab" type="button" role="tab" data-advisor-topic="dual" hidden>Dual</button>
            <button class="analyst-topic-tab" type="button" role="tab" data-advisor-topic="jugadas">Jugadas</button>
            <button class="analyst-topic-tab" type="button" role="tab" data-advisor-topic="roles" hidden>Roles</button>
            <button class="analyst-topic-tab" type="button" role="tab" data-advisor-topic="asociaciones" hidden>Asociaciones</button>
            <button class="analyst-topic-tab" type="button" role="tab" data-advisor-topic="rival" hidden>Rival</button>
            <button class="analyst-topic-tab" type="button" role="tab" data-advisor-topic="energia" hidden>Energía</button>
          </nav>
        </aside>
        <div class="analyst-workspace">
          <div class="analyst-context" id="analyst-context" aria-label="Contexto del equipo"></div>
          <div class="analyst-main">
            <section class="analyst-talk" aria-label="Conversación con el segundo entrenador">
              <div class="analyst-chat-log" id="analyst-chat-log" role="log" aria-live="polite" aria-relevant="additions"></div>
              <div class="analyst-reply-box">
                <div class="analyst-question" id="analyst-question" aria-live="polite"></div>
                <div class="analyst-options" id="analyst-options" aria-label="Opciones de consulta"></div>
              </div>
            </section>
            <section class="analyst-results" aria-label="Propuestas del tema">
              <div class="analyst-advice-list" id="analyst-advice-list" role="tabpanel" aria-live="polite" aria-label="Propuestas de la sección"></div>
              <aside class="analyst-detail" id="analyst-detail" aria-label="Detalle de la propuesta seleccionada"></aside>
            </section>
          </div>
          <footer class="analyst-footer">
            <span id="analyst-step-count">0 pasos · 0 propuestas vistas</span>
            <div class="analyst-footer-actions">
              <button class="btn-top" type="button" id="analyst-saved">Guardadas (0)</button>
            <button class="btn-top" type="button" id="analyst-more">Más ideas</button>
              <button class="btn-top gold" type="button" id="analyst-simulate" disabled>Simular secuencia</button>
              <button class="btn-top" type="button" data-close="modal-analyst">Volver a Tácticas</button>
            </div>
          </footer>
        </div>
      </div>
    </section>
  </div>

  <div class="modal-bg" id="modal-training" role="presentation">
    <section class="modal-card training-modal" id="training-dialog" role="dialog" aria-modal="true" aria-labelledby="training-modal-title" tabindex="-1">
      <div class="modal-hdr">
        <strong id="training-modal-title">DESARROLLO POSICIONAL</strong>
        <button class="modal-close" type="button" data-close="modal-training" aria-label="Cerrar desarrollo posicional">✕</button>
      </div>
      <div class="training-layout">
        <aside class="training-roster" id="training-roster" aria-label="Plantilla"></aside>
        <div class="training-main" id="training-main"></div>
      </div>
    </section>
  </div>
`;
  function mount(root) {
    if (teardown) { try { teardown(); } catch (e) {} teardown = null; }
    const isDoc = root && root.nodeType === 9;
    const doc = root;
    const unbind = new AbortController();
    teardown = () => { unbind.abort(); try { hostObserver && hostObserver.disconnect(); } catch (e) {} hostObserver = null; };
    const addDocListener = (type, fn, opts) =>
      document.addEventListener(type, fn, { ...(opts && typeof opts === 'object' ? opts : {}), signal: unbind.signal });
    let hostEl = null;
    if (!isDoc) {
      root.innerHTML = '<div class="tac-v2 integrado">' + MARKUP + '</div>';
      hostEl = root.host;
    } else {
      if (root.body) root.body.classList.add('tac-v2');
      hostEl = root.documentElement;
    }
    (function () {
      /* Juego de escritorio, no web: el menú contextual no existe. */
      addDocListener('contextmenu', e => e.preventDefault());
      const PRO_ROLES = {
        POR: { name: "Portero clásico", icon: "GK", desc: "Juego seguro y blocaje. Desgaste mínimo." },
        LIB: { name: "Portero líbero", icon: "LIB", desc: "Sale a anticipar y apoya la salida. Algo más de desgaste." },
        MAR: { name: "Defensa marcador", icon: "MAR", desc: "Prioriza el duelo y el despeje sobre la salida." },
        SAL: { name: "Defensa con salida", icon: "SAL", desc: "Saca el balón jugado; aporta construcción desde atrás." },
        CAR: { name: "Carrilero", icon: "CAR", desc: "Profundidad y amplitud por banda. Desgaste alto." },
        PIV: { name: "Pivote defensivo", icon: "PIV", desc: "Pantalla y equilibrio delante de la defensa." },
        TOD: { name: "Todoterreno", icon: "TOD", desc: "Llegada en las dos áreas. Desgaste máximo del catálogo." },
        ORG: { name: "Organizador", icon: "ORG", desc: "Dirige el ritmo y el último pase. Apoyos le potencian." },
        EXA: { name: "Extremo abierto", icon: "EXA", desc: "Amplitud y uno contra uno pegado a la cal." },
        EXI: { name: "Extremo interior", icon: "EXI", desc: "Diagonal al área y combinación interior." },
        ENG: { name: "Enganche", icon: "ENG", desc: "Juega entre líneas; cede trabajo defensivo." },
        OBJ: { name: "Hombre objetivo", icon: "OBJ", desc: "Referencia de espaldas, juego aéreo y apoyos." },
        CAZ: { name: "Cazagoles", icon: "CAZ", desc: "Finalizador de área; vive del servicio." },
        F9: { name: "Falso nueve", icon: "F9", desc: "Se retrasa y arrastra centrales; libera interiores." }
      };
      /* Línea natural de cada rol y roles elegibles por demarcación gruesa —
         el reparto con el que el asesor marca «rol a revisar». La ficha solo
         ofrece lo coherente con la posición: un portero no puede ser falso
         nueve ni un delantero pivote defensivo. */
      const ROLE_FAMILY = {
        POR: "POR", LIB: "POR", MAR: "DEF", SAL: "DEF", CAR: "DEF",
        PIV: "MED", TOD: "MED", ORG: "MED", ENG: "MED",
        EXA: "ATT", EXI: "ATT", OBJ: "ATT", CAZ: "ATT", F9: "ATT"
      };
      const ROLE_FOR_DEM = {
        POR: ["POR", "LIB"], DEF: ["MAR", "SAL", "CAR"],
        MED: ["PIV", "TOD", "ORG", "ENG"], DEL: ["EXA", "EXI", "OBJ", "CAZ", "F9"]
      };
      const ADVISOR_TOPICS = [
        { id: "diagnostico", label: "Avisos", short: "Avisos" },
        { id: "ataque", label: "Ataque", short: "Ataque" },
        { id: "defensa", label: "Defensa", short: "Defensa" },
        { id: "dual", label: "Dual", short: "Dual" },
        { id: "jugadas", label: "Jugadas", short: "Jugadas" },
        { id: "roles", label: "Roles", short: "Roles" },
        { id: "asociaciones", label: "Asociaciones", short: "Asoc." },
        { id: "planes", label: "Planes A/B/C", short: "Planes" },
        { id: "esquemas", label: "Esquemas", short: "Esquemas" },
        { id: "rival", label: "Rival", short: "Rival" },
        { id: "energia", label: "Energía", short: "Energía" }
      ];
      const ADVISOR_BASIC_TOPICS = new Set(["diagnostico", "ataque", "defensa", "esquemas", "planes", "jugadas"]);
      const POSITION_TRAINING_OPTIONS = [
        ["RB", "Lateral derecho", "DEF"], ["CB", "Defensa central", "DEF"],
        ["LB", "Lateral izquierdo", "DEF"], ["RWB", "Carrilero derecho", "DEF"],
        ["LWB", "Carrilero izquierdo", "DEF"], ["CDM", "Pivote defensivo", "MED"],
        ["CM", "Centrocampista", "MED"], ["RM", "Interior derecho", "MED"],
        ["LM", "Interior izquierdo", "MED"], ["CAM", "Mediapunta", "MED"],
        ["RW", "Extremo derecho", "DEL"], ["LW", "Extremo izquierdo", "DEL"],
        ["CF", "Segundo delantero", "DEL"], ["ST", "Delantero centro", "DEL"]
      ];
      const POSITION_TRAINING_LABEL = Object.fromEntries(POSITION_TRAINING_OPTIONS.map(([code, label]) => [code, label]));
      /* El portero no es demarcación fina entrenable, pero sí se puede
         ocupar en el plan: etiqueta y punto propio en el mapa. */
      POSITION_TRAINING_LABEL.GK = "Portero";
      const GK_SPOT = [8, 50];
      /* Espejo de POSITION_FINE del motor (league.js): depth·100 y lane·100
         en coordenadas de pizarra, para dibujar dónde cae cada demarcación. */
      const POSITION_FINE_SPOTS = {
        RB: [22, 82], CB: [22, 50], LB: [22, 18], RWB: [32, 82], LWB: [32, 18],
        CDM: [36, 50], CM: [48, 50], RM: [50, 82], LM: [50, 18], CAM: [62, 50],
        RW: [72, 82], LW: [72, 18], CF: [77, 50], ST: [84, 50]
      };
      const makeAvatar = player => player && typeof player.photo === "string" ? player.photo : "";
      /* Camiseta con el dorsal dentro: sustituye al «#9» en los listados. */
      const shirtNum = num => {
        const ns = "http://www.w3.org/2000/svg";
        const svg = document.createElementNS(ns, "svg");
        svg.setAttribute("viewBox", "0 0 24 24");
        svg.setAttribute("class", "shirt-num");
        const body = document.createElementNS(ns, "path");
        body.setAttribute("d", "M16 2.6C15 4 13.6 4.8 12 4.8S9 4 8 2.6L3.6 5.4l1.9 3.9 1.9-.9V21h9.2V8.4l1.9.9 1.9-3.9L16 2.6Z");
        const text = document.createElementNS(ns, "text");
        text.setAttribute("x", "12");
        text.setAttribute("y", "18");
        text.setAttribute("text-anchor", "middle");
        text.textContent = String(num);
        svg.append(body, text);
        return svg;
      };

      let squad = [
        { id: 1,  num: 27, name: "Esteban",     flag: "🇪🇸 ESP", dem: "POR", role: "PORTERO",                  me: 77, ve: 78, ca: 78, en: 99, calif: 7.4, duty: "Equilibrado", offX: 8,  offY: 50, baseDefX: 8,  defY: 50, offW: 12, offH: 26, defW: 12, defH: 26, bench: false },
        { id: 2,  num: 23, name: "Eskurza",     flag: "🇪🇸 ESP", dem: "MED", role: "CENTROCAMPISTA DERECHA",   me: 73, ve: 76, ca: 74, en: 99, calif: 7.0, duty: "Equilibrado", offX: 34, offY: 85, baseDefX: 25, defY: 85, offW: 24, offH: 22, defW: 22, defH: 24, bench: false },
        { id: 3,  num: 3,  name: "Rabarivony",  flag: "🇫🇷 FRA", dem: "DEF", role: "LATERAL IZQUIERDO",        me: 78, ve: 75, ca: 76, en: 99, calif: 7.3, duty: "Equilibrado", offX: 35, offY: 16, baseDefX: 24, defY: 16, offW: 24, offH: 22, defW: 22, defH: 24, bench: false },
        { id: 4,  num: 21, name: "César",       flag: "🇪🇸 ESP", dem: "DEF", role: "CENTRAL IZQUIERDO",        me: 72, ve: 74, ca: 70, en: 99, calif: 6.9, duty: "Equilibrado", offX: 24, offY: 63, baseDefX: 20, defY: 63, offW: 20, offH: 24, defW: 20, defH: 26, bench: false },
        { id: 5,  num: 18, name: "Onopko",      flag: "🇷🇺 RUS", dem: "DEF", role: "LIBERO",                   me: 76, ve: 75, ca: 75, en: 99, calif: 7.6, duty: "Equilibrado", offX: 26, offY: 37, baseDefX: 19, defY: 37, offW: 20, offH: 24, defW: 20, defH: 26, bench: false },
        { id: 6,  num: 17, name: "Paulo Bento", flag: "🇵🇹 POR", dem: "MED", role: "MEDIO CENTRO DEFENSIVO",   me: 76, ve: 75, ca: 76, en: 99, calif: 7.5, duty: "Equilibrado", offX: 42, offY: 39, baseDefX: 35, defY: 39, offW: 22, offH: 24, defW: 22, defH: 24, bench: false },
        { id: 7,  num: 12, name: "Pompei",      flag: "🇦🇷 ARG", dem: "MED", role: "CENTROCAMPISTA IZQUIERDA", me: 78, ve: 79, ca: 81, en: 99, calif: 7.7, duty: "Equilibrado", offX: 52, offY: 16, baseDefX: 44, defY: 16, offW: 24, offH: 22, defW: 22, defH: 22, bench: false },
        { id: 8,  num: 15, name: "Jaime",       flag: "🇪🇸 ESP", dem: "MED", role: "MEDIAPUNTA",               me: 72, ve: 73, ca: 72, en: 99, calif: 7.1, duty: "Equilibrado", offX: 60, offY: 84, baseDefX: 45, defY: 84, offW: 24, offH: 22, defW: 22, defH: 22, bench: false },
        { id: 9,  num: 9,  name: "Dely Valdés", flag: "🇵🇦 PAN", dem: "DEL", role: "DELANTERO CENTRO",         me: 78, ve: 78, ca: 78, en: 99, calif: 7.8, duty: "Equilibrado", offX: 78, offY: 58, baseDefX: 56, defY: 58, offW: 22, offH: 24, defW: 20, defH: 22, bench: false },
        { id: 10, num: 25, name: "Nadj",        flag: "🇧🇬 BUL", dem: "MED", role: "MEDIO CENTRO DEFENSIVO",   me: 80, ve: 81, ca: 82, en: 99, calif: 7.6, duty: "Equilibrado", offX: 43, offY: 63, baseDefX: 36, defY: 63, offW: 22, offH: 24, defW: 22, defH: 24, bench: false },
        { id: 11, num: 22, name: "Möller",      flag: "🇧🇷 BRA", dem: "DEL", role: "DELANTERO CENTRO",         me: 75, ve: 75, ca: 71, en: 99, calif: 7.2, duty: "Equilibrado", offX: 76, offY: 38, baseDefX: 58, defY: 38, offW: 22, offH: 24, defW: 20, defH: 22, bench: false },
      ];

      const tacticsCatalog = [
        { id: "4-4-2", name: "4-4-2 Clásico", sub: "Dos líneas de 4 y 2 puntas", badge: "Base", desc: "Equilibrio clásico de PC Fútbol 7 con cobertura lateral y dos delanteros que fijan centrales.", str: "Cubre todo el ancho y acumula dos rematadores en área.", risk: "Puede quedar en inferioridad ante tres medios interiores.", prof: "Medios con buena resistencia y puntas complementarios.", when: "Inicio equilibrado en casa o fuera.", coords: [[8,50,24,63,26,37,34,85,35,16,42,39,52,16,60,84,43,63,78,58,76,38]] },
        { id: "4-3-3", name: "4-3-3 Ofensivo", sub: "Tridente abierto y presión alta", badge: "Ofensivo", desc: "Dos extremos profundos y un ariete apoyados por un pivote y dos interiores llegadores.", str: "Gran amplitud, presión alta y llegada masiva al área.", risk: "Espacios a la espalda de los laterales si no repliegan las bandas.", prof: "Extremos veloces y pivote con buena agresividad.", when: "Dominar en casa o buscar gol pronto.", coords: [[8,50,24,64,24,36,36,86,36,14,38,50,52,28,52,72,82,50,68,18,68,82]] },
        { id: "4-2-3-1", name: "4-2-3-1 Equilibrado", sub: "Doble pivote + mediapunta", badge: "Control", desc: "Doble pivote de contención detrás de tres mediaspuntas creativos y un punta.", str: "Control del carril central y seguridad ante transiciones.", risk: "El punta puede quedar aislado sin apoyo rápido.", prof: "Mediapunta creativo y pivotes tácticos.", when: "Partidos exigentes o de control posicional.", coords: [[8,50,24,63,24,37,36,84,36,16,38,38,58,20,58,80,81,50,38,62,60,50]] },
        { id: "3-5-2", name: "3-5-2 Carrileros", sub: "3 centrales y 5 medios", badge: "Dominio", desc: "Tres centrales atrás, carrileros profundos y superioridad interior con tres mediocentros.", str: "Superioridad en la medular y centros desde banda.", risk: "Desgaste físico elevado en los carrileros.", prof: "Carrileros resistentes y centrales contundentes.", when: "Cuando tu centro del campo supera al rival.", coords: [[8,50,20,70,18,50,20,30,48,88,48,12,40,38,56,50,40,62,77,40,77,60]] },
        { id: "4-1-4-1", name: "4-1-4-1 Contención", sub: "Pivote ancla y bloque compacto", badge: "Táctico", desc: "Un pivote delante de los centrales y cuatro medios escalonados cerrando líneas.", str: "Cierra pasillos interiores y protege bien el área.", risk: "Menor presencia inicial de rematadores.", prof: "Pivote defensivo sólido y medios llegadores.", when: "Fuera de casa o para proteger marcadores.", coords: [[8,50,22,62,22,38,26,84,26,16,34,50,50,18,50,82,79,50,50,62,50,38]] },
        { id: "4-4-2-rombo", name: "4-4-2 Rombo", sub: "Diamante interior", badge: "Técnico", desc: "Cuatro centrocampistas en diamante detrás de dos puntas para jugar por dentro.", str: "Asociación interior fluida y filtración de pases.", risk: "Exige mucho recorrido a los laterales.", prof: "Mediapunta con calidad y laterales incansables.", when: "Equipos con talento por dentro y pocos extremos.", coords: [[8,50,24,63,24,37,32,84,32,16,36,50,48,30,48,70,78,39,62,50,78,61]] },
        { id: "5-3-2", name: "5-3-2 Cerrojo", sub: "Cinco atrás y contra directa", badge: "Defensivo", desc: "Bloque bajo con cinco defensas y tres medios para salir rápido a la contra.", str: "Solidez máxima en área propia y contras verticales.", risk: "Poca posesión y presión baja.", prof: "Centrales al corte y puntas rápidos.", when: "Aguantar resultado en tramos finales.", coords: [[8,50,18,68,16,50,18,32,30,86,30,14,40,35,40,50,40,65,76,40,76,60]] },
        { id: "3-4-3", name: "3-4-3 Total", sub: "Asedio con tres puntas", badge: "Ultraofensivo", desc: "Tres defensas, cuatro medios y tres atacantes volcados sobre el arco rival.", str: "Máxima pegada y presión arriba.", risk: "Muy vulnerable a balones largos a la espalda.", prof: "Defensas rápidos y atacantes con disparo.", when: "Remontadas en los minutos finales.", coords: [[8,50,22,72,20,50,22,28,50,82,50,18,38,40,38,60,83,50,74,20,74,80]] },
        { id: "4-2-4", name: "4-2-4 Ultraofensivo", sub: "Cuatro atacantes y doble pivote", badge: "Acorazado", desc: "Cuatro hombres arriba fijando a toda la zaga rival y dos mediocentros de enlace.", str: "Fija a los 4 defensas rivales y genera llegadas directas.", risk: "Inferioridad numérica en el centro del campo.", prof: "Dos mediocentros resistentes y cuatro atacantes.", when: "Ir por detrás en el marcador en la segunda parte.", coords: [[8,50,24,63,24,37,28,85,28,15,40,40,40,60,76,16,76,84,81,38,81,62]] },
        { id: "3-2-4-1", name: "3-2-4-1 Posicional", sub: "Base 3+2 y cuatro mediaspuntas", badge: "Posicional", desc: "Tres centrales y dos pivotes dan salida limpia a cuatro mediaspuntas tras un punta.", str: "Superioridad en zonas intermedias y control de balón.", risk: "Requiere precisión en el pase bajo presión.", prof: "Centrales con toque y mediaspuntas técnicos.", when: "Partidos de posesión y control prolongado.", coords: [[8,50,22,72,20,50,22,28,35,39,35,61,56,84,56,16,82,50,58,38,58,62]] },
        { id: "3-6-1", name: "3-6-1 Control Total", sub: "Seis hombres en la medular", badge: "Medular", desc: "Satura el centro del campo con seis centrocampistas y un delantero referencia.", str: "Domina la posesión y corta transiciones rivales.", risk: "Menos apoyos directos cerca del área rival.", prof: "Centrocampistas físicos y técnicos.", when: "Duelos de alto control o eliminatorias.", coords: [[8,50,22,72,20,50,22,28,42,35,42,65,48,47,48,53,54,85,54,15,80,50]] }
      ];

      let selectedPlayerId = 9;
      let listMode = "param";
      let pitchPhase = "attack";
      let activeTool = "move";
      let activeRightTab = "player";
      let showHeatOff = false;
      let showHeatDef = false;
      let showZones = true;
      let pressHeight = 50;
      let simSpeed = 1;
      let simTimer = null;
      let playSteps = [];
      let analystChat = [];
      /* Estados de propuesta (T3, docs/TACTICA-ESTADOS.md): mapa
         id → { state, sig?, reason?, seq }. Los seis estados del spec
         §04.9; "nueva" es la ausencia de registro. analystSeen deja de
         ser fuente de verdad: se serializa derivado del mapa solo por
         compatibilidad con saves y harness anteriores. */
      let analystCardState = {};
      let analystStateSeq = 0;
      let analystPending = {};
      let analystVisibleCount = {};
      let analystPageOffset = {};
      let analystPausedTopics = {};
      let analystTopic = "diagnostico";
      let analystQuery = {};
      let analystSaved = [];
      let analystSelected = null;
      let analystSavedView = false;
      let trainingPlayerId = null;
      let trainingTarget = "";
      let trainingReturnFocus = null;
      let advisorPreview = null;
      let analystSummaryQueued = false;
      let trapZones = [];
      let pendingFromPlayer = null;
      const OPP_COORDS = [[93,50],[78,82],[80,62],[80,38],[78,18],[58,62],[58,38],[46,82],[46,18],[30,58],[30,42]];
      let tempEndPoint = null;
      let selectedPredefId = "4-4-2";
      let teamTempo = 3;
      let teamWidth = 2;
      let teamPressInt = 3;
      let teamBuild = 1;
      let teamMarking = "Zonal Mixto";
      let teamBlock = "Medio Compacto";
      let teamTransition = "Contra Directa";
      let attackLanes = [true, true, true];
      let historyStack = [];

      const pitchEl = doc.getElementById("pitch-field");
      const heatCanvas = doc.getElementById("heatmap-canvas");
      const svgEl = doc.getElementById("tactic-svg");
      const ballEl = doc.getElementById("sim-ball");
      const bannerEl = doc.getElementById("sim-banner");

      const starters = () => squad.filter(p => !p.bench);

      function getOffPos(p) {
        const widthOffset = (teamWidth - 2) * (p.y < 50 ? -4 : p.y > 50 ? 4 : 0);
        const dutyOffset = p.duty === "Subir al Ataque" ? 5 : p.duty === "Quedarse Atrás" ? -5 : 0;
        return {
          x: Math.max(5, Math.min(94, p.offX + dutyOffset)),
          y: Math.max(8, Math.min(92, p.offY + widthOffset))
        };
      }

      function getDefPos(p) {
        const delta = pressHeight - 50;
        const factor = p.dem === "POR" ? 0.12 : p.dem === "DEF" ? 0.55 : p.dem === "MED" ? 0.68 : 0.78;
        const widthOffset = (teamWidth - 2) * (p.defY < 50 ? -3 : p.defY > 50 ? 3 : 0);
        return {
          x: Math.max(5, Math.min(90, p.baseDefX + delta * factor)),
          y: Math.max(8, Math.min(92, p.defY + widthOffset))
        };
      }

      function getActivePos(p) {
        return pitchPhase === "defense" ? getDefPos(p) : getOffPos(p);
      }

      function pushHistory() {
        advisorPreview = null;
        historyStack.push({
          squad: JSON.parse(JSON.stringify(squad)),
          playSteps: JSON.parse(JSON.stringify(playSteps)),
          trapZones: JSON.parse(JSON.stringify(trapZones)),
          analystChat: JSON.parse(JSON.stringify(analystChat)),
          analystCardState: JSON.parse(JSON.stringify(analystCardState)),
          analystPending: JSON.parse(JSON.stringify(analystPending)),
          analystPausedTopics: JSON.parse(JSON.stringify(analystPausedTopics)),
          analystSaved: JSON.parse(JSON.stringify(analystSaved)),
          analystTopic,
          pressHeight,
          teamWidth,
          teamPressInt,
          teamBlock
        });
        if (historyStack.length > 25) historyStack.shift();
      }

      function applyUndo() {
        if (!historyStack.length) return;
        stopSim();
        const snap = historyStack.pop();
        snap.squad.forEach((item, idx) => { if (squad[idx]) Object.assign(squad[idx], item); });
        playSteps = JSON.parse(JSON.stringify(snap.playSteps || []));
        trapZones = JSON.parse(JSON.stringify(snap.trapZones || []));
        analystChat = JSON.parse(JSON.stringify(snap.analystChat || []));
        analystCardState = JSON.parse(JSON.stringify(snap.analystCardState || {}));
        analystPending = JSON.parse(JSON.stringify(snap.analystPending || {}));
        analystVisibleCount = {};
        analystPageOffset = {};
        analystPausedTopics = JSON.parse(JSON.stringify(snap.analystPausedTopics || {}));
        analystSaved = JSON.parse(JSON.stringify(snap.analystSaved || []));
        analystTopic = snap.analystTopic || "diagnostico";
        pressHeight = snap.pressHeight ?? 50;
        teamWidth = snap.teamWidth ?? 2;
        teamPressInt = snap.teamPressInt ?? teamPressInt;
        teamBlock = snap.teamBlock || teamBlock;
        doc.getElementById("rng-pressure").value = pressHeight;
        doc.getElementById("s-width").value = teamWidth;
        doc.getElementById("s-press-int").value = teamPressInt;
        doc.getElementById("v-block").textContent = teamBlock;
        doc.getElementById("v-press-int").textContent = ["Baja", "Tras Pérdida", "Muy alta"][teamPressInt - 1];
        doc.querySelectorAll("#block-grid [data-blk]").forEach(button => button.classList.toggle("active", button.dataset.blk === teamBlock));
        updatePressureUI();
        updateKPIs();
        renderSquad();
        syncPlayerPanel();
        updateGuideText();
        renderPlaysList();
        renderPitch();
        renderAnalystQuestion();
        renderAnalystOptions();
        renderAnalystTopics();
        renderAnalystAdvice();
        renderAnalystDetail();
        renderAnalystChat();
      }

      function updateKPIs() {
        const xi = starters();
        if (!xi.length) return;
        const avg = Math.round(xi.reduce((sum, p) => sum + p.me, 0) / xi.length);
        const average = players => players.length
          ? Math.round(players.reduce((sum, player) => sum + player.me, 0) / players.length)
          : 0;
        doc.getElementById("kpi-avg").textContent = avg;
        const energy = Math.round(xi.reduce((sum, player) => sum + (Number(player.en) || 0), 0) / xi.length);
        doc.getElementById("kpi-energy").textContent = `${energy}%`;
        doc.getElementById("kpi-energy-fill").style.width = `${energy}%`;
        doc.getElementById("kpi-energy-meter").setAttribute("aria-valuenow", String(energy));
        ["POR", "DEF", "MED", "DEL"].forEach(dem => {
          const value = doc.querySelector(`[data-kpi-dem="${dem}"]`);
          if (value) value.textContent = average(xi.filter(player => player.dem === dem));
        });
      }

      function updatePressureUI() {
        const label = pressHeight < 40 ? "Bloque Bajo" : pressHeight > 60 ? "Bloque Alto" : "Bloque Medio";
        doc.getElementById("lbl-press-val").textContent = `${pressHeight}% (${label})`;
        const lineBar = doc.getElementById("pressure-line-bar");
        if (lineBar) lineBar.style.left = pressHeight + "%";
        const pTag = doc.getElementById("pressure-tag");
        if (pTag) pTag.textContent = `Línea Presión: ${pressHeight}%`;
      }

      doc.getElementById("rng-pressure").addEventListener("input", (e) => {
        pressHeight = parseInt(e.target.value, 10);
        updatePressureUI();
        renderPitch();
      });

      function updateGuideText() {
        const g = doc.getElementById("guide-text");
        if (activeTool === "move") {
          g.textContent = "Fácil: haz clic en un jugador para ver y estirar su área en las esquinas, o arrástralo libremente.";
        } else if (activeTool === "run") {
          g.textContent = pendingFromPlayer
            ? `2.º clic: toca en el campo dónde quieres que corra ${pendingFromPlayer.name}.`
            : "1.º clic: toca al jugador que hará el desmarque (o toca directo el campo).";
        } else if (activeTool === "pass") {
          g.textContent = pendingFromPlayer
            ? `2.º clic: toca dónde va el pase de ${pendingFromPlayer.name} (se añade disparo automático).`
            : "1.º clic: toca al pasador y luego el destino en el campo en 2 clics.";
        } else if (activeTool === "back") {
          g.textContent = pendingFromPlayer
            ? `2.º clic: toca la zona que debe cubrir en el repliegue ${pendingFromPlayer.name}.`
            : "1.º clic: toca al jugador que debe replegar (o toca directo el campo).";
        } else if (activeTool === "mark") {
          g.textContent = pendingFromPlayer
            ? `2.º clic: toca al rival que debe marcar ${pendingFromPlayer.name} (chapa azul).`
            : "1.º clic: toca al jugador que hará el marcaje individual.";
        } else if (activeTool === "trap") {
          g.textContent = "Zona de Presión: haz clic en cualquier zona del campo para colocar un bloque de presión.";
        }
        doc.getElementById("play-count-badge").textContent = `${playSteps.length} pasos ensayados`;
      }

      function renderAssistantCard() {
        const assistant = window.PCFPRO && window.PCFPRO.state && window.PCFPRO.state.assistant;
        const card = doc.getElementById("assistant-card");
        if (!assistant || !card) return;
        card.hidden = false;
        doc.getElementById("assistant-name").textContent = assistant.name || "Vacante";
        doc.getElementById("assistant-specialty").textContent = assistant.specialty || "Preparación del equipo";
        const level = Math.max(0, Math.min(5, Math.round((Number(assistant.level) || 0) * 2) / 2));
        const levelLabel = String(level).replace(".", ",");
        doc.getElementById("assistant-level-value").textContent = `${levelLabel} / 5`;
        doc.getElementById("assistant-level-fill").style.width = `${level * 20}%`;
        const delta = Number(assistant.strengthDelta) || 0;
        const signedDelta = `${delta > 0 ? "+" : ""}${delta.toFixed(1).replace(".", ",")}`;
        doc.getElementById("assistant-strength").textContent = signedDelta;
        const note = doc.getElementById("assistant-note");
        if (note) note.textContent = !assistant.name || assistant.name === "Vacante"
          ? "El puesto está vacante; el equipo no recibe apoyo extra en su preparación."
          : `${assistant.specialty || "La preparación general"} apoya el plan y al equipo.`;
        const photo = doc.getElementById("assistant-photo");
        photo.hidden = !assistant.photo;
        photo.onerror = () => { photo.hidden = true; };
        if (assistant.photo) photo.src = assistant.photo;
        else photo.removeAttribute("src");
        updateAnalystHomeSummary();
      }

      function scheduleAnalystHomeSummary() {
        if (analystSummaryQueued || !(window.PCFPRO && window.PCFPRO.state?.assistant)) return;
        analystSummaryQueued = true;
        requestAnimationFrame(() => {
          analystSummaryQueued = false;
          updateAnalystHomeSummary();
        });
      }

      function renderSquad() {
        const container = doc.getElementById("squad-list");
        container.innerHTML = "";
        const visibleAttrs = listMode === "param"
          ? [
            { key: "me", label: "MED", title: "Media del jugador" },
            { key: "ve", label: "VEL", title: "Velocidad" },
            { key: "re", label: "RES", title: "Resistencia" },
            { key: "de", label: "DEF", title: "Defensa" },
            { key: "pa", label: "PAS", title: "Pase" },
            { key: "rg", label: "REG", title: "Regate" }
          ]
          : [
            { key: "calif", label: "CAL", title: "Calificación" },
            { key: "pa", label: "PAS", title: "Pase" },
            { key: "rg", label: "REG", title: "Regate" },
            { key: "rm", label: "REM", title: "Remate" },
            { key: "en", label: "EN", title: "Energía" },
            { key: "mo", label: "MO", title: "Moral" }
          ];
        visibleAttrs.forEach((attr, index) => {
          const header = doc.getElementById(`th-attr-${index}`);
          if (header) {
            header.textContent = attr.label;
            header.title = attr.title;
          }
        });

        const buildRow = p => {
          const row = document.createElement("tr");
          row.className = `player-row z-${p.dem} pos-${p.dem.toLowerCase()}` + (p.id === selectedPlayerId ? " selected sel" : "");
          row.dataset.pid = p.id;
          row.setAttribute("aria-label", `${p.name}, ${p.dem}, dorsal ${p.num}`);
          row.setAttribute("aria-pressed", p.id === selectedPlayerId ? "true" : "false");
          const fallback = Number(p.ca) || Number(p.me) || 0;
          const age = Number(p.age) > 0 ? Math.round(Number(p.age)) : "—";
          const stats = [age, ...visibleAttrs.map(attr => {
            if (attr.key === "calif") return Number(p.calif || (p.me / 10)).toFixed(1);
            if (attr.key === "me") return p.me;
            if (attr.key === "en") return p.en;
            if (attr.key === "mo") return p.mo ?? 85;
            return p[attr.key] ?? fallback;
          })];

          const cell = (className, text) => {
            const el = document.createElement("td");
            el.className = className;
            if (text != null) el.textContent = String(text);
            return el;
          };
          const portrait = document.createElement("span");
          portrait.className = "player-photo";
          if (p.photo) {
            const img = document.createElement("img");
            img.className = "av-photo";
            img.alt = "";
            img.loading = "lazy";
            img.onload = () => {
              img.style.objectPosition = img.naturalHeight > img.naturalWidth * 1.1 ? "50% 0%" : "50% 50%";
            };
            img.onerror = () => img.remove();
            img.src = p.photo;
            portrait.appendChild(img);
          }
          const playerCell = cell("player-name");
          const identity = document.createElement("span");
          identity.className = "tbl-player";
          identity.appendChild(portrait);
          const flagTemplate = document.createElement("template");
          flagTemplate.innerHTML = window.PCFFlagIcons.html(p.flag);
          const flag = flagTemplate.content.firstElementChild;
          flag.setAttribute("aria-label", flag.title);
          identity.appendChild(flag);
          const name = document.createElement("strong");
          name.textContent = p.name;
          name.title = p.name;
          identity.appendChild(name);
          playerCell.appendChild(identity);
          const demCell = cell("dem-cell");
          const dem = document.createElement("span");
          dem.className = "dem natural";
          dem.textContent = p.dem;
          demCell.appendChild(dem);
          row.append(
            cell("", p.num),
            playerCell,
            demCell,
            ...stats.map((value, index) => cell(index === 1 ? "hi" : "lo", value))
          );
          row.addEventListener("click", () => {
            selectedPlayerId = p.id;
            renderSquad();
            syncPlayerPanel();
            renderPitch();
          });

          container.appendChild(row);
        };

        const players = starters();
        players.forEach(buildRow);
      }

      /* Mapa de demarcaciones junto a los desplegables: todas las
         demarcaciones finas del motor como referencia (el típico esquema),
         la elegida con aro verde y la posición actual del jugador en
         naranja — mismo código visual que las mini-pizarras del asesor. */
      function positionMapSvg(selectedCode, options = {}) {
        const spots = options.spots
          ? { ...POSITION_FINE_SPOTS, ...options.spots } : POSITION_FINE_SPOTS;
        const svgNS = "http://www.w3.org/2000/svg";
        const svg = document.createElementNS(svgNS, "svg");
        svg.setAttribute("viewBox", "0 0 100 72");
        svg.setAttribute("class", "advisor-mini-pitch position-map");
        svg.setAttribute("role", "img");
        const field = document.createElementNS(svgNS, "rect");
        field.setAttribute("x", "1"); field.setAttribute("y", "1");
        field.setAttribute("width", "98"); field.setAttribute("height", "70");
        field.setAttribute("rx", "2");
        svg.appendChild(field);
        const mid = document.createElementNS(svgNS, "line");
        mid.setAttribute("x1", "50"); mid.setAttribute("y1", "1");
        mid.setAttribute("x2", "50"); mid.setAttribute("y2", "71");
        mid.setAttribute("class", "amp-line");
        svg.appendChild(mid);
        const areaL = document.createElementNS(svgNS, "rect");
        areaL.setAttribute("x", "1"); areaL.setAttribute("y", "21");
        areaL.setAttribute("width", "12"); areaL.setAttribute("height", "30");
        areaL.setAttribute("class", "amp-line");
        svg.appendChild(areaL);
        const areaR = areaL.cloneNode();
        areaR.setAttribute("x", "87");
        svg.appendChild(areaR);
        Object.entries(spots).forEach(([code, [x, y]]) => {
          const cy = y * .72;
          const dot = document.createElementNS(svgNS, "circle");
          dot.setAttribute("cx", String(x));
          dot.setAttribute("cy", String(cy));
          dot.setAttribute("r", "1.7");
          dot.setAttribute("class", "amp-dot");
          dot.dataset.code = code;
          if (options.evidence && options.evidence.has(code)) dot.classList.add("is-evidence");
          if (options.dimmed && options.dimmed.has(code)) dot.classList.add("is-dim");
          const tip = document.createElementNS(svgNS, "title");
          tip.textContent = `${POSITION_TRAINING_LABEL[code] || code} (${code})`;
          dot.appendChild(tip);
          svg.appendChild(dot);
          if (code !== selectedCode) {
            const tx = document.createElementNS(svgNS, "text");
            tx.setAttribute("x", String(x));
            tx.setAttribute("y", String(cy + 5.4));
            tx.setAttribute("class", "amp-def-code");
            tx.textContent = code;
            svg.appendChild(tx);
          }
        });
        /* Zonas transparentes de mayor radio para elegir la demarcación a
           golpe de clic: se dibujan por encima de los puntos pero por debajo
           del marcador de posición actual y del aro de destino. */
        if (typeof options.onPick === "function") {
          svg.classList.add("is-interactive");
          Object.entries(spots).forEach(([code, [x, y]]) => {
            const cy = y * .72;
            const hit = document.createElementNS(svgNS, "circle");
            hit.setAttribute("cx", String(x));
            hit.setAttribute("cy", String(cy));
            hit.setAttribute("r", "6.5");
            hit.setAttribute("fill", "transparent");
            hit.setAttribute("class", "amp-hit");
            hit.dataset.code = code;
            hit.setAttribute("tabindex", "0");
            hit.setAttribute("role", "button");
            hit.setAttribute("aria-label", `Elegir ${POSITION_TRAINING_LABEL[code] || code} (${code})`);
            const tip = document.createElementNS(svgNS, "title");
            tip.textContent = `${POSITION_TRAINING_LABEL[code] || code} (${code})`;
            hit.appendChild(tip);
            const pick = () => options.onPick(code);
            hit.addEventListener("click", pick);
            hit.addEventListener("keydown", event => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                pick();
              }
            });
            svg.appendChild(hit);
          });
        }
        if (options.current) {
          const current = document.createElementNS(svgNS, "circle");
          current.setAttribute("cx", String(Math.max(2, Math.min(98, options.current.x))));
          current.setAttribute("cy", String(Math.max(2, Math.min(70, options.current.y * .72))));
          current.setAttribute("r", "2.4");
          current.setAttribute("class", "amp-position-current");
          const tip = document.createElementNS(svgNS, "title");
          tip.textContent = "Posición actual";
          current.appendChild(tip);
          svg.appendChild(current);
        }
        const spot = spots[selectedCode];
        if (spot) {
          const cy = spot[1] * .72;
          const target = document.createElementNS(svgNS, "circle");
          target.setAttribute("cx", String(spot[0]));
          target.setAttribute("cy", String(cy));
          target.setAttribute("r", "4");
          target.setAttribute("class", "amp-position-target");
          svg.appendChild(target);
          const tx = document.createElementNS(svgNS, "text");
          tx.setAttribute("x", String(spot[0]));
          tx.setAttribute("y", String(Math.max(5, cy - 6)));
          tx.setAttribute("class", "amp-position-label is-target");
          tx.textContent = selectedCode;
          svg.appendChild(tx);
        }
        const label = POSITION_TRAINING_LABEL[selectedCode] || (selectedCode === "GK" ? "Portero" : selectedCode) || "ninguna";
        svg.setAttribute("aria-label", `Mapa de demarcaciones; demarcación elegida: ${label}${selectedCode ? ` (${selectedCode})` : ""}.`);
        return svg;
      }

      function syncPlayerPanel() {
        const p = squad.find(x => x.id === selectedPlayerId) || starters()[0];
        if (!p) return;
        const avatar = doc.getElementById("hero-avatar");
        const photo = makeAvatar(p);
        if (photo) {
          avatar.onload = () => {
            avatar.style.objectPosition = avatar.naturalHeight > avatar.naturalWidth * 1.1 ? "50% 0%" : "50% 50%";
          };
          avatar.onerror = () => { avatar.removeAttribute("src"); };
          avatar.src = photo;
        } else {
          avatar.onload = null;
          avatar.removeAttribute("src");
        }
        doc.getElementById("hero-num").textContent = "#" + p.num;
        doc.getElementById("hero-name").textContent = p.name;
        doc.getElementById("hero-role").textContent = `${p.dem} · ${p.roleName || (PRO_ROLES[p.role] && PRO_ROLES[p.role].name) || p.role}`;
        const flagHost = doc.getElementById("hero-flag");
        const flagTemplate = document.createElement("template");
        flagTemplate.innerHTML = window.PCFFlagIcons.html(p.flag);
        const flag = flagTemplate.content.firstElementChild;
        flag.setAttribute("role", "img");
        flag.setAttribute("aria-label", flag.title);
        flagHost.replaceChildren(flag);
        doc.getElementById("h-me").textContent = p.me;
        doc.getElementById("h-ve").textContent = p.ve;
        doc.getElementById("h-ca").textContent = p.ca;
        doc.getElementById("h-en").textContent = p.en;
        const roleSelect = doc.getElementById("sel-pro-role");
        /* Solo los roles coherentes con la demarcación del jugador. Si el
           estado guardado trae uno fuera de su línea (p. ej. un save viejo),
           se conserva en la lista marcado — la ficha refleja lo que hay hasta
           que el míster lo corrige, no lo esconde ni lo cambia sola. */
        const eligible = ROLE_FOR_DEM[p.dem] || Object.keys(PRO_ROLES);
        const roleOptions = PRO_ROLES[p.role] && !eligible.includes(p.role)
          ? [...eligible, p.role] : eligible;
        roleSelect.innerHTML = roleOptions.map(code =>
          `<option value="${code}">${PRO_ROLES[code].name}${eligible.includes(code) ? "" : " · fuera de posición"}</option>`
        ).join("");
        roleSelect.value = roleOptions.includes(p.role) ? p.role : suggestedRole(p);
        if (!roleOptions.includes(roleSelect.value)) roleSelect.value = roleOptions[0];
        roleSelect.disabled = false;
        doc.getElementById("role-desc").textContent = PRO_ROLES[roleSelect.value] ? PRO_ROLES[roleSelect.value].desc : "";

        doc.getElementById("rng-off-w").value = p.offW;
        doc.getElementById("rng-off-h").value = p.offH;
        doc.getElementById("lbl-off-area").textContent = `${p.offW}% × ${p.offH}%`;

        doc.getElementById("rng-def-w").value = p.defW;
        doc.getElementById("rng-def-h").value = p.defH;
        doc.getElementById("lbl-def-area").textContent = `${p.defW}% × ${p.defH}%`;

        doc.getElementById("lbl-p-duty").textContent = p.duty;
        doc.querySelectorAll("#duty-grid .tog-pill").forEach(b => {
          b.classList.toggle("active", b.dataset.duty === p.duty);
        });
        doc.querySelectorAll("#support-grid .tog-pill").forEach(b => {
          b.classList.toggle("active", b.dataset.sup === (p.support || "Relevo Natural"));
        });
        doc.getElementById("lbl-p-support").textContent = p.support || "Relevo Natural";
      }

      doc.getElementById("sel-pro-role").addEventListener("change", e => {
        const p = squad.find(x => x.id === selectedPlayerId);
        if (!p || !PRO_ROLES[e.currentTarget.value]) return;
        pushHistory();
        p.role = e.currentTarget.value;
        p.roleName = PRO_ROLES[p.role].name;
        doc.getElementById("role-desc").textContent = PRO_ROLES[p.role].desc;
        renderSquad();
        syncPlayerPanel();
        renderPitch();
      });

      function renderHeatmap() {
        const rect = pitchEl.getBoundingClientRect();
        heatCanvas.width = Math.max(1, Math.floor(rect.width));
        heatCanvas.height = Math.max(1, Math.floor(rect.height));
        const ctx = heatCanvas.getContext("2d");
        ctx.clearRect(0, 0, heatCanvas.width, heatCanvas.height);

        if (!showHeatOff && !showHeatDef) return;

        starters().forEach(p => {
          if (showHeatOff) {
            const pos = getOffPos(p);
            const cx = (pos.x / 100) * heatCanvas.width;
            const cy = (pos.y / 100) * heatCanvas.height;
            const r = ((p.offW + p.offH) / 200) * Math.max(heatCanvas.width, heatCanvas.height) * 0.9;
            const grad = ctx.createRadialGradient(cx, cy, 4, cx, cy, Math.max(16, r));
            grad.addColorStop(0, "rgba(249, 115, 22, 0.45)");
            grad.addColorStop(1, "rgba(249, 115, 22, 0)");
            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.arc(cx, cy, Math.max(16, r), 0, Math.PI * 2);
            ctx.fill();
          }
          if (showHeatDef) {
            const pos = getDefPos(p);
            const cx = (pos.x / 100) * heatCanvas.width;
            const cy = (pos.y / 100) * heatCanvas.height;
            const r = ((p.defW + p.defH) / 200) * Math.max(heatCanvas.width, heatCanvas.height) * 0.9;
            const grad = ctx.createRadialGradient(cx, cy, 4, cx, cy, Math.max(16, r));
            grad.addColorStop(0, "rgba(56, 189, 248, 0.42)");
            grad.addColorStop(1, "rgba(56, 189, 248, 0)");
            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.arc(cx, cy, Math.max(16, r), 0, Math.PI * 2);
            ctx.fill();
          }
        });
      }

      function renderPitch() {
        pitchEl.querySelectorAll(".player-pin, .influence-zone, .zone-resize-handle, .dual-ghost, .trap-zone-box, .analyst-press-zone, .node-handle, .lane-focus-band, .ghost-opp").forEach(el => el.remove());
        svgEl.innerHTML = "";
        renderHeatmap();

        const xi = starters();
        const showInfluenceNow = showZones && (activeRightTab === "player" || activeTool === "move");
        const showTrapsNow = activeTool === "trap" || activeRightTab === "team" || trapZones.length > 0;
        const showStepsNow = activeRightTab === "plays" || activeTool === "run" || activeTool === "pass" || activeTool === "back" || activeTool === "mark";
        const showOppPins = activeTool === "mark" || playSteps.some(st => st.type === "mark");

        const fieldRect = pitchEl.getBoundingClientRect();
        const measureCanvas = document.createElement("canvas");
        const measureContext = measureCanvas.getContext("2d");
        measureContext.font = `700 10px ${getComputedStyle(document.body).fontFamily}`;
        const pinCenters = xi.map(player => ({ player, pos: getActivePos(player) }));
        const labelLayouts = new Map();
        const placedLabels = [];
        const labelItems = pinCenters.map(item => ({
          ...item,
          width: Math.min(fieldRect.width - 8, measureContext.measureText(item.player.name).width + 14),
          height: 16
        })).sort((a, b) => b.width - a.width);
        const overlapArea = (a, b) => {
          const w = Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left));
          const h = Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
          return w * h;
        };
        labelItems.forEach(item => {
          const centerX = fieldRect.width * item.pos.x / 100;
          const centerY = fieldRect.height * item.pos.y / 100;
          const side = item.width / 2 + 19;
          const candidates = [
            [0, 25], [0, -25], [0, 42], [0, -42],
            [side, 0], [-side, 0], [side, 20], [-side, -20],
            [side, -20], [-side, 20], [0, 59], [0, -59]
          ];
          let best = null, bestScore = Infinity;
          candidates.forEach(([dx, dy]) => {
            const box = { left: centerX + dx - item.width / 2, right: centerX + dx + item.width / 2,
              top: centerY + dy - item.height / 2, bottom: centerY + dy + item.height / 2 };
            const overflow = Math.max(0, -box.left) + Math.max(0, box.right - fieldRect.width)
              + Math.max(0, -box.top) + Math.max(0, box.bottom - fieldRect.height);
            let score = overflow * 30 + Math.abs(dx) * .05 + Math.abs(dy) * .02;
            placedLabels.forEach(other => { score += overlapArea(box, other) * 2.2; });
            pinCenters.forEach(other => {
              if (other.player.id === item.player.id) return;
              const x = fieldRect.width * other.pos.x / 100, y = fieldRect.height * other.pos.y / 100;
              score += overlapArea(box, { left: x - 18, right: x + 18, top: y - 18, bottom: y + 18 }) * 3.5;
            });
            if (score < bestScore) { bestScore = score; best = { dx, dy, box }; }
          });
          if (best) {
            labelLayouts.set(item.player.id, best);
            placedLabels.push(best.box);
          }
        });

        if (activeRightTab === "team") {
          attackLanes.forEach((enabled, index) => {
            if (!enabled) return;
            const band = document.createElement("div");
            band.className = "lane-focus-band";
            band.style.top = `${index * (100 / 3)}%`;
            band.style.height = `${100 / 3}%`;
            pitchEl.appendChild(band);
          });
        }

        if (showInfluenceNow) {
          xi.forEach(p => {
            const isSel = p.id === selectedPlayerId;
            if (!isSel && pitchPhase !== "dual") return;
            const offPos = getOffPos(p);
            const defPos = getDefPos(p);

            const addHandles = (cx, cy, w, h, isOff) => {
              const corners = [
                { dx: -1, dy: -1, cur: "nwse-resize" },
                { dx: 1,  dy: -1, cur: "nesw-resize" },
                { dx: -1, dy: 1,  cur: "nesw-resize" },
                { dx: 1,  dy: 1,  cur: "nwse-resize" }
              ];
              corners.forEach(c => {
                const hnd = document.createElement("div");
                hnd.className = "zone-resize-handle";
                hnd.style.left = (cx + (c.dx * w) / 2) + "%";
                hnd.style.top = (cy + (c.dy * h) / 2) + "%";
                hnd.style.cursor = c.cur;
                hnd.title = "Arrastra para estirar o contraer el área";
                hnd.addEventListener("mousedown", (e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  pushHistory();
                  const rect = pitchEl.getBoundingClientRect();
                  const mv = (ev) => {
                    const mx = ((ev.clientX - rect.left) / rect.width) * 100;
                    const my = ((ev.clientY - rect.top) / rect.height) * 100;
                    const nw = Math.round(Math.max(10, Math.min(46, Math.abs(mx - cx) * 2)));
                    const nh = Math.round(Math.max(12, Math.min(54, Math.abs(my - cy) * 2)));
                    if (isOff) { p.offW = nw; p.offH = nh; }
                    else { p.defW = nw; p.defH = nh; }
                    syncPlayerPanel();
                    renderPitch();
                  };
                  const up = () => {
                    window.removeEventListener("mousemove", mv);
                    window.removeEventListener("mouseup", up);
                  };
                  window.addEventListener("mousemove", mv);
                  window.addEventListener("mouseup", up);
                });
                pitchEl.appendChild(hnd);
              });
            };

            if (pitchPhase === "attack" || pitchPhase === "dual") {
              const zOff = document.createElement("div");
              zOff.className = "influence-zone off";
              zOff.style.left = offPos.x + "%";
              zOff.style.top = offPos.y + "%";
              zOff.style.width = p.offW + "%";
              zOff.style.height = p.offH + "%";
              if (!isSel) zOff.style.opacity = "0.28";
              pitchEl.appendChild(zOff);
              if (isSel) addHandles(offPos.x, offPos.y, p.offW, p.offH, true);
            }

            if (pitchPhase === "defense" || pitchPhase === "dual") {
              const zDef = document.createElement("div");
              zDef.className = "influence-zone def";
              zDef.style.left = defPos.x + "%";
              zDef.style.top = defPos.y + "%";
              zDef.style.width = p.defW + "%";
              zDef.style.height = p.defH + "%";
              if (!isSel) zDef.style.opacity = "0.28";
              pitchEl.appendChild(zDef);
              if (isSel) addHandles(defPos.x, defPos.y, p.defW, p.defH, false);
            }
          });
        }

        if (pitchPhase === "dual" && activeRightTab === "player") {
          xi.forEach(p => {
            const offP = getOffPos(p);
            const defP = getDefPos(p);
            const ghost = document.createElement("div");
            ghost.className = "dual-ghost";
            ghost.style.left = defP.x + "%";
            ghost.style.top = defP.y + "%";
            ghost.textContent = p.num;
            pitchEl.appendChild(ghost);

            const ln = document.createElementNS("http://www.w3.org/2000/svg", "line");
            ln.setAttribute("x1", defP.x);
            ln.setAttribute("y1", defP.y);
            ln.setAttribute("x2", offP.x);
            ln.setAttribute("y2", offP.y);
            ln.setAttribute("stroke", "rgba(255,255,255,0.45)");
            ln.setAttribute("stroke-width", "0.5");
            ln.setAttribute("stroke-dasharray", "1.2,1.2");
            svgEl.appendChild(ln);
          });
        }

        if (showTrapsNow) {
          trapZones.forEach((tz, idx) => {
            const box = document.createElement("div");
            box.className = "trap-zone-box";
            box.style.left = tz.x + "%";
            box.style.top = tz.y + "%";
            box.style.width = "18%";
            box.style.height = "22%";
            box.innerHTML = `<span>PRESIÓN</span><button class="trap-del-btn" title="Quitar zona">✕</button>`;
            box.querySelector(".trap-del-btn").addEventListener("click", (e) => {
              e.stopPropagation();
              pushHistory();
              trapZones.splice(idx, 1);
              renderPitch();
            });
            pitchEl.appendChild(box);
          });
        }

        // Orthogonal play steps shown specifically when working on plays or drawing runs/passes
        if (showStepsNow) {
          playSteps.forEach((st, idx) => {
            const pFrom = squad.find(x => x.id === st.fromId) || xi[0];
            const startPos = st.type === "back" || st.type === "mark" ? getDefPos(pFrom) : getActivePos(pFrom);
            const sx = startPos.x;
            const sy = startPos.y;
            if (st.type === "mark") {
              const opp = OPP_COORDS[st.oppIndex] || OPP_COORDS[0];
              const markLine = document.createElementNS("http://www.w3.org/2000/svg", "line");
              markLine.setAttribute("x1", sx);
              markLine.setAttribute("y1", sy);
              markLine.setAttribute("x2", opp[0]);
              markLine.setAttribute("y2", opp[1]);
              markLine.setAttribute("stroke", "#f87171");
              markLine.setAttribute("stroke-width", "1.0");
              markLine.setAttribute("stroke-dasharray", "2.4,1.6");
              svgEl.appendChild(markLine);
              return;
            }
            const ex = st.ex;
            const ey = st.ey;
            if (st.type === "press") {
              const zone = document.createElement("div");
              zone.className = "analyst-press-zone";
              zone.style.left = ex + "%";
              zone.style.top = ey + "%";
              zone.textContent = `PRESIÓN ${idx + 1}`;
              zone.title = `Paso ${idx + 1}: presión coordinada de ${pFrom.name}`;
              pitchEl.appendChild(zone);
              return;
            }
            const elbowX = st.elbowX ?? ex;
            const elbowY = st.elbowY ?? sy;

            const poly = document.createElementNS("http://www.w3.org/2000/svg", "polyline");
            poly.setAttribute("points", `${sx},${sy} ${elbowX},${elbowY} ${ex},${ey}`);
            poly.setAttribute("fill", "none");
            poly.setAttribute("stroke", st.type === "run" ? "#4ade80" : st.type === "shot" ? "#facc15" : st.type === "back" ? "#22d3ee" : "#38bdf8");
            poly.setAttribute("stroke-width", "0.95");
            if (st.type === "pass") poly.setAttribute("stroke-dasharray", "1.8,1.2");
            if (st.type === "back") poly.setAttribute("stroke-dasharray", "2.6,1.4");
            svgEl.appendChild(poly);

            const hElbow = document.createElement("div");
            hElbow.className = "node-handle elbow";
            hElbow.style.left = elbowX + "%";
            hElbow.style.top = elbowY + "%";
            hElbow.title = `Codo paso ${idx + 1} (arrastra para ajustar ángulo recto)`;
            hElbow.addEventListener("mousedown", (e) => {
              e.preventDefault();
              e.stopPropagation();
              pushHistory();
              const rect = pitchEl.getBoundingClientRect();
              const mv = (ev) => {
                st.elbowX = Math.round(Math.max(4, Math.min(96, ((ev.clientX - rect.left) / rect.width) * 100)));
                st.elbowY = Math.round(Math.max(6, Math.min(94, ((ev.clientY - rect.top) / rect.height) * 100)));
                renderPitch();
              };
              const up = () => { window.removeEventListener("mousemove", mv); window.removeEventListener("mouseup", up); };
              window.addEventListener("mousemove", mv);
              window.addEventListener("mouseup", up);
            });
            pitchEl.appendChild(hElbow);

            const hEnd = document.createElement("div");
            hEnd.className = "node-handle end";
            hEnd.style.left = ex + "%";
            hEnd.style.top = ey + "%";
            hEnd.title = `Destino paso ${idx + 1} (arrastra para mover)`;
            hEnd.addEventListener("mousedown", (e) => {
              e.preventDefault();
              e.stopPropagation();
              pushHistory();
              const rect = pitchEl.getBoundingClientRect();
              const mv = (ev) => {
                st.ex = Math.round(Math.max(4, Math.min(96, ((ev.clientX - rect.left) / rect.width) * 100)));
                st.ey = Math.round(Math.max(6, Math.min(94, ((ev.clientY - rect.top) / rect.height) * 100)));
                renderPlaysList();
                renderPitch();
              };
              const up = () => { window.removeEventListener("mousemove", mv); window.removeEventListener("mouseup", up); };
              window.addEventListener("mousemove", mv);
              window.addEventListener("mouseup", up);
            });
            pitchEl.appendChild(hEnd);

            if ((st.type === "pass" || st.type === "shot") && st.shotX != null) {
              const shotLine = document.createElementNS("http://www.w3.org/2000/svg", "line");
              shotLine.setAttribute("x1", ex);
              shotLine.setAttribute("y1", ey);
              shotLine.setAttribute("x2", st.shotX);
              shotLine.setAttribute("y2", st.shotY);
              shotLine.setAttribute("stroke", "#facc15");
              shotLine.setAttribute("stroke-width", "1.05");
              svgEl.appendChild(shotLine);

              const hShot = document.createElement("div");
              hShot.className = "node-handle shot";
              hShot.style.left = st.shotX + "%";
              hShot.style.top = st.shotY + "%";
              hShot.title = "Remate a puerta (arrastra para apuntar disparo)";
              hShot.addEventListener("mousedown", (e) => {
                e.preventDefault();
                e.stopPropagation();
                pushHistory();
                const rect = pitchEl.getBoundingClientRect();
                const mv = (ev) => {
                  st.shotX = Math.round(Math.max(70, Math.min(99, ((ev.clientX - rect.left) / rect.width) * 100)));
                  st.shotY = Math.round(Math.max(25, Math.min(75, ((ev.clientY - rect.top) / rect.height) * 100)));
                  renderPitch();
                };
                const up = () => { window.removeEventListener("mousemove", mv); window.removeEventListener("mouseup", up); };
                window.addEventListener("mousemove", mv);
                window.addEventListener("mouseup", up);
              });
              pitchEl.appendChild(hShot);
            }
          });
        }

        /* Vista previa del asesor: flechas punteadas, no confirmadas. */
        if (advisorPreview && advisorPreview.length) {
          advisorPreview.forEach(st => {
            const pFrom = squad.find(x => x.id === st.fromId);
            if (!pFrom) return;
            const startPos = st.type === "back" || st.type === "mark" ? getDefPos(pFrom) : getActivePos(pFrom);
            if (st.type === "mark") {
              const opp = OPP_COORDS[st.oppIndex] || OPP_COORDS[0];
              const ln = document.createElementNS("http://www.w3.org/2000/svg", "line");
              ln.setAttribute("x1", startPos.x); ln.setAttribute("y1", startPos.y);
              ln.setAttribute("x2", opp[0]); ln.setAttribute("y2", opp[1]);
              ln.setAttribute("stroke", "rgba(248,113,113,.6)");
              ln.setAttribute("stroke-width", "0.9");
              ln.setAttribute("stroke-dasharray", "1.4,1.6");
              svgEl.appendChild(ln);
              return;
            }
            const ln = document.createElementNS("http://www.w3.org/2000/svg", "line");
            ln.setAttribute("x1", startPos.x); ln.setAttribute("y1", startPos.y);
            ln.setAttribute("x2", st.ex); ln.setAttribute("y2", st.ey);
            ln.setAttribute("stroke", st.type === "run" ? "rgba(74,222,128,.55)" : st.type === "shot" ? "rgba(250,204,21,.6)" : "rgba(56,189,248,.55)");
            ln.setAttribute("stroke-width", "0.9");
            ln.setAttribute("stroke-dasharray", "1.4,1.6");
            svgEl.appendChild(ln);
            const dot = document.createElementNS("http://www.w3.org/2000/svg", "circle");
            dot.setAttribute("cx", st.ex); dot.setAttribute("cy", st.ey);
            dot.setAttribute("r", "0.9");
            dot.setAttribute("fill", "rgba(255,255,255,.5)");
            svgEl.appendChild(dot);
          });
        }

        if (showOppPins) {
          const rivalRoster = window.PCFPRO && Array.isArray(window.PCFPRO.opponentPlayers) ? window.PCFPRO.opponentPlayers : [];
          OPP_COORDS.forEach(([ox, oy], idx) => {
            const rival = rivalRoster[idx] || {};
            const ghost = document.createElement("div");
            ghost.className = "ghost-opp" + (activeTool === "mark" ? " mark-mode" : "")
              + (playSteps.some(st => st.type === "mark" && st.oppIndex === idx) ? " mark-target" : "");
            ghost.textContent = rival.num || idx + 1;
            ghost.title = rival.name ? `#${rival.num || idx + 1} ${rival.name}` : `Rival #${idx + 1}`;
            ghost.addEventListener("mousedown", (e) => {
              if (activeTool !== "mark") return;
              e.preventDefault();
              e.stopPropagation();
              const marker = pendingFromPlayer || squad.find(x => x.id === selectedPlayerId);
              if (!marker) return;
              pushHistory();
              playSteps.push({ type: "mark", fromId: marker.id, toId: null, oppIndex: idx, ex: ox, ey: oy, elbowX: ox, elbowY: oy });
              pendingFromPlayer = null;
              tempEndPoint = null;
              updateGuideText();
              renderPlaysList();
              renderPitch();
            });
            pitchEl.appendChild(ghost);
          });
        }

        if (pendingFromPlayer && tempEndPoint) {
          const startP = activeTool === "back" ? getDefPos(pendingFromPlayer) : getActivePos(pendingFromPlayer);
          const preview = document.createElementNS("http://www.w3.org/2000/svg", "line");
          preview.setAttribute("x1", startP.x);
          preview.setAttribute("y1", startP.y);
          preview.setAttribute("x2", tempEndPoint.x);
          preview.setAttribute("y2", tempEndPoint.y);
          preview.setAttribute("stroke", "#facc15");
          preview.setAttribute("stroke-width", "0.9");
          preview.setAttribute("stroke-dasharray", "1.5,1.5");
          svgEl.appendChild(preview);
        }

        xi.forEach(p => {
          const pos = getActivePos(p);
          const pin = document.createElement("div");
          pin.className = `player-pin pos-${p.dem}` + (p.id === selectedPlayerId ? " selected" : "");
          pin.style.left = pos.x + "%";
          pin.style.top = pos.y + "%";
          pin.textContent = p.num;
          pin.setAttribute("aria-label", `#${p.num} ${p.name}`);
          pin.title = p.name;
          const pinLabel = document.createElement("span");
          const labelLayout = labelLayouts.get(p.id);
          pinLabel.className = "pin-label";
          pinLabel.textContent = p.name;
          if (labelLayout) {
            pinLabel.style.left = `calc(50% + ${labelLayout.dx}px)`;
            pinLabel.style.top = `calc(50% + ${labelLayout.dy}px)`;
          }
          pin.appendChild(pinLabel);

          pin.addEventListener("mousedown", (e) => {
            e.preventDefault();
            e.stopPropagation();
            selectedPlayerId = p.id;
            renderSquad();
            syncPlayerPanel();
            renderPitch();

            if (activeTool === "move") {
              let moved = false;
              let saved = false;
              const sx = e.clientX;
              const sy = e.clientY;
              const rect = pitchEl.getBoundingClientRect();
              const mv = (ev) => {
                if (!moved && Math.hypot(ev.clientX - sx, ev.clientY - sy) < 4) return;
                if (!saved) { pushHistory(); saved = true; }
                moved = true;
                const nx = Math.round(Math.max(5, Math.min(95, ((ev.clientX - rect.left) / rect.width) * 100)));
                const ny = Math.round(Math.max(8, Math.min(92, ((ev.clientY - rect.top) / rect.height) * 100)));
                if (pitchPhase === "defense") {
                  const delta = pressHeight - 50;
                  const factor = p.dem === "POR" ? 0.12 : p.dem === "DEF" ? 0.55 : p.dem === "MED" ? 0.68 : 0.78;
                  p.baseDefX = Math.round(nx - delta * factor);
                  p.defY = ny;
                } else {
                  p.offX = nx;
                  p.offY = ny;
                }
                renderPitch();
              };
              const up = () => { window.removeEventListener("mousemove", mv); window.removeEventListener("mouseup", up); };
              window.addEventListener("mousemove", mv);
              window.addEventListener("mouseup", up);
              return;
            }

            if (activeTool === "run" || activeTool === "pass" || activeTool === "back" || activeTool === "mark") {
              if (!pendingFromPlayer) {
                pendingFromPlayer = p;
                updateGuideText();
              } else if (pendingFromPlayer.id === p.id) {
                pendingFromPlayer = null;
                tempEndPoint = null;
                updateGuideText();
                renderPitch();
              } else if (activeTool === "mark") {
                pendingFromPlayer = p;
                updateGuideText();
              } else {
                const targetPos = activeTool === "back" ? getDefPos(p) : getActivePos(p);
                pushHistory();
                playSteps.push({
                  type: activeTool,
                  fromId: pendingFromPlayer.id,
                  toId: p.id,
                  ex: targetPos.x,
                  ey: targetPos.y,
                  elbowX: targetPos.x,
                  elbowY: (activeTool === "back" ? getDefPos(pendingFromPlayer) : getActivePos(pendingFromPlayer)).y,
                  shotX: activeTool === "pass" ? 96 : null,
                  shotY: activeTool === "pass" ? 50 : null
                });
                pendingFromPlayer = null;
                tempEndPoint = null;
                updateGuideText();
                renderPlaysList();
                renderPitch();
              }
            }
          });

          pitchEl.appendChild(pin);
        });
        scheduleAnalystHomeSummary();
      }

      pitchEl.addEventListener("mousemove", (e) => {
        if (!pendingFromPlayer || (activeTool !== "run" && activeTool !== "pass" && activeTool !== "back")) return;
        const rect = pitchEl.getBoundingClientRect();
        tempEndPoint = {
          x: Math.round(Math.max(4, Math.min(96, ((e.clientX - rect.left) / rect.width) * 100))),
          y: Math.round(Math.max(6, Math.min(94, ((e.clientY - rect.top) / rect.height) * 100)))
        };
        renderPitch();
      });

      pitchEl.addEventListener("click", (e) => {
        if (e.target.closest(".player-pin") || e.target.closest(".zone-resize-handle") || e.target.closest(".node-handle") || e.target.closest(".trap-zone-box")) return;
        const rect = pitchEl.getBoundingClientRect();
        const cx = Math.round(Math.max(6, Math.min(94, ((e.clientX - rect.left) / rect.width) * 100)));
        const cy = Math.round(Math.max(10, Math.min(90, ((e.clientY - rect.top) / rect.height) * 100)));

        if (activeTool === "trap") {
          pushHistory();
          trapZones.push({ x: cx, y: cy });
          renderPitch();
          return;
        }
        if (e.target.closest(".ghost-opp")) return;
        if (activeTool === "mark") {
          pendingFromPlayer = null;
          tempEndPoint = null;
          updateGuideText();
          renderPitch();
          return;
        }
        if ((activeTool === "run" || activeTool === "pass" || activeTool === "back")) {
          const originPlayer = pendingFromPlayer || squad.find(x => x.id === selectedPlayerId) || starters()[1];
          pushHistory();
          playSteps.push({
            type: activeTool,
            fromId: originPlayer.id,
            toId: null,
            ex: cx,
            ey: cy,
            elbowX: cx,
            elbowY: (activeTool === "back" ? getDefPos(originPlayer) : getActivePos(originPlayer)).y,
            shotX: activeTool === "pass" ? 96 : null,
            shotY: activeTool === "pass" ? 50 : null
          });
          pendingFromPlayer = null;
          tempEndPoint = null;
          updateGuideText();
          renderPlaysList();
          renderPitch();
        }
      });

      function renderPlaysList() {
        const feed = doc.getElementById("step-feed");
        feed.innerHTML = "";
        if (!playSteps.length) {
          feed.innerHTML = `<div style="font-size:11px; color:var(--text-muted); padding:8px; text-align:center;">Sin pasos dibujados: al simular se ejecutará la jugada por defecto del sistema <strong>${doc.getElementById("lbl-system-name").textContent.split("·")[0].replace("Sistema:", "").trim()}</strong>.</div>`;
          updateAnalystStepCount();
          return;
        }
        playSteps.forEach((st, i) => {
          const pFrom = squad.find(x => x.id === st.fromId) || starters()[0];
          const chip = document.createElement("div");
          chip.className = "step-chip";
          const receiver = st.toId == null ? null : squad.find(player => player.id === st.toId);
          const label = st.type === "press"
            ? `Paso ${i + 1}: Presión coordinada · ${pFrom.name}`
            : st.type === "mark"
              ? `Paso ${i + 1}: ${pFrom.name} marca al rival #${(st.oppIndex ?? 0) + 1}`
              : st.type === "shot"
                ? `Paso ${i + 1}: Tiro de ${pFrom.name} a puerta`
                : st.type === "back"
                  ? `Paso ${i + 1}: Repliegue de ${pFrom.name} → (${Math.round(st.ex)}%, ${Math.round(st.ey)}%)`
                  : st.type === "run"
                    ? `Paso ${i + 1}: Desmarque de ${pFrom.name} → (${Math.round(st.ex)}%, ${Math.round(st.ey)}%)`
                    : `Paso ${i + 1}: Pase de ${pFrom.name}${receiver ? ` a ${receiver.name}` : ` al espacio (${Math.round(st.ex)}%, ${Math.round(st.ey)}%)`}`;
          const text = document.createElement("span");
          text.textContent = label;
          const remove = document.createElement("button");
          remove.type = "button";
          remove.textContent = "✕";
          remove.setAttribute("aria-label", `Quitar paso ${i + 1}`);
          chip.append(text, remove);
          chip.querySelector("button").addEventListener("click", () => {
            pushHistory();
            playSteps.splice(i, 1);
            updateGuideText();
            renderPlaysList();
            renderPitch();
          });
          feed.appendChild(chip);
        });
        updateAnalystStepCount();
      }

      // REAL BALL-TO-PLAYER PLAY SIMULATOR
      function stopSim() {
        if (simTimer) { clearInterval(simTimer); simTimer = null; }
        ballEl.style.display = "none";
        bannerEl.style.display = "none";
        pitchEl.querySelectorAll(".sim-opp").forEach(el => el.remove());
        renderPitch();
      }

      function runSimulation() {
        stopSim();
        const xi = starters();
        const pins = Array.from(pitchEl.querySelectorAll(".player-pin"));
        const rivalRoster = window.PCFPRO && Array.isArray(window.PCFPRO.opponentPlayers) ? window.PCFPRO.opponentPlayers : [];
        const opps = OPP_COORDS.map(([ox, oy], idx) => {
          const rival = rivalRoster[idx] || {};
          const d = document.createElement("div");
          d.className = "sim-opp";
          d.textContent = rival.num || idx + 1;
          d.title = rival.name ? `#${rival.num || idx + 1} ${rival.name} · ${rival.ovr || "—"}` : `Rival #${idx + 1}`;
          d.setAttribute("aria-label", d.title);
          d.style.left = ox + "%";
          d.style.top = oy + "%";
          d.style.display = "flex";
          pitchEl.appendChild(d);
          return { el: d, ox, oy };
        });

        const hasCustomSteps = playSteps.length > 0;
        const defaultSequence = [
          { from: xi[5] || xi[1], to: xi[6] || xi[2], text: "Circulación limpia en medular..." },
          { from: xi[6] || xi[2], to: xi[8] || xi[xi.length - 1], text: "Pase filtrado al espacio ofensivo..." },
          { from: xi[8] || xi[xi.length - 1], shot: [96, 50], text: "¡Disparo a portería!" }
        ];

        ballEl.style.display = "block";
        bannerEl.style.display = "block";

        let tick = 0;
        const speedMult = simSpeed === 2 ? 1.75 : 1.0;
        const totalTicks = 90;

        simTimer = setInterval(() => {
          tick += speedMult;
          const t = Math.min(1, tick / totalTicks);
          const activeStep = hasCustomSteps
            ? playSteps[Math.min(playSteps.length - 1, Math.floor(t * playSteps.length))]
            : null;

          opps.forEach(o => {
            if (activeStep && activeStep.type === "press") {
              const engage = Math.sin(t * Math.PI) * Math.min(.42, .16 + teamPressInt * .08);
              o.x = Math.max(12, Math.min(95, o.ox + (activeStep.ex - o.ox) * engage));
              o.y = Math.max(8, Math.min(92, o.oy + (activeStep.ey - o.oy) * engage));
            } else {
              const shift = teamMarking === "Al Hombre" ? -Math.sin(t * Math.PI) * 5 : -Math.sin(t * Math.PI) * 8;
              o.x = Math.max(12, Math.min(95, o.ox + shift));
              o.y = o.oy;
            }
            o.el.style.left = o.x + "%";
            o.el.style.top = o.y + "%";
          });

          xi.forEach((p, i) => {
            const pin = pins[i];
            if (!pin) return;
            const base = getActivePos(p);
            const activeRun = playSteps.find(s => (s.type === "run" || s.type === "back") && s.fromId === p.id);
            const activeMark = playSteps.find(s => s.type === "mark" && s.fromId === p.id);
            let tx = activeRun ? activeRun.ex : Math.min(92, base.x + (p.dem === "POR" ? 0 : t * 10));
            let ty = activeRun ? activeRun.ey : base.y;
            if (activeMark) {
              const target = opps[activeMark.oppIndex];
              if (target) { tx = Math.max(8, target.x - 5); ty = target.y; }
            }
            pin.style.left = (base.x + (tx - base.x) * t) + "%";
            pin.style.top = (base.y + (ty - base.y) * t) + "%";
          });

          if (hasCustomSteps) {
            const segIdx = Math.min(playSteps.length - 1, Math.floor(t * playSteps.length));
            const segT = (t * playSteps.length) - segIdx;
            const st = playSteps[segIdx];
            const pFrom = xi.find(x => x.id === st.fromId) || xi[0];
            const startP = getActivePos(pFrom);
            const actionLabel = st.type === "press" ? "Presión colectiva"
              : st.type === "run" ? `Desmarque de ${pFrom.name}`
                : st.type === "back" ? `Repliegue de ${pFrom.name}`
                  : st.type === "mark" ? `${pFrom.name} al marcaje`
                    : st.type === "shot" ? `Tiro de ${pFrom.name}`
                      : `Pase de ${pFrom.name}`;
            bannerEl.textContent = `Jugada Ensayada · ${segIdx + 1}/${playSteps.length} · ${actionLabel}`;

            if (st.type === "mark" || st.type === "back") {
              const anchor = st.type === "mark" ? (opps[st.oppIndex] || { x: st.ex, y: st.ey }) : startP;
              ballEl.style.left = anchor.x + "%";
              ballEl.style.top = anchor.y + "%";
            } else if (segT < 0.75) {
              const localT = segT / 0.75;
              const bx = startP.x + (st.ex - startP.x) * localT;
              const by = startP.y + (st.ey - startP.y) * localT;
              ballEl.style.left = bx + "%";
              ballEl.style.top = by + "%";
            } else if (st.shotX != null) {
              const shotT = (segT - 0.75) / 0.25;
              ballEl.style.left = (st.ex + (st.shotX - st.ex) * shotT) + "%";
              ballEl.style.top = (st.ey + (st.shotY - st.ey) * shotT) + "%";
            } else {
              ballEl.style.left = st.ex + "%";
              ballEl.style.top = st.ey + "%";
            }
          } else {
            const segIdx = Math.min(defaultSequence.length - 1, Math.floor(t * defaultSequence.length));
            const segT = (t * defaultSequence.length) - segIdx;
            const step = defaultSequence[segIdx];
            bannerEl.textContent = `Sistema Base · ${step.text}`;

            const pA = getActivePos(step.from);
            const pB = step.to ? getActivePos(step.to) : { x: step.shot[0], y: step.shot[1] };
            ballEl.style.left = (pA.x + (pB.x - pA.x) * segT) + "%";
            ballEl.style.top = (pA.y + (pB.y - pA.y) * segT) + "%";
          }

          if (t >= 1) {
            bannerEl.textContent = hasCustomSteps
              ? "¡Jugada ensayada completada con éxito!"
              : "¡Acción ofensiva del sistema completada!";
            clearInterval(simTimer);
            simTimer = null;
          }
        }, 35 * (1 / (teamTempo * 0.35 + 0.3)));
      }

      // TABS & CONTROLS
      doc.querySelectorAll("#cmd-tabs .ctab").forEach(tab => {
        tab.addEventListener("click", () => {
          doc.querySelectorAll("#cmd-tabs .ctab").forEach(x => x.classList.remove("active"));
          doc.querySelectorAll(".cpane").forEach(p => p.classList.remove("active"));
          tab.classList.add("active");
          activeRightTab = tab.dataset.tab;
          const pane = doc.getElementById("tab-" + activeRightTab);
          pane.classList.add("active");
          if (!document.documentElement.classList.contains("no-anim")) {
            pane.classList.remove("is-swap");
            void pane.offsetWidth;
            pane.classList.add("is-swap");
            pane.addEventListener("animationend", () => pane.classList.remove("is-swap"), { once: true });
          }

          if (activeRightTab === "plays" && activeTool === "move") {
            activeTool = "pass";
            doc.querySelectorAll("#tool-group .tool-btn").forEach(b => b.classList.toggle("active", b.dataset.tool === activeTool));
          } else if (activeRightTab !== "plays" && (activeTool === "run" || activeTool === "pass" || activeTool === "back" || activeTool === "mark")) {
            activeTool = "move";
            doc.querySelectorAll("#tool-group .tool-btn").forEach(b => b.classList.toggle("active", b.dataset.tool === activeTool));
          }
          pendingFromPlayer = null;
          tempEndPoint = null;
          updateGuideText();
          renderPitch();
        });
      });

      doc.getElementById("btn-mode-param").addEventListener("click", () => {
        listMode = "param";
        doc.getElementById("btn-mode-param").classList.add("active");
        doc.getElementById("btn-mode-calif").classList.remove("active");
        renderSquad();
      });

      doc.getElementById("btn-mode-calif").addEventListener("click", () => {
        listMode = "calif";
        doc.getElementById("btn-mode-calif").classList.add("active");
        doc.getElementById("btn-mode-param").classList.remove("active");
        renderSquad();
      });

      doc.querySelectorAll("[data-phase]").forEach(btn => {
        btn.addEventListener("click", () => {
          doc.querySelectorAll("[data-phase]").forEach(b => b.classList.remove("active"));
          btn.classList.add("active");
          pitchPhase = btn.dataset.phase;
          renderPitch();
        });
      });

      doc.querySelectorAll("#tool-group .tool-btn").forEach(btn => {
        btn.addEventListener("click", () => {
          doc.querySelectorAll("#tool-group .tool-btn").forEach(b => b.classList.remove("active"));
          btn.classList.add("active");
          activeTool = btn.dataset.tool;
          pendingFromPlayer = null;
          tempEndPoint = null;

          if (activeTool === "run" || activeTool === "pass" || activeTool === "back" || activeTool === "mark") {
            activeRightTab = "plays";
            doc.querySelectorAll("#cmd-tabs .ctab").forEach(x => x.classList.toggle("active", x.dataset.tab === "plays"));
            doc.querySelectorAll(".cpane").forEach(p => p.classList.toggle("active", p.id === "tab-plays"));
          } else if (activeTool === "move") {
            activeRightTab = "player";
            doc.querySelectorAll("#cmd-tabs .ctab").forEach(x => x.classList.toggle("active", x.dataset.tab === "player"));
            doc.querySelectorAll(".cpane").forEach(p => p.classList.toggle("active", p.id === "tab-player"));
          }

          updateGuideText();
          renderPitch();
        });
      });

      doc.getElementById("btn-heat-off").addEventListener("click", (e) => {
        showHeatOff = !showHeatOff;
        e.currentTarget.classList.toggle("active", showHeatOff);
        renderHeatmap();
      });

      doc.getElementById("btn-heat-def").addEventListener("click", (e) => {
        showHeatDef = !showHeatDef;
        e.currentTarget.classList.toggle("active", showHeatDef);
        renderHeatmap();
      });

      doc.getElementById("btn-zones").addEventListener("click", (e) => {
        showZones = !showZones;
        e.currentTarget.classList.toggle("active", showZones);
        renderPitch();
      });

      doc.getElementById("btn-undo-pitch").addEventListener("click", applyUndo);
      doc.getElementById("btn-clear-draw").addEventListener("click", () => {
        pushHistory();
        playSteps = [];
        trapZones = [];
        pendingFromPlayer = null;
        tempEndPoint = null;
        updateGuideText();
        renderPlaysList();
        renderPitch();
      });

      doc.getElementById("btn-area-compact").addEventListener("click", () => {
        const p = squad.find(x => x.id === selectedPlayerId);
        if (!p) return;
        pushHistory();
        p.offW = 14; p.offH = 16; p.defW = 14; p.defH = 16;
        syncPlayerPanel();
        renderPitch();
      });

      doc.getElementById("btn-area-wide").addEventListener("click", () => {
        const p = squad.find(x => x.id === selectedPlayerId);
        if (!p) return;
        pushHistory();
        p.offW = 36; p.offH = 38; p.defW = 34; p.defH = 36;
        syncPlayerPanel();
        renderPitch();
      });

      doc.getElementById("btn-area-reset").addEventListener("click", () => {
        const p = squad.find(x => x.id === selectedPlayerId);
        if (!p) return;
        pushHistory();
        p.offW = 22; p.offH = 24; p.defW = 22; p.defH = 24;
        syncPlayerPanel();
        renderPitch();
      });

      doc.querySelectorAll("#duty-grid .tog-pill").forEach(btn => {
        btn.addEventListener("click", () => {
          const p = squad.find(x => x.id === selectedPlayerId);
          if (!p) return;
          pushHistory();
          p.duty = btn.dataset.duty;
          syncPlayerPanel();
          renderPitch();
        });
      });

      doc.querySelectorAll("#support-grid .tog-pill").forEach(btn => {
        btn.addEventListener("click", () => {
          doc.querySelectorAll("#support-grid .tog-pill").forEach(b => b.classList.remove("active"));
          btn.classList.add("active");
          doc.getElementById("lbl-p-support").textContent = btn.dataset.sup;
          const p = squad.find(x => x.id === selectedPlayerId);
          if (p) {
            pushHistory();
            p.support = btn.dataset.sup;
            if (btn.dataset.sup === "Desmarque Espalda") p.offX = Math.min(90, p.offX + 4);
            if (btn.dataset.sup === "Cierre de Banda") p.defW = Math.min(46, p.defW + 4);
            syncPlayerPanel();
            renderPitch();
          }
        });
      });

      [
        ["rng-off-w", "offW", "lbl-off-area"],
        ["rng-off-h", "offH", "lbl-off-area"],
        ["rng-def-w", "defW", "lbl-def-area"],
        ["rng-def-h", "defH", "lbl-def-area"]
      ].forEach(([id, key, labelId]) => {
        const control = doc.getElementById(id);
        let historySaved = false;
        control.addEventListener("input", event => {
          const player = squad.find(item => item.id === selectedPlayerId);
          if (!player) return;
          if (!historySaved) { pushHistory(); historySaved = true; }
          player[key] = Number(event.currentTarget.value);
          const label = doc.getElementById(labelId);
          if (label) label.textContent = key.startsWith("off")
            ? `${player.offW}% × ${player.offH}%`
            : `${player.defW}% × ${player.defH}%`;
          renderPitch();
        });
        control.addEventListener("change", () => { historySaved = false; });
      });

      const tempoNames = ["Lento", "Moderado", "Alto", "Vertiginoso"];
      const widthNames = ["Cerrada por Dentro", "Equilibrada", "Abierta en Bandas"];
      const pressIntNames = ["Baja", "Media", "Tras Pérdida"];
      const buildNames = ["Asociativa", "Mixta", "Directa"];

      doc.getElementById("s-tempo").addEventListener("input", (e) => {
        teamTempo = parseInt(e.target.value, 10);
        doc.getElementById("v-tempo").textContent = tempoNames[teamTempo - 1];
      });

      doc.getElementById("s-width").addEventListener("input", (e) => {
        pushHistory();
        teamWidth = parseInt(e.target.value, 10);
        doc.getElementById("v-width").textContent = widthNames[teamWidth - 1];
        renderPitch();
      });

      doc.getElementById("s-press-int").addEventListener("input", (e) => {
        teamPressInt = parseInt(e.target.value, 10);
        doc.getElementById("v-press-int").textContent = pressIntNames[teamPressInt - 1];
      });

      doc.getElementById("s-build").addEventListener("input", (e) => {
        teamBuild = parseInt(e.target.value, 10);
        doc.getElementById("v-build").textContent = buildNames[teamBuild - 1];
      });

      doc.querySelectorAll("#mark-grid .tog-pill").forEach(btn => {
        btn.addEventListener("click", () => {
          doc.querySelectorAll("#mark-grid .tog-pill").forEach(b => b.classList.remove("active"));
          btn.classList.add("active");
          teamMarking = btn.dataset.mk;
          doc.getElementById("v-mark").textContent = teamMarking;
          if (teamMarking === "Fuera de Juego") {
            pressHeight = Math.max(pressHeight, 64);
            doc.getElementById("rng-pressure").value = pressHeight;
            updatePressureUI();
            renderPitch();
          }
        });
      });

      doc.querySelectorAll("#block-grid .tog-pill").forEach(btn => {
        btn.addEventListener("click", () => {
          doc.querySelectorAll("#block-grid .tog-pill").forEach(b => b.classList.remove("active"));
          btn.classList.add("active");
          teamBlock = btn.dataset.blk;
          doc.getElementById("v-block").textContent = teamBlock;
          if (teamBlock === "Bloque Bajo") pressHeight = 32;
          else if (teamBlock === "Medio Compacto") pressHeight = 50;
          else if (teamBlock === "Presión Alta") pressHeight = 68;
          else if (teamBlock === "2v1 en Bandas") {
            teamWidth = 3;
            doc.getElementById("s-width").value = 3;
            doc.getElementById("v-width").textContent = widthNames[2];
          }
          doc.getElementById("rng-pressure").value = pressHeight;
          updatePressureUI();
          renderPitch();
        });
      });

      doc.querySelectorAll("#trans-grid .tog-pill").forEach(btn => {
        btn.addEventListener("click", () => {
          doc.querySelectorAll("#trans-grid .tog-pill").forEach(b => b.classList.remove("active"));
          btn.classList.add("active");
          teamTransition = btn.dataset.tr;
          doc.getElementById("v-trans").textContent = btn.dataset.tr;
          if (btn.dataset.tr === "Contra Directa") {
            teamTempo = 4;
            doc.getElementById("s-tempo").value = 4;
            doc.getElementById("v-tempo").textContent = tempoNames[3];
          } else if (btn.dataset.tr === "Pausa y Control") {
            teamTempo = 2;
            doc.getElementById("s-tempo").value = 2;
            doc.getElementById("v-tempo").textContent = tempoNames[1];
          }
        });
      });

      doc.getElementById("btn-auto-combo").addEventListener("click", () => {
        const xi = starters();
        const mid = xi.find(p => p.dem === "MED") || xi[5] || xi[1];
        const fwd = xi.find(p => p.dem === "DEL") || xi[8] || xi[xi.length - 1];
        pushHistory();
        playSteps = [
          { type: "run", fromId: fwd.id, toId: null, ex: 86, ey: 44, elbowX: 86, elbowY: getActivePos(fwd).y, shotX: null, shotY: null },
          { type: "pass", fromId: mid.id, toId: fwd.id, ex: 86, ey: 44, elbowX: 86, elbowY: getActivePos(mid).y, shotX: 97, shotY: 50 }
        ];
        updateGuideText();
        renderPlaysList();
        renderPitch();
      });

      doc.getElementById("btn-clear-steps-only").addEventListener("click", () => {
        if (!playSteps.length) return;
        pushHistory();
        playSteps = [];
        pendingFromPlayer = null;
        tempEndPoint = null;
        updateGuideText();
        renderPlaysList();
        renderPitch();
      });

      doc.getElementById("btn-pop-step").addEventListener("click", () => {
        if (!playSteps.length) return;
        pushHistory();
        playSteps.pop();
        updateGuideText();
        renderPlaysList();
        renderPitch();
      });

      doc.getElementById("btn-test-play").addEventListener("click", runSimulation);
      doc.getElementById("btn-sim-run").addEventListener("click", runSimulation);
      doc.getElementById("btn-sim-stop").addEventListener("click", stopSim);
      doc.getElementById("btn-sim-spd").addEventListener("click", (e) => {
        simSpeed = simSpeed === 1 ? 2 : 1;
        e.currentTarget.textContent = simSpeed + "x";
      });

      // MODALS
      let analystReturnFocus = null;
      let analystAvatar = { photo: "", initials: "SE" };
      const modalCloseTimers = new WeakMap();
      const modalCloseCallbacks = new WeakMap();
      const modalMotionEnabled = () => !document.documentElement.classList.contains("no-anim");
      const modalMotionMs = () => {
        const value = getComputedStyle(document.documentElement).getPropertyValue("--t-dur").trim();
        const amount = Number.parseFloat(value);
        if (!Number.isFinite(amount)) return 700;
        return value.endsWith("ms") ? amount : amount * 1000;
      };
      function finishModalClose(modal) {
        const timer = modalCloseTimers.get(modal);
        if (timer) clearTimeout(timer);
        modalCloseTimers.delete(modal);
        const afterClose = modalCloseCallbacks.get(modal);
        modalCloseCallbacks.delete(modal);
        modal.classList.remove("open", "is-entering", "is-leaving");
        const id = modal.id;
        if (id === "modal-analyst" && analystReturnFocus && typeof analystReturnFocus.focus === "function") {
          analystReturnFocus.focus();
        }
        if (id === "modal-training" && trainingReturnFocus && typeof trainingReturnFocus.focus === "function") {
          trainingReturnFocus.focus();
        }
        if (typeof afterClose === "function") afterClose();
      }
      function openModal(id) {
        const modal = doc.getElementById(id);
        if (!modal) return;
        const timer = modalCloseTimers.get(modal);
        if (timer) clearTimeout(timer);
        modalCloseTimers.delete(modal);
        modalCloseCallbacks.delete(modal);
        modal.classList.remove("is-entering", "is-leaving");
        modal.classList.add("open");
        if (modalMotionEnabled()) {
          void modal.offsetWidth;
          modal.classList.add("is-entering");
        }
      }
      function closeModal(id, afterClose = null) {
        const modal = doc.getElementById(id);
        if (!modal || !modal.classList.contains("open")) {
          if (typeof afterClose === "function") afterClose();
          return;
        }
        if (modal.classList.contains("is-leaving")) {
          if (typeof afterClose === "function") modalCloseCallbacks.set(modal, afterClose);
          return;
        }
        modalCloseCallbacks.set(modal, afterClose);
        if (!modalMotionEnabled()) {
          finishModalClose(modal);
          return;
        }
        modal.classList.remove("is-entering");
        void modal.offsetWidth;
        modal.classList.add("is-leaving");
        modalCloseTimers.set(modal, setTimeout(() => finishModalClose(modal), modalMotionMs() + 100));
      }

      function analystPerson() {
        return window.PCFPRO && window.PCFPRO.state ? window.PCFPRO.state.assistant || null : null;
      }

      function analystLevel() {
        const person = analystPerson();
        return Math.max(0, Math.min(5, Math.round((Number(person && person.level) || 0) * 2) / 2));
      }

      function analystHasSpecialty() {
        const person = analystPerson();
        return !!(person && (person.hasTacticalAnalyst || person.specialtyId === "analista_tactico" || person.specialty === "Analista táctico"));
      }

      function fitnessCoachPerson() {
        return window.PCFPRO && window.PCFPRO.state ? window.PCFPRO.state.fitnessCoach || null : null;
      }

      /* Especialidades por área (T2, docs/TACTICA-ESPECIALIDADES.md):
         reconciliación del spec §04.7 con los ids reales de staffdef.
         analista_tactico cubre estructura (defensiva) y rival (analisis);
         estratega la creación ofensiva; ayudante el desarrollo; la física
         depende del preparador contratado — staff complementario, no el
         segundo. motivador no tiene área de catálogo: su efecto real es
         la moral del vestuario y fingirla aquí sería decorativo. */
      const ADVISOR_AREA_BY_TOPIC = {
        ataque: "ofensiva", jugadas: "ofensiva", asociaciones: "ofensiva",
        defensa: "defensiva", dual: "defensiva",
        energia: "fisica",
        roles: "desarrollo",
        rival: "analisis"
      };

      function analystCoverage() {
        const person = analystPerson();
        const spec = person && person.specialtyId || "";
        const legacy = !!analystHasSpecialty();
        /* Empleados F3.6 — unión documentada (matriz C1): la cobertura de
           escuela por la vía spec de siempre — el contrato T2 intacto que
           sus harness ejercitan por cirugía de specialtyId — MÁS la
           extensión del árbol de aprendizajes: los nodos investigados por
           el segundo amplían su cobertura fuera de su escuela. El boost lo
           siembra app.js desde las claves asesor_* del árbol y solo existe
           con conocimiento investigado (las anclas compat no lo producen):
           en la partida fresca la vía spec sigue mandando sola. */
        const boost = person && person.coverageBoost || {};
        return {
          analisis: legacy || !!boost.analisis,
          defensiva: legacy || !!boost.defensiva,
          ofensiva: spec === "estratega" || !!boost.ofensiva,
          desarrollo: spec === "ayudante" || !!boost.desarrollo,
          fisica: !!fitnessCoachPerson()
        };
      }

      function analystAreaCovered(topic) {
        const area = ADVISOR_AREA_BY_TOPIC[topic];
        return !!(area && analystCoverage()[area]);
      }

      /* Nivel efectivo por tema: en el área cubierta el especialista lee
         como si tuviera un nivel más (tope 5). Nunca cierra acceso por
         debajo — sin cobertura el nivel es exactamente el real. */
      function analystEffectiveLevel(topic) {
        return Math.min(5, analystLevel() + (topic && analystAreaCovered(topic) ? 1 : 0));
      }

      function advisorIntentArea(intent) {
        return intent === "press" || intent === "press-band" || intent === "trap" ? "defensiva" : "ofensiva";
      }

      function updateAnalystStepCount() {
        const count = doc.getElementById("analyst-step-count");
        const simulate = doc.getElementById("analyst-simulate");
        const saved = doc.getElementById("analyst-saved");
        if (!count || !simulate) return;
        const basic = ADVISOR_BASIC_TOPICS.has(analystTopic);
        const userChoices = analystChat.filter(item => item.role === "user").length;
        const seen = Object.keys(analystCardState).length;
        count.textContent = basic
          ? analystTopic === "jugadas" && playSteps.length
            ? `${playSteps.length} ${playSteps.length === 1 ? "paso ensayado" : "pasos ensayados"} en la pizarra.`
            : "Elige una idea y pulsa «Aplicar cambio»."
          : `${playSteps.length} ${playSteps.length === 1 ? "paso" : "pasos"} · ${seen} ${seen === 1 ? "propuesta vista" : "propuestas vistas"} · ${userChoices} ${userChoices === 1 ? "elección" : "elecciones"}`;
        if (saved) {
          saved.textContent = analystSavedView ? "← Propuestas" : `Guardadas (${analystSaved.length})`;
          saved.classList.toggle("gold", analystSavedView);
          saved.hidden = basic;
        }
        simulate.disabled = playSteps.length === 0;
        simulate.textContent = playSteps.length ? `Simular todo (${playSteps.length})` : "Simular secuencia";
        simulate.hidden = basic && analystTopic !== "jugadas";
      }

      function persistAnalystChat() {
        if (window.PCFPRO && typeof window.PCFPRO.snapshot === "function") window.PCFPRO.snapshot();
      }

      function commitAppliedTacticalChange() {
        const bridge = window.PCFPRO;
        if (!bridge) return null;
        if (typeof bridge.snapshot === "function") bridge.snapshot();
        if (typeof bridge.onTacticalCommit === "function") return bridge.onTacticalCommit() === true;
        if (typeof bridge.onStateChange === "function") bridge.onStateChange();
        return null;
      }

      function reportTacticalSaveFailure() {
        if (window.PCFPRO?.managerReady) {
          addAnalystMessage("assistant", "El cambio está aplicado, pero no se pudo guardar automáticamente.", analystTopic, "GUARDADO PENDIENTE");
        }
      }

      function syncAnalystViewportMode() {
        let width = hostEl ? hostEl.clientWidth : window.innerWidth;
        let height = hostEl ? hostEl.clientHeight : window.innerHeight;
        try {
          width = Math.min(width, window.parent.innerWidth || width);
          height = Math.min(height, window.parent.innerHeight || height);
        } catch (error) { /* el modo independiente usa el viewport local */ }
        const compact = width <= 1100 || height <= 650;
        doc.getElementById("analyst-dialog")?.classList.toggle("analyst-compact", compact);
        return compact;
      }

      function renderAnalystChat() {
        const log = doc.getElementById("analyst-chat-log");
        if (!log) return;
        log.replaceChildren();
        const thread = analystChat.filter(item => (item.topic || "diagnostico") === analystTopic);
        const opening = thread.find(item => item.meta === "LECTURA INICIAL");
        const compact = syncAnalystViewportMode();
        const recent = thread.filter(item => item !== opening).slice(-2);
        const messages = compact ? recent : opening ? [opening, ...recent] : recent;
        messages.forEach(item => {
          const bubble = document.createElement("div");
          bubble.className = `analyst-message${item.role === "user" ? " analyst-message--user" : ""}`;
          if (item.role !== "user") {
            const avatar = document.createElement("span");
            avatar.className = "analyst-message-avatar";
            avatar.setAttribute("aria-hidden", "true");
            if (analystAvatar.photo) {
              const img = document.createElement("img");
              img.src = analystAvatar.photo;
              img.alt = "";
              avatar.appendChild(img);
            } else avatar.textContent = analystAvatar.initials;
            bubble.appendChild(avatar);
          }
          const column = document.createElement("span");
          const meta = document.createElement("span");
          meta.className = "analyst-message-meta";
          meta.textContent = item.role === "user" ? "TÚ" : item.meta || (analystAvatar.name || "SEGUNDO ENTRENADOR");
          const body = document.createElement("span");
          body.textContent = item.text;
          column.append(meta, body);
          bubble.appendChild(column);
          log.appendChild(bubble);
        });
        log.scrollTop = log.scrollHeight;
        updateAnalystStepCount();
      }

      function addAnalystMessage(role, text, topic = analystTopic, meta = "") {
        analystChat.push({ role, topic, meta, text: String(text || "").slice(0, 700) });
        if (analystChat.length > 36) {
          const openings = analystChat.filter(item => item.meta === "LECTURA INICIAL").slice(-6);
          const recent = analystChat.filter(item => item.meta !== "LECTURA INICIAL").slice(-30);
          analystChat = [...openings, ...recent];
        }
        if (topic === analystTopic) renderAnalystChat();
        updateAnalystStepCount();
        persistAnalystChat();
      }

      function analystPlayers() {
        const xi = starters();
        const available = xi.filter(player => player.dem !== "POR");
        const best = (list, score, avoidId = null) => {
          const candidates = list.filter(player => player && player.id !== avoidId);
          const pool = candidates.length ? candidates : list.filter(Boolean);
          return pool.slice().sort((a, b) => score(b) - score(a))[0] || xi[0] || null;
        };
        const midfield = xi.filter(player => player.dem === "MED");
        const forwards = xi.filter(player => player.dem === "DEL");
        const defenders = xi.filter(player => player.dem === "DEF");
        const passer = best(midfield.length ? midfield : available, player => Number(player.pa) || Number(player.me) || 0);
        const shooter = best(forwards.length ? forwards : available, player => Number(player.rm) * 1.2 + Number(player.me) || 0);
        const runnerPool = [...forwards, ...midfield].length ? [...forwards, ...midfield] : available;
        const runner = best(runnerPool, player => (Number(player.ve) || 0) + (Number(player.rg) || 0) * .35);
        const presserPool = [...midfield, ...defenders].length ? [...midfield, ...defenders] : available;
        const presser = best(presserPool, player => (Number(player.de) || 0) + (Number(player.re) || 0) * .35);
        const overlapPool = defenders.length ? defenders : midfield;
        const overlap = best(overlapPool, player => Number(player.ve) || Number(player.me) || 0, runner && runner.id);
        const receiver = best(midfield.length ? midfield : available, player => Number(player.pa) + Number(player.rg) * .2, passer && passer.id);
        return { xi, passer, receiver, runner, shooter, presser, overlap };
      }

      function formationLineProfile(preset) {
        const shape = String(preset && preset.id || "").match(/^\d+(?:-\d+)+/)?.[0];
        const lines = shape ? shape.split("-").map(Number) : [];
        if (lines.length < 3 || lines.reduce((sum, value) => sum + value, 0) !== 10) return null;
        return {
          def: lines[0],
          mid: lines.slice(1, -1).reduce((sum, value) => sum + value, 0),
          att: lines[lines.length - 1]
        };
      }

      function advisorFormationFit(preset) {
        const lines = formationLineProfile(preset);
        if (!lines) return null;
        const roster = squad.filter(player => ["DEF", "MED", "DEL"].includes(player.dem));
        const groups = { DEF: [], MED: [], DEL: [] };
        roster.forEach(player => groups[player.dem].push(player));
        const needs = { DEF: lines.def, MED: lines.mid, DEL: lines.att };
        const ability = (player, group) => {
          const value = group === "DEF"
            ? .45 * Number(player.de || 0) + .25 * Number(player.ve || 0) + .2 * Number(player.pa || 0) + .1 * Number(player.en || 0)
            : group === "MED"
              ? .4 * Number(player.pa || 0) + .25 * Number(player.de || 0) + .2 * Number(player.ve || 0) + .15 * Number(player.en || 0)
              : .4 * Number(player.rm || 0) + .3 * Number(player.ve || 0) + .2 * Number(player.pa || 0) + .1 * Number(player.en || 0);
          return Math.max(0, Math.min(100, value));
        };
        let filled = 0;
        let qualitySum = 0;
        Object.entries(needs).forEach(([group, need]) => {
          const selected = groups[group].slice().sort((a, b) => ability(b, group) - ability(a, group)).slice(0, need);
          filled += selected.length;
          qualitySum += selected.reduce((sum, player) => sum + ability(player, group), 0);
        });
        const shortage = 10 - filled;
        const quality = filled ? qualitySum / filled : 0;
        return {
          lines,
          counts: { DEF: groups.DEF.length, MED: groups.MED.length, DEL: groups.DEL.length },
          filled,
          score: Math.max(0, Math.round((filled / 10) * 70 + quality * .3 - shortage * 7))
        };
      }

      function analystContextData() {
        const manager = window.PCFPRO && window.PCFPRO.state || {};
        const active = Number(manager.activeSlot) || 0;
        const slot = manager.slots && manager.slots[active] || {};
        const board = manager.boardSlots && manager.boardSlots[active] || {};
        const preset = tacticsCatalog.find(item => item.id === board.formationPreset);
        const opponentPlayers = window.PCFPRO && Array.isArray(window.PCFPRO.opponentPlayers)
          ? window.PCFPRO.opponentPlayers.filter(player => player && Number(player.id) !== 101) : [];
        const opponentStar = opponentPlayers.slice().sort((a, b) => (Number(b.ovr) || 0) - (Number(a.ovr) || 0))[0] || null;
        const formation = preset?.name || slot.formation || selectedPredefId || "Sistema actual";
        const laneNames = attackLanes.map((enabled, index) => enabled ? ["izquierda", "centro", "derecha"][index] : null).filter(Boolean);
        return {
          formation: String(formation),
          rival: manager.awayName && manager.awayName !== "Rival" ? String(manager.awayName) : "",
          rivalStar: opponentStar && {
            name: String(opponentStar.name || `#${opponentStar.num}`),
            num: opponentStar.num,
            ovr: Number(opponentStar.ovr) || 0
          },
          plan: ["A", "B", "C"][active] || "A",
          lanes: laneNames.length ? laneNames.join(" · ") : "sin carril preferente",
          transition: teamTransition,
          pressure: pressHeight,
          block: teamBlock,
          intensity: teamPressInt,
          width: ["Estrecha", "Equilibrada", "Ancha"][teamWidth - 1],
          build: ["Asociativa", "Mixta", "Directa"][teamBuild - 1],
          phase: pitchPhase
        };
      }

      function advisorMessageMentionsOpponent(message, opponentName) {
        const normalize = value => String(value || "").toLocaleLowerCase("es")
          .normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9 ]/g, " ").trim();
        const text = normalize(message);
        const opponentTokens = normalize(opponentName).split(/\s+/).filter(token => token.length >= 4);
        return /\b(?:rival(?:es)?|oponente(?:s)?|adversario(?:s)?|proximo partido|informe rival)\b/.test(text)
          || opponentTokens.some(token => new RegExp(`\\b${token}\\b`).test(text));
      }

      function renderAnalystContext() {
        const host = doc.getElementById("analyst-context");
        if (!host) return;
        const context = analystContextData();
        const items = [
          ["Sistema", context.formation],
          ["Plan", context.plan],
          ["Presión", `${context.pressure}% · ${context.intensity}/3`],
          ["Transición", context.transition]
        ];
        host.replaceChildren();
        items.forEach(([label, value]) => {
          const chip = document.createElement("span");
          const key = document.createElement("b");
          key.textContent = `${label}: `;
          chip.append(key, document.createTextNode(value));
          host.appendChild(chip);
        });
      }

      function advisorContextKey() {
        const manager = window.PCFPRO && window.PCFPRO.state || {};
        const active = Number(manager.activeSlot) || 0;
        const slot = manager.slots && manager.slots[active] || {};
        const board = manager.boardSlots && manager.boardSlots[active] || {};
        return JSON.stringify({
          plan: active,
          formation: board.formationPreset || slot.formation || selectedPredefId,
          phase: pitchPhase,
          lanes: attackLanes,
          tempo: teamTempo,
          width: teamWidth,
          press: teamPressInt,
          height: pressHeight,
          build: teamBuild,
          marking: teamMarking,
          block: teamBlock,
          transition: teamTransition,
          roster: squad.map(player => [
            player.id, player.dem,
            Math.round(player.pa || 0), Math.round(player.de || 0),
            Math.round(player.ve || 0), Math.round(player.rm || 0),
            Math.round(player.en || 0)
          ]).sort((a, b) => String(a[0]).localeCompare(String(b[0]))),
          roles: starters().map(player => [player.id, player.role, player.duty, player.support,
            Math.round(getOffPos(player).x), Math.round(getOffPos(player).y),
            Math.round(getDefPos(player).x), Math.round(getDefPos(player).y),
            Math.round(player.pa || 0), Math.round(player.de || 0), Math.round(player.ve || 0),
            Math.round(player.rm || 0), Math.round(player.en || 0)]),
          steps: playSteps.map(step => [step.type, step.fromId, step.toId, Math.round(step.ex), Math.round(step.ey)])
        });
      }

      function advisorHash(value) {
        let hash = 2166136261;
        for (const char of String(value)) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619);
        return (hash >>> 0).toString(36);
      }

      function advisorPick(list, key) {
        return list[parseInt(advisorHash(key), 36) % list.length];
      }

      function advisorCard(topic, kind, parts, title, body, action, options = {}) {
        const base = `${topic}:${kind}:${parts.join(":")}`;
        return {
          id: base,
          topic,
          kind,
          title,
          body,
          action,
          tags: Array.isArray(options.tags) ? options.tags : [],
          players: Array.isArray(options.players) ? options.players : (action && Array.isArray(action.mentionedIds) ? action.mentionedIds : []),
          evidence: options.evidence || "",
          benefit: options.benefit || "",
          risk: options.risk || "",
          motor: options.motor || "",
          severity: options.severity || "normal",
          level: options.level || 0,
          basis: options.basis || "Lectura del equipo",
          anchor: advisorAnchorFor(action),
          contextKey: advisorHash(advisorContextKey())
        };
      }

      function suggestedRole(player) {
        if (player.dem === "POR") return "POR";
        if (player.dem === "DEF") return (Number(player.pa) || 0) >= 78 ? "SAL" : "MAR";
        if (player.dem === "MED") {
          if ((Number(player.de) || 0) >= 82) return "PIV";
          if ((Number(player.pa) || 0) >= 82) return "ORG";
          return "TOD";
        }
        if ((Number(player.rm) || 0) >= 82) return "CAZ";
        if ((Number(player.pa) || 0) >= 78) return "F9";
        return (Number(player.ve) || 0) >= 82 ? "EXA" : "OBJ";
      }

      function analystFindings() {
        const xi = starters();
        const findings = [];
        const add = (id, title, body, action, severity = "warning", tags = []) => findings.push({
          id: `finding:${id}`,
          topic: "diagnostico",
          kind: "finding",
          title,
          body,
          action,
          tags,
          players: action
            ? [...new Set([...(Array.isArray(action.mentionedIds) ? action.mentionedIds : []), action.playerId, action.otherId].filter(Boolean))]
            : [],
          evidence: "",
          benefit: "",
          risk: "",
          motor: "",
          severity,
          level: 0,
          contextKey: advisorHash(advisorContextKey()),
          basis: "Anomalía detectada"
        });
        const keepers = xi.filter(player => player.dem === "POR");
        if (keepers.length !== 1) {
          add(`keepers:${keepers.length}`, "Revisa la cobertura de portería",
            `El once táctico tiene ${keepers.length} porteros naturales; conviene comprobar la primera posición antes de cerrar el plan.`,
            { kind: "phase", value: "dual" }, "critical");
        }

        xi.forEach(player => {
          const family = ROLE_FAMILY[player.role];
          const eligible = ROLE_FOR_DEM[player.dem] || [];
          const mismatch = family && family !== (player.dem === "DEL" ? "ATT" : player.dem);
          if (mismatch || (family && !eligible.includes(player.role))) {
            const nextRole = suggestedRole(player);
            add(`role:${player.id}:${player.role}:${nextRole}`, `Rol a revisar: ${player.name}`,
              `${player.name} aparece como ${player.dem} y está configurado como ${PRO_ROLES[player.role]?.name || player.role}. Sus atributos sugieren probar ${PRO_ROLES[nextRole].name}.`,
              { kind: "role", playerId: player.id, role: nextRole });
          }
          if (Number(player.en) > 0 && Number(player.en) < 52) {
            add(`energy:${player.id}`, `Carga física: ${player.name}`,
              `Su energía está en ${Math.round(player.en)}%. El ritmo y la presión elegidos pueden dejarle sin recorrido; revisa su área o el bloque.`,
              { kind: "pressure", block: "Medio Compacto", intensity: 2, height: 50 }, "critical");
          }
        });

        const fieldPlayers = xi.filter(player => player.dem !== "POR");
        const lineCounts = ["DEF", "MED", "DEL"].map(dem => fieldPlayers.filter(player => player.dem === dem).length);
        if (lineCounts[0] < 2 || lineCounts[0] > 5 || lineCounts[2] === 0 || lineCounts[2] > 4) {
          add(`shape:${lineCounts.join("-")}`, "El reparto de líneas es poco habitual",
            `El once queda en ${lineCounts[0]} defensas, ${lineCounts[1]} medios y ${lineCounts[2]} delanteros naturales. La geometría del ${analystContextData().formation} merece una segunda mirada.`,
            { kind: "phase", value: "dual" }, "warning");
        }
        const slowDefender = fieldPlayers.filter(player => player.dem === "DEF")
          .sort((a, b) => (Number(a.ve) || 0) - (Number(b.ve) || 0))[0];
        if (slowDefender && pressHeight >= 62 && (Number(slowDefender.ve) || 0) < 58) {
          add(`slow-high-line:${slowDefender.id}`, `Espalda expuesta para ${slowDefender.name}`,
            `${slowDefender.name} tiene VEL ${Math.round(Number(slowDefender.ve) || 0)} y la línea está en ${pressHeight}%. Si el rival supera la primera presión, ese espacio puede ser difícil de defender.`,
            { kind: "pressure", block: "Medio Compacto", intensity: 2, height: 50 });
        }
        const lineAverage = dem => {
          const list = fieldPlayers.filter(player => player.dem === dem);
          return list.length ? list.reduce((sum, player) => sum + getDefPos(player).x, 0) / list.length : null;
        };
        const defLine = lineAverage("DEF"), midLine = lineAverage("MED");
        if (defLine != null && midLine != null && defLine > midLine + 8) {
          add("line-order", "La línea defensiva queda por delante del medio",
            `En repliegue, la media de los defensas está ${Math.round(defLine - midLine)} puntos más avanzada que la de los medios. Comprueba el modo Dual y acerca una de las líneas para no regalar el pasillo interior.`,
            { kind: "phase", value: "dual" });
        }
        if (lineCounts[2] === 1 && lineCounts[1] > 0) {
          const striker = fieldPlayers.find(player => player.dem === "DEL");
          const support = fieldPlayers.filter(player => player.dem === "MED");
          const strikerX = striker ? getOffPos(striker).x : 0;
          const nearestSupport = support.reduce((best, player) => Math.min(best, Math.abs(strikerX - getOffPos(player).x)), Infinity);
          if (nearestSupport > 32 && teamTransition === "Contra Directa") {
            add(`isolated:${striker.id}`, `El punta puede quedar aislado`,
              `${striker.name} está a ${Math.round(nearestSupport)} puntos del medio más cercano y la transición es directa. Un apoyo más corto puede evitar que la primera salida vuelva enseguida al rival.`,
              { kind: "transition", value: "Pausa y Control" });
          }
        }

        if (!attackLanes.some(Boolean)) {
          add("lanes:none", "No hay carril de ataque habilitado",
            "La pizarra no tiene ninguna zona preferente; una salida o un desmarque no sabrá hacia dónde orientar la ventaja.",
            { kind: "lane", lane: 1 }, "critical");
        }
        if (teamWidth === 1 && attackLanes[0] && attackLanes[2]) {
          add("width:both-wings-narrow", "Buscas las dos bandas con anchura estrecha",
            "Están habilitados ambos carriles exteriores, pero el equipo se dibuja muy cerrado. Abre un punto la anchura o concentra la prioridad en un solo lado.",
            { kind: "width", value: 3 });
        }
        if (teamBlock === "Presión Alta" && pressHeight < 58) {
          add("block:high", "Bloque y altura no coinciden",
            `El bloque figura como presión alta, pero la línea está en ${pressHeight}%. Sube la altura o elige un bloque más prudente para no partir al equipo.`,
            { kind: "pressure", block: "Presión Alta", intensity: 3, height: 68 });
        } else if (teamBlock === "Bloque Bajo" && pressHeight > 48) {
          add("block:low", "La línea queda por delante del bloque",
            `Has pedido bloque bajo con la presión en ${pressHeight}%. Acerca la línea a tu área para que las dos instrucciones se apoyen.`,
            { kind: "pressure", block: "Bloque Bajo", intensity: 1, height: 34 });
        }
        if (teamPressInt === 1 && teamBlock === "Presión Alta") {
          add("press:low-intensity", "La presión alta está en intensidad baja",
            "El bloque salta arriba, pero la intensidad está al mínimo. Si buscas robar pronto, coordina ambos ajustes; si no, baja el bloque.",
            { kind: "pressure", block: "Presión Alta", intensity: 3, height: Math.max(62, pressHeight) });
        }
        /* Fase 4 (spec §04/§08): trampa sin línea, exposición en
           transición, encaje posicional, cobertura de marcaje y
           confianza del dato. */
        if (teamMarking === "Fuera de Juego" && pressHeight < 58) {
          add("marking:trap-low-line", "Trampa de fuera de juego sin línea alta",
            `La trampa pide una línea adelantada y la presión está en ${pressHeight}%. Sin ella, los pases a la espalda encuentran pradera — el motor lo cobra directamente en el informe.`,
            { kind: "pressure", block: "Presión Alta", intensity: 3, height: 64 }, "critical");
        }
        if (teamMarking === "Al Hombre") {
          const assigned = playSteps.filter(step => step.type === "mark").length;
          if (assigned < 2) {
            add("mark:coverage", "Marcaje al hombre sin asignaciones",
              `El modo al hombre intensifica cada duelo y cobra su coste; pero solo hay ${assigned} objetivos señalados. Usa la herramienta Marcaje sobre las chapas rivales para repartir las referencias peligrosas.`,
              { kind: "phase", value: "defense" });
          }
        }
        const committed = xi.filter(player => player.duty === "Subir al Ataque" || player.duty === "Libertad Total"
          || playSteps.some(step => (step.type === "run" || step.type === "pass") && step.fromId === player.id));
        const covered = xi.filter(player => player.dem === "POR" || player.duty === "Quedarse Atrás"
          || playSteps.some(step => step.type === "back" && step.fromId === player.id)
          || (player.dem === "DEF" && player.duty !== "Subir al Ataque" && player.duty !== "Libertad Total"));
        if (committed.length >= 6 && covered.length <= 3) {
          add("exposure:transition", "Sobrecarga sin cobertura en la transición",
            `${committed.length} jugadores tienen órdenes ofensivas y solo ${covered.length} conservan tarea de cobertura. Si se pierde el balón arriba, la contra rival llega antes que el relevo.`,
            { kind: "phase", value: "dual" }, "critical");
        }
        xi.forEach(player => {
          if (!player.naturalZone || player.dem === "POR") return;
          const off = getOffPos(player);
          const dist = Math.hypot(player.naturalZone.x * 100 - off.x, (player.naturalZone.y * 100 - off.y) * .72);
          if (dist > 26) {
            add(`affinity:${player.id}`, `${player.name} juega lejos de su zona`,
              `Su dibujo de ataque queda a ${Math.round(dist)} puntos de su zona natural; el motor cobra afinidad y baja su media efectiva. Acércalo o acepta el coste con conocimiento.`,
              { kind: "position", playerId: player.id, mentionedIds: [player.id] }, dist > 34 ? "critical" : "warning");
          }
        });
        /* Fuera de puesto — réplica verbatim del fit() de alipro.js, la
           insignia «▲/◆» de Alineación: el código fino de la plaza
           (slotFine de la semilla) contra la demarcación fina del jugador
           (naturalFine/secFines, evidencia pf/pf2 ya en vocabulario PCF),
           con secundarias, misma zona → natural y banda contraria al 80%.
           Solo el nivel «out» genera aviso — la secundaria (◆ −4%) es un
           coste menor asumido. La guarda de afinidad evita duplicar: si el
           dibujo ya lo alejó de su zona, ese aviso cubre el caso. */
        const ZONE_NAME = { DEF: "defensa", MED: "centrocampo", DEL: "delantera" };
        const ZONA_DE = { POR: "POR", LD: "DEF", LI: "DEF", DFC: "DEF", DEF: "DEF", ED: "DEL", EI: "DEL", DC: "DEL", DEL: "DEL", MED: "MED", MC: "MED", MCD: "MED", MD: "MED", MI: "MED", MP: "MED" };
        const zonaDe = code => ZONA_DE[code] || "MED";
        const SIDE_BAND = { LD: "R", MD: "R", ED: "R", LI: "L", MI: "L", EI: "L" };
        /* El código fino de la plaza se resuelve contra la formación que
           declara el plan ACTIVO (slotFines de la semilla, claves = nombres
           de D.formations), no contra la de arranque — dos planes pueden
           jugar sistemas distintos. La etiqueta puede llegar como id de
           preset del catálogo: se normaliza como onApplyPredefined. */
        const finesMap = (window.PCFPRO && window.PCFPRO.state && window.PCFPRO.state.slotFines) || {};
        const planBoard = ((managerState.boardSlots || [])[managerState.activeSlot]) || {};
        const planLabel = String(planBoard.formationPreset
          || ((managerState.slots || [])[managerState.activeSlot] || {}).formation || "");
        const normForm = value => String(value || "").toLowerCase().normalize("NFD")
          .replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]/g, "");
        const finesKey = Object.keys(finesMap).find(key => normForm(key) === normForm(planLabel))
          || Object.keys(finesMap).find(key => {
            const code = normForm((planLabel.match(/^\d+(?:-\d+)*/) || [""])[0]);
            return code && normForm(key).startsWith(code);
          });
        const planFines = finesKey ? finesMap[finesKey] : null;
        xi.forEach((player, slotIndex) => {
          const slot = (planFines && planFines[slotIndex]) || player.slotFine;
          if (!slot || slot === "POR") return;
          if (findings.some(item => item.id === `finding:affinity:${player.id}`)) return;
          const pr = player.naturalFine || player.dem;
          const sec = player.secFines || [];
          if (pr === slot || sec.includes(slot)) return;
          const banda = !!(SIDE_BAND[pr] && SIDE_BAND[slot] && SIDE_BAND[pr] !== SIDE_BAND[slot]);
          if (!banda && (zonaDe(pr) === zonaDe(slot) || sec.some(code => zonaDe(code) === zonaDe(slot)))) return;
          const demName = ZONE_NAME[zonaDe(slot)] || "otra línea";
          add(`dem:${player.id}`, `${player.name} figura fuera de puesto`,
            `Su posición natural es ${pr} y la plaza asignada es ${slot}: el motor le cobra el ${banda ? 80 : 86}% como la insignia «▲ ${pr}→${slot}» de Alineación, aunque el dibujo le deje cerca de su zona. Reentrenarlo para ${demName} convierte la adaptación en permanente.`,
            { kind: "retrain", playerId: player.id, dem: zonaDe(slot), demFine: slot, mentionedIds: [player.id] },
            banda ? "critical" : "warning");
        });
        if (playSteps.some(step => step.type === "pass" && step.fromId != null && step.fromId === step.toId)) {
          add("play:self-pass", "Hay un pase al mismo jugador",
            "Una de las acciones devuelve el balón al propio pasador. Cambia el receptor o convierte ese paso en conducción antes de simular.",
            { kind: "phase", value: "attack" }, "critical");
        }
        if (fieldPlayers.length > 1) {
          const close = [];
          const positions = fieldPlayers.map(player => ({ player, pos: getActivePos(player) }));
          for (let i = 0; i < positions.length; i++) for (let j = i + 1; j < positions.length; j++) {
            const a = positions[i], b = positions[j];
            if (Math.hypot(a.pos.x - b.pos.x, (a.pos.y - b.pos.y) * .72) < 5.2) close.push([a.player, b.player]);
          }
          const pair = close[0];
          if (pair) {
            add(`close:${pair[0].id}:${pair[1].id}`, "Dos jugadores ocupan el mismo pasillo",
              `${pair[0].name} y ${pair[1].name} parten casi de la misma zona en ${pitchPhase === "defense" ? "defensa" : "ataque"}. Sepáralos un poco para que la línea de pase no se cierre.`,
              { kind: "phase", value: "dual" });
          }
        }
        return findings;
      }

      function updateAnalystHomeSummary() {
        const signal = doc.getElementById("assistant-signal");
        const count = doc.getElementById("assistant-alert-count");
        const text = doc.getElementById("assistant-alert-text");
        if (!signal || !count || !text || !(window.PCFPRO && window.PCFPRO.state?.assistant)) return;
        const findings = analystFindings();
        const critical = findings.some(item => item.severity === "critical");
        signal.dataset.severity = findings.length ? (critical ? "critical" : "warning") : "clear";
        count.textContent = findings.length ? `${findings.length} ${findings.length === 1 ? "AVISO" : "AVISOS"}` : "LECTURA";
        text.textContent = findings[0]?.title || `Sin incoherencias claras · nivel ${String(analystLevel()).replace(".", ",")} / 5`;
      }

      function advisorCopy(key, fact) {
        const starts = [
          "La lectura que mejor encaja ahora:",
          "Por los perfiles que tienes, probaría esto:",
          "Viendo el dibujo actual, la opción más limpia es:",
          "Mi propuesta para este plan sería:"
        ];
        const reasons = [
          "La idea aprovecha los atributos que ya tienes sin forzar una posición nueva.",
          "Así creas una segunda línea de apoyo y mantienes una salida de seguridad.",
          "La ventaja está en coordinar la distancia entre el primer pase y la ruptura.",
          "Conservas la estructura y cambias solo el detalle que puede darte espacio."
        ];
        return `${advisorPick(starts, key)} ${fact} ${advisorPick(reasons, `${key}:reason`)}`;
      }

      /* ————— Estados de propuesta (T3, docs/TACTICA-ESTADOS.md) —————
         Ciclo de vida del spec §04.9: nueva (sin registro) → mostrada →
         guardada/aplicada/descartada, con incompatibilidad reevaluable
         de las guardadas y regreso contextual de las decididas. */

      function advisorSetState(id, state, extra = {}) {
        analystCardState[id] = { state, seq: ++analystStateSeq, ...extra };
        const keys = Object.keys(analystCardState);
        if (keys.length > 2000) {
          const entries = keys.map(key => [key, analystCardState[key]]);
          const bySeq = (a, b) => a[1].seq - b[1].seq;
          const shown = entries.filter(([, entry]) => entry.state === "mostrada").sort(bySeq);
          const decided = entries.filter(([, entry]) => entry.state === "aplicada" || entry.state === "descartada").sort(bySeq);
          /* nunca se purga una guardada/incompatible viva: primero las
             mostradas más viejas, después las decisiones más viejas. */
          shown.concat(decided).slice(0, keys.length - 2000).forEach(([key]) => { delete analystCardState[key]; });
        }
      }

      function advisorBucket(value, size) {
        return String(Math.round((Number(value) || 0) / size));
      }

      function advisorPlayerBits(id) {
        const player = squad.find(item => item.id === id);
        if (!player || player.bench) return `${id}:out`;
        return `${id}:xi:${player.dem}:${player.role}:${player.duty}`;
      }

      function advisorAttrBits(ids) {
        return ids.map(id => {
          const player = squad.find(item => item.id === id);
          if (!player || player.bench) return "out";
          return [player.pa, player.de, player.rm, player.ve].map(value => advisorBucket(value, 4)).join("/");
        }).join(",");
      }

      /* Firma del contexto RELEVANTE de cada propuesta — no la global:
         solo lo que la motiva. Se archiva en la decisión y se compara
         con la viva al regenerarse la combinación; si difiere, el
         contexto cambió materialmente y la tarjeta puede volver. */
      function advisorCardSignature(card) {
        const a = card.action || { kind: "none" };
        const sig = {};
        if (a.kind === "role" || a.kind === "retrain" || a.kind === "duty") {
          sig.jugador = advisorPlayerBits(a.playerId);
          sig.atributos = advisorAttrBits([a.playerId]);
          if (card.topic === "energia") {
            const player = squad.find(item => item.id === a.playerId);
            sig.energia = advisorBucket(player ? player.en : 0, 5);
          }
        } else if (a.kind === "sequence") {
          const ids = Array.isArray(a.mentionedIds) ? a.mentionedIds : [];
          sig.jugadores = ids.map(id => advisorPlayerBits(id)).join(",");
          sig.atributos = advisorAttrBits(ids);
          const manager = window.PCFPRO && window.PCFPRO.state || {};
          const active = Number(manager.activeSlot) || 0;
          const slot = manager.slots && manager.slots[active] || {};
          const board = manager.boardSlots && manager.boardSlots[active] || {};
          sig.sistema = String(board.formationPreset || slot.formation || selectedPredefId);
        } else if (a.kind === "swap") {
          sig.jugadores = [a.playerId, a.otherId].map(id => advisorPlayerBits(id)).join(",");
        } else if (a.kind === "mark") {
          sig.jugador = advisorPlayerBits(a.playerId);
        } else if (a.kind === "pressure") {
          const xi = starters();
          sig.titulares = xi.map(player => player.id).join(",");
          const avg = xi.length ? xi.reduce((sum, player) => sum + (Number(player.en) || 0), 0) / xi.length : 0;
          sig.energia = advisorBucket(avg, 5);
          sig.ajuste = `${teamBlock}:${advisorBucket(pressHeight, 5)}:${teamPressInt}`;
        } else if (a.kind === "lane") {
          sig.ajuste = attackLanes.map(on => on ? 1 : 0).join("");
        } else if (a.kind === "width") {
          sig.ajuste = String(teamWidth);
        } else if (a.kind === "transition") {
          sig.ajuste = teamTransition;
        } else if (a.kind === "plan") {
          const manager = window.PCFPRO && window.PCFPRO.state || {};
          const board = manager.boardSlots && manager.boardSlots[a.value] || {};
          const slot = manager.slots && manager.slots[a.value] || {};
          sig.plan = `${manager.activeSlot}:${board.formationPreset || slot.formation || ""}:${board.teamBlock || ""}:${(board.playSteps || []).length}`;
        } else if (a.kind === "formation") {
          const manager = window.PCFPRO && window.PCFPRO.state || {};
          const active = Number(manager.activeSlot) || 0;
          const slot = manager.slots && manager.slots[active] || {};
          const board = manager.boardSlots && manager.boardSlots[active] || {};
          const ids = starters().map(player => player.id);
          sig.sistema = String(board.formationPreset || slot.formation || selectedPredefId);
          sig.titulares = ids.join(",");
          sig.atributos = advisorAttrBits(ids);
          sig.plantilla = squad.map(player => `${player.id}:${player.dem}:${Math.round(player.pa || 0)}:${Math.round(player.de || 0)}:${Math.round(player.ve || 0)}:${Math.round(player.rm || 0)}:${Math.round(player.en || 0)}`)
            .sort().join(",");
        } else if (a.kind === "phase" && a.playerId != null) {
          sig.jugador = advisorPlayerBits(a.playerId);
        }
        if (card.topic === "rival" && sig.rival == null) {
          sig.rival = analystContextData().rival || "sin-rival";
        }
        if (!Object.keys(sig).length) sig.f = "f";
        return sig;
      }

      function advisorSigDiff(before, after) {
        if (!before || typeof before !== "object") return [];
        const keys = new Set([...Object.keys(before), ...Object.keys(after || {})]);
        return [...keys].filter(key => String(before[key]) !== String((after || {})[key]));
      }

      const ADVISOR_RETURN_CAUSES = {
        titulares: "cambiaron los titulares",
        jugador: "cambió el once en los puestos de la jugada",
        jugadores: "cambió el once en los puestos de la jugada",
        atributos: "cambiaron los atributos que la sustentaban",
        energia: "cambió la energía del grupo",
        ajuste: "cambiaste tú mismo ese ajuste desde entonces",
        sistema: "cambiaste de sistema",
        plantilla: "cambió la composición o el perfil de la plantilla",
        rival: "el contexto del partido ha cambiado",
        plan: "los planes guardados cambiaron"
      };

      function advisorReturnCause(before, after) {
        const diff = advisorSigDiff(before, after);
        const key = diff.find(item => ADVISOR_RETURN_CAUSES[item]);
        return key ? ADVISOR_RETURN_CAUSES[key] : "el contexto ya no es el mismo";
      }

      /* Bloqueo de cola: guardadas presentes (no duplicar) y cualquier
         tarjeta con firma de decisión archivada que siga coincidiendo —
         la firma sobrevive al ciclo mostrada (spec §04.9: una descartada
         no vuelve en la misma situación aunque el usuario no la decidiera
         en su regreso). sig null = legado pre-T3, bloqueo heredado
         permanente (no sabemos el contexto de aquella decisión; se
         conserva el comportamiento que el usuario vivía). */
      function advisorBlockedFromQueue(card) {
        if (analystSaved.some(item => item.id === card.id)) return true;
        const entry = analystCardState[card.id];
        if (!entry) return false;
        if (entry.sig != null) {
          return advisorSigDiff(entry.sig, advisorCardSignature(card)).length === 0;
        }
        if (entry.state === "aplicada" || entry.state === "descartada") return true;
        return false;
      }

      const ADVISOR_ROLES_BY_DEM = {
        POR: ["POR", "LIB"], DEF: ["MAR", "SAL", "CAR"],
        MED: ["PIV", "TOD", "ORG", "ENG"], DEL: ["EXA", "EXI", "OBJ", "CAZ", "F9"]
      };

      function advisorPlayerInXi(id) {
        const player = squad.find(item => item.id === id);
        return player && !player.bench ? player : null;
      }

      /* Ancla contextual de las tarjetas con jugador clave: su cuerpo y
         su evidencia describen la lectura de ESTE rol/demarcación/duty;
         si el jugador deja de ser el de la lectura, la guardada no puede
         aplicarse como si nada. */
      function advisorAnchorFor(action) {
        if (!action || action.playerId == null) return null;
        if (action.kind !== "role" && action.kind !== "duty" && action.kind !== "retrain") return null;
        const player = squad.find(item => item.id === action.playerId);
        if (!player) return null;
        return {
          playerId: player.id,
          role: player.role,
          dem: player.dem,
          duty: player.duty,
          enBucket: Math.round((Number(player.en) || 0) / 5)
        };
      }

      /* Revalidación de guardadas: null si la propuesta sigue aplicable
         o {key, name?} con la clave de motivo prefijada. Nunca invalida
         por mejoras del contexto — solo por pérdida de sentido. */
      function advisorCardInvalidReason(card) {
        const a = card.action || { kind: "none" };
        const nameOf = id => {
          const player = squad.find(item => item.id === id);
          return player ? player.name : "";
        };
        if (card.kind === "finding") {
          return analystFindings().some(item => item.id === card.id) ? null : { key: "solved" };
        }
        if (a.kind === "role") {
          const player = squad.find(item => item.id === a.playerId);
          if (!advisorPlayerInXi(a.playerId)) return { key: "gone", name: nameOf(a.playerId) || card.title };
          if (player.role === a.role) return { key: "done" };
          if (!(ADVISOR_ROLES_BY_DEM[player.dem] || []).includes(a.role)) return { key: "role", name: player.name };
          if (card.anchor && (card.anchor.role !== player.role || card.anchor.dem !== player.dem)) return { key: "role", name: player.name };
          return null;
        }
        if (a.kind === "duty") {
          const player = squad.find(item => item.id === a.playerId);
          if (!advisorPlayerInXi(a.playerId)) return { key: "gone", name: nameOf(a.playerId) || card.title };
          if (player.duty === a.value) return { key: "done" };
          if (card.topic === "energia" && card.anchor) {
            const energy = Number(player.en) || 0;
            if (a.value === "Quedarse Atrás" && energy >= 72) return { key: "energy", name: player.name };
            if (a.value === "Equilibrado" && (energy >= 82 || energy < 72)) return { key: "energy", name: player.name };
          }
          return null;
        }
        if (a.kind === "retrain") {
          const player = squad.find(item => item.id === a.playerId);
          if (!advisorPlayerInXi(a.playerId)) return { key: "gone", name: nameOf(a.playerId) || card.title };
          if (player.dem === a.dem) return { key: "done" };
          if (a.demFine && (player.naturalFine === a.demFine || player.primaryFine === a.demFine)) return { key: "done" };
          if (card.anchor && card.anchor.dem !== player.dem) return { key: "role", name: player.name };
          return null;
        }
        if (a.kind === "sequence" || a.kind === "swap") {
          const ids = a.kind === "swap" ? [a.playerId, a.otherId] : (Array.isArray(a.mentionedIds) ? a.mentionedIds : []);
          const missing = ids.find(id => !advisorPlayerInXi(id));
          if (missing != null) return { key: "gone", name: nameOf(missing) || card.title };
          if (a.rivalName && analystContextData().rival !== a.rivalName) return { key: "rival" };
          return null;
        }
        if (a.kind === "mark") {
          if (!advisorPlayerInXi(a.playerId)) return { key: "gone", name: nameOf(a.playerId) || card.title };
          if (a.rivalName && analystContextData().rival !== a.rivalName) return { key: "rival" };
          return null;
        }
        if (a.kind === "pressure") {
          const sameBlock = (a.block || teamBlock) === teamBlock;
          const sameHeight = Math.abs((a.height ?? pressHeight) - pressHeight) < 1;
          const sameIntensity = (a.intensity ?? teamPressInt) === teamPressInt;
          return sameBlock && sameHeight && sameIntensity ? { key: "done" } : null;
        }
        if (a.kind === "lane") {
          const lanes = [false, false, false];
          lanes[Math.max(0, Math.min(2, Number(a.lane) || 0))] = true;
          return lanes.every((on, index) => on === !!attackLanes[index]) ? { key: "done" } : null;
        }
        if (a.kind === "width") {
          return Math.max(1, Math.min(3, Number(a.value) || 2)) === teamWidth ? { key: "done" } : null;
        }
        if (a.kind === "transition") {
          return teamTransition === a.value ? { key: "done" } : null;
        }
        if (a.kind === "plan") {
          const manager = window.PCFPRO && window.PCFPRO.state || {};
          return (Number(manager.activeSlot) || 0) === (Number(a.value) || 0) ? { key: "done" } : null;
        }
        if (a.kind === "formation") {
          const manager = window.PCFPRO && window.PCFPRO.state || {};
          const active = Number(manager.activeSlot) || 0;
          const board = manager.boardSlots && manager.boardSlots[active] || {};
          const slot = manager.slots && manager.slots[active] || {};
          const current = board.formationPreset || slot.formation || selectedPredefId;
          return current === a.value ? { key: "done" } : null;
        }
        return null;
      }

      function advisorInvalidText(reason) {
        if (!reason) return "";
        const name = reason.name || "El jugador clave";
        if (reason.key === "gone") return `${name} ya no está en el once titular: la idea nació de su concurso.`;
        if (reason.key === "role") return `${name} ya no juega con el rol o la demarcación que motivó la lectura.`;
        if (reason.key === "done") return "El cambio ya está en la pizarra: aplicarlo de nuevo no sumaría nada.";
        if (reason.key === "energy") return `${name} ya no está en la energía que motivó la propuesta.`;
        if (reason.key === "rival") return "Esta idea se creó en otro contexto; revisa si aún te sirve.";
        if (reason.key === "solved") return "Ese aviso ya no está en la mesa: la situación que lo motivó se resolvió.";
        return "El contexto que la motivó ya no es el mismo.";
      }

      /* Revalidación de la carpeta (spec §04.9): al abrir el modal, al
         entrar en Guardadas y tras cada aplicación. La incompatibilidad
         se reevalúa — si la causa desaparece, la tarjeta vuelve a estar
         disponible; nunca desaparece ni se aplica en silencio. */
      function revalidateSavedCards() {
        analystSaved.forEach(card => {
          const reason = advisorCardInvalidReason(card);
          const entry = analystCardState[card.id];
          if (reason) {
            advisorSetState(card.id, "incompatible", { reason: reason.key });
          } else if (!entry || entry.state === "incompatible") {
            advisorSetState(card.id, "guardada");
          }
        });
      }

      function buildAdvisorCatalog(topic) {
        const xi = starters().filter(player => player.dem !== "POR");
        const ranked = (list, metric) => list.slice().sort((a, b) => (Number(b[metric]) || 0) - (Number(a[metric]) || 0));
        const midfield = ranked(xi.filter(player => player.dem === "MED"), "pa");
        const forwards = ranked(xi.filter(player => player.dem === "DEL"), "rm");
        const runners = ranked(xi.filter(player => player.dem === "MED" || player.dem === "DEL"), "ve");
        const defenders = ranked(xi.filter(player => player.dem === "DEF" || player.dem === "MED"), "de");
        const diagnostics = analystFindings();
        const out = [];
        const add = (item) => out.push(item);
        const lanes = [
          { index: 0, name: "izquierda", enabled: attackLanes[0] },
          { index: 1, name: "centro", enabled: attackLanes[1] },
          { index: 2, name: "derecha", enabled: attackLanes[2] }
        ];
        const hasLane = lane => lane.enabled || !attackLanes.some(Boolean);
        const batchVoice = (key, lead, rationale) => advisorCopy(key, `${lead} ${rationale}`);

        if (topic === "diagnostico") {
          diagnostics.forEach(finding => add(finding));
          if (!diagnostics.length) {
            const passer = midfield[0] || xi[0];
            const shooter = forwards[0] || runners[0];
            if (passer && shooter) {
              const key = `balanced:${passer.id}:${shooter.id}`;
              add(advisorCard(topic, "shape", [passer.id, shooter.id],
                `Un plan de salida para ${analystContextData().formation}`,
                batchVoice(key, `${passer.name} (PAS ${Math.round(Number(passer.pa) || 0)}) puede iniciar con ${shooter.name} como referencia de remate.`,
                  `El plan está ordenado; lo que falta es elegir cómo progresas antes de finalizar.`),
                { kind: "sequence", intent: "control", mentionedIds: [passer.id, shooter.id] },
                { basis: "Ataque · transición y calidad de pase" }));
            }
          }
        }

        if (topic === "ataque" || topic === "jugadas") {
          /* Pool ampliado en área cubierta (T2 §3.3): más combinaciones
             distintas de pasador/corredor/finalizador — variedad real, no
             renombrado. */
          const deepPool = analystAreaCovered(topic);
          const passers = (midfield.length ? midfield : xi).slice(0, deepPool ? 6 : 4);
          const finishers = (forwards.length ? forwards : runners).slice(0, deepPool ? 5 : 4);
          const runOptions = runners.slice(0, deepPool ? 9 : 7);
          const selectedLanes = topic === "jugadas" ? lanes : lanes.filter(hasLane);
          selectedLanes.forEach(lane => passers.forEach((passer, pi) => {
            runOptions.forEach((runner, ri) => {
              if (runner.id === passer.id) return;
              finishers.forEach((shooter, si) => {
                if (shooter.id === passer.id) return;
                const mode = lane.index === 1 ? "control" : "band";
                const key = `attack:${passer.id}:${runner.id}:${shooter.id}:${lane.index}:${mode}`;
                const label = topic === "ataque" ? "Secuencia de ataque" : "Jugada ensayable";
                const body = batchVoice(key,
                  `${passer.name} (PAS ${Math.round(Number(passer.pa) || 0)}) conecta con ${runner.name} (VEL ${Math.round(Number(runner.ve) || 0)}) por ${lane.name}; ${shooter.name} (REM ${Math.round(Number(shooter.rm) || 0)}) queda como finalizador.`,
                  `La anchura está en ${["estrecha", "equilibrada", "ancha"][teamWidth - 1]} y la construcción es ${["asociativa", "mixta", "directa"][teamBuild - 1]}.`);
                add(advisorCard(topic, "combination", [passer.id, runner.id, shooter.id, lane.index],
                  `${label} · ${runner.name} por ${lane.name}`,
                  body,
                  { kind: "sequence", intent: mode, lane: lane.index, mentionedIds: [passer.id, runner.id, shooter.id] },
                  { level: Math.max(pi, ri, si) >= 5 ? 3 : 0, basis: `${analystContextData().formation} · ${lane.name}` }));
              });
            });
          }));
        }

        if (topic === "ataque") {
          const targetWidth = teamWidth < 3 ? 3 : 2;
          add(advisorCard(topic, "simple", ["width", targetWidth],
            targetWidth === 3 ? "Abrir el equipo" : "Juntar el equipo",
            targetWidth === 3 ? "Da más espacio para avanzar por las bandas." : "Acerca a los jugadores para combinar.",
            { kind: "width", value: targetWidth },
            { tags: ["banda"], evidence: `Anchura actual: ${["", "estrecha", "equilibrada", "ancha"][teamWidth]}.`,
              benefit: "Cambia la separación entre los jugadores.", risk: "Puede dejar las bandas más juntas o más separadas.",
              motor: "Cambia la anchura del equipo en este plan.", basis: "Ataque sencillo" }));
          const targetTransition = teamTransition === "Contra Directa" ? "Pausa y Control" : "Contra Directa";
          add(advisorCard(topic, "simple", ["transition", targetTransition],
            targetTransition === "Contra Directa" ? "Salir rápido" : "Salir con calma",
            targetTransition === "Contra Directa" ? "Busca avanzar rápido cuando recuperas el balón." : "Prioriza conservar el balón antes de avanzar.",
            { kind: "transition", value: targetTransition },
            { tags: ["salida"], evidence: `Salida actual: ${teamTransition}.`,
              benefit: "Cambia el ritmo de la primera salida.", risk: "La salida rápida puede perder el balón; la pausada puede avanzar más lento.",
              motor: "Cambia la transición del equipo.", basis: "Ataque sencillo" }));
          if (!attackLanes[1]) {
            add(advisorCard(topic, "simple", ["lane", 1],
              "Jugar por el centro", "Activa el carril central como zona preferente.",
              { kind: "lane", lane: 1 },
              { tags: ["interior"], evidence: "El centro no está marcado como zona preferente.",
                benefit: "Ofrece una ruta directa hacia el área.", risk: "Puede concentrar demasiados jugadores por dentro.",
                motor: "Activa el carril central.", basis: "Ataque sencillo" }));
          }
        }

        if (topic === "jugadas") {
          const deepPoolJ = analystAreaCovered(topic);
          const passersJ = (midfield.length ? midfield : xi).slice(0, deepPoolJ ? 6 : 4);
          const finishersJ = (forwards.length ? forwards : runners).slice(0, deepPoolJ ? 5 : 4);
          const runOptionsJ = runners.slice(0, deepPoolJ ? 9 : 7);
          passersJ.forEach((passer, pi) => {
            runOptionsJ.forEach((runner, ri) => {
              if (runner.id === passer.id) return;
              finishersJ.forEach((shooter, si) => {
                if (shooter.id === passer.id) return;
                [["counter", "Ruptura al espacio", `${runner.name} rompe primero y ${passer.name} le busca en profundidad; ${shooter.name} llega a la segunda ola.`],
                 ["finish", "Centro y remate", `${passer.name} combina por dentro para liberar el envío; ${runner.name} arrastra y ${shooter.name} remata en el punto.`]]
                  .forEach(([intent, label, fact]) => {
                    const key = `play:${intent}:${passer.id}:${runner.id}:${shooter.id}`;
                    add(advisorCard(topic, "combination", [intent, passer.id, runner.id, shooter.id],
                      `${label} · ${runner.name}→${shooter.name}`,
                      batchVoice(key, fact, `La transición está en ${teamTransition}; la idea encaja si el primer pase sale limpio.`),
                      { kind: "sequence", intent, lane: null, mentionedIds: [passer.id, runner.id, shooter.id] },
                      { tags: intent === "counter" ? ["ruptura", "espacio", "contra"] : ["centro", "remate", "área"],
                        players: [passer.id, runner.id, shooter.id],
                        evidence: `${passer.name} (PAS ${Math.round(Number(passer.pa) || 0)}) · ${runner.name} (VEL ${Math.round(Number(runner.ve) || 0)}) · ${shooter.name} (REM ${Math.round(Number(shooter.rm) || 0)}).`,
                        benefit: intent === "counter" ? "Atacar la espalda antes de que la defensa se siente." : "Una vía de remate pautada desde el carril central.",
                        risk: intent === "counter" ? "Si la primera ruptura se corta, la transición propia puede quedar larga." : "El centro necesita rematador al primer palo; sin él, el envío muere.",
                        motor: "Añade la secuencia completa al patrón persistido.",
                        level: Math.max(pi, ri, si) >= 5 ? 3 : 0,
                        basis: `${analystContextData().formation} · ${intent === "counter" ? "ruptura" : "centro"}` }));
                  });
              });
            });
          });
          /* Salida corta y enlace interior: las dos jugadas de la primera
             fase que la malla pasador–corredor–rematador no cubre; una
             sola candidatura cada una, con los mejores perfiles reales. */
          const libero = defenders.filter(player => player.dem === "DEF")
            .sort((a, b) => (Number(b.pa) || 0) - (Number(a.pa) || 0))[0];
          const holder = midfield[0];
          if (libero && holder && libero.id !== holder.id) {
            const key = `play:exit:${libero.id}:${holder.id}`;
            add(advisorCard(topic, "combination", ["exit", libero.id, holder.id],
              `Salida desde atrás · ${libero.name}–${holder.name}`,
              batchVoice(key, `${libero.name} (PAS ${Math.round(Number(libero.pa) || 0)}) inicia y ${holder.name} da la línea corta de seguridad.`,
                `Con construcción ${["asociativa", "mixta", "directa"][teamBuild - 1]}, la primera entrega decide si el equipo sale jugando o despeja.`),
              { kind: "sequence", intent: "exit", lane: 1, mentionedIds: [libero.id, holder.id] },
              { tags: ["salida", "centro"],
                players: [libero.id, holder.id],
                evidence: `${libero.name} es el defensa con mejor pase disponible.`,
                benefit: "Primera línea de pase segura desde tu área.",
                risk: "Con presión alta rival, el receptor necesita un apoyo de cara.",
                motor: "Añade la salida corta al patrón persistido.",
                basis: "Jugada · salida" }));
          }
          const pivot = midfield.slice().sort((a, b) => (Number(b.de) || 0) - (Number(a.de) || 0))[0];
          const organ = midfield.filter(player => !pivot || player.id !== pivot.id)
            .sort((a, b) => (Number(b.pa) || 0) - (Number(a.pa) || 0))[0];
          if (pivot && organ) {
            const key = `play:link:${pivot.id}:${organ.id}`;
            add(advisorCard(topic, "combination", ["link", pivot.id, organ.id],
              `Enlace ${pivot.name}–${organ.name}`,
              batchVoice(key, `${pivot.name} sostiene por delante de la zaga mientras ${organ.name} (PAS ${Math.round(Number(organ.pa) || 0)}) maneja el siguiente pase.`,
                `El eje interior reduce la pérdida en la primera salida y prepara el cambio de orientación.`),
              { kind: "sequence", intent: "link", lane: 1, mentionedIds: [pivot.id, organ.id] },
              { tags: ["interior", "centro"],
                players: [pivot.id, organ.id],
                evidence: `${pivot.name} sostiene el equilibrio y ${organ.name} lidera el pase.`,
                benefit: "Salida más limpia con un apoyo interior siempre disponible.",
                risk: "Si el rival tapona a ${organ.name}, la salida depende de un solo canal.",
                motor: "Añade el pase de salida y el apoyo al patrón persistido.",
                basis: "Jugada · enlace" }));
          }
        }

        if (topic === "defensa") {
          const deepPoolD = analystAreaCovered(topic);
          const pressureLanes = lanes.filter(lane => lane.enabled || !attackLanes.some(Boolean));
          const pressers = defenders.slice(0, deepPoolD ? 8 : 6);
          pressureLanes.forEach(lane => pressers.forEach((player, index) => {
            const key = `press:${player.id}:${lane.index}:${teamBlock}:${pressHeight}`;
            const text = batchVoice(key,
              `${player.name} (DEF ${Math.round(Number(player.de) || 0)}) puede orientar la presión hacia ${lane.name}.`,
              `Con ${teamMarking.toLowerCase()}, el compañero más cercano debe cerrar el pase interior y no perseguir a ciegas.`);
            add(advisorCard(topic, "pressure", [player.id, lane.index, teamBlock, pressHeight],
              `Cerrar ${lane.name} con ${player.name}`,
              text,
              { kind: "sequence", intent: "press", lane: lane.index, mentionedIds: [player.id] },
              { level: index > 3 ? 2 : 0, basis: `Bloque ${teamBlock} · altura ${pressHeight}%` }));
          }));
          /* Las tres formas de bloque son los anclajes canónicos de la
             escalera T6 (ADVISOR_PRESSURE_LADDER, fuente única): ya se
             ofrecen juntas en la cola; el marco de alternativas las
             hace comparables en el detalle. */
          ADVISOR_PRESSURE_LADDER.forEach(option => {
            if (option.block === teamBlock && Math.abs(pressHeight - option.height) < 8) return;
            const key = `defense-shape:${option.block}:${option.height}`;
            add(advisorCard(topic, "shape", [option.block, option.height],
              option.intent,
              batchVoice(key, `Ajustaría el bloque a ${option.block.toLowerCase()} con la línea en ${option.height}%.`,
                `La presión actual es ${teamPressInt}/3; el ajuste acompasa altura y esfuerzo colectivo.`),
              { kind: "pressure", block: option.block, height: option.height, intensity: option.intensity },
              { level: option.block === "Presión Alta" ? 2 : 0, basis: "Bloque · presión · repliegue" }));
          });
          const rivalStar = analystContextData().rivalStar;
          const presser = defenders[0];
          /* La vigilancia de la estrella nace de la lectura de rival: es
             terreno del analista (T2 §2). La puerta de nivel la pone la
             propia tarjeta (nivel 3) con el nivel efectivo del tema —
             el analista la ve un nivel antes por la vía del +1. */
          if (rivalStar && presser && analystCoverage().analisis) {
            const key = `rival-focus:${rivalStar.num}:${rivalStar.ovr}:${presser.id}`;
            add(advisorCard(topic, "rival", [rivalStar.num, rivalStar.ovr, presser.id],
              `Preparar la vigilancia sobre ${rivalStar.name}`,
              batchVoice(key,
                `Es la referencia de mayor valoración del rival (${rivalStar.ovr}); ${presser.name} puede iniciar la presión cuando reciba.`,
                `Es un dato de plantilla, no una debilidad observada. Coordina la ayuda para no abrir el pasillo central.`),
              { kind: "sequence", intent: "press", lane: 1, mentionedIds: [presser.id], rivalName: analystContextData().rival || "" },
              { level: 3, basis: "Informe rival · dato real" }));
          }
        }

        if (topic === "dual") {
          const separated = xi.map(player => ({
            player,
            distance: Math.hypot(getOffPos(player).x - getDefPos(player).x, (getOffPos(player).y - getDefPos(player).y) * .72)
          })).sort((a, b) => b.distance - a.distance);
          separated.slice(0, analystAreaCovered(topic) ? 11 : 8).forEach(({ player, distance }, index) => {
            const key = `dual:${player.id}:${pitchPhase}`;
            add(advisorCard(topic, "phase", [player.id, Math.round(distance), pitchPhase],
              `${player.name} · comprobar ida y vuelta`,
              batchVoice(key,
                `${player.name} tiene ${Math.round(distance)} puntos de separación entre su posición ofensiva y defensiva.`,
                `Activa Dual para comprobar si ese recorrido deja una cobertura o un apoyo libre.`),
              { kind: "phase", value: "dual", playerId: player.id },
              { level: index > 3 ? 3 : 0, basis: `${player.dem} · distancia entre fases` }));
          });
          add(advisorCard(topic, "phase", [pitchPhase, "compare"],
            "Comparar las dos estructuras del plan",
            batchVoice(`phase-compare:${pitchPhase}`,
              `La pizarra está en modo ${pitchPhase === "attack" ? "ataque" : pitchPhase === "defense" ? "defensa" : "dual"}.`,
              `Dual permite revisar si los apoyos ofensivos dejan huecos al replegar, sin cambiar la táctica guardada.`),
            { kind: "phase", value: "dual" }, { basis: "Vista de ataque y repliegue" }));
        }

        if (topic === "roles") {
          xi.forEach((player, index) => {
            const primary = suggestedRole(player);
            const alternates = player.dem === "DEF" ? ["SAL", "MAR", "CAR"]
              : player.dem === "MED" ? ["PIV", "ORG", "TOD", "ENG"]
                : ["CAZ", "EXA", "EXI", "F9", "OBJ"];
            const candidates = [primary, ...alternates.filter(role => role !== primary)];
            candidates.forEach((role, roleIndex) => {
              if (!PRO_ROLES[role] || player.role === role) return;
              const key = `role:${player.id}:${role}:${Math.round(player.pa || 0)}:${Math.round(player.de || 0)}:${Math.round(player.rm || 0)}`;
              const metric = player.dem === "DEF" ? `PAS ${Math.round(Number(player.pa) || 0)} · VEL ${Math.round(Number(player.ve) || 0)}`
                : player.dem === "MED" ? `DEF ${Math.round(Number(player.de) || 0)} · PAS ${Math.round(Number(player.pa) || 0)}`
                  : `REM ${Math.round(Number(player.rm) || 0)} · VEL ${Math.round(Number(player.ve) || 0)}`;
              add(advisorCard(topic, "role", [player.id, role],
                `Probar ${PRO_ROLES[role].name} en ${player.name}`,
                batchVoice(key, `${player.name} ofrece ${metric}.`,
                  `Ahora juega como ${PRO_ROLES[player.role]?.name || player.role}; compara este perfil en la fase ${pitchPhase === "defense" ? "defensiva" : "ofensiva"}.`),
                { kind: "role", playerId: player.id, role },
                { level: Math.max(roleIndex > 0 ? 3 : 0, index > 4 ? 2 : 0), basis: `${player.dem} · atributos reales` }));
            });
            const duty = player.dem === "DEF"
              ? ((Number(player.ve) || 0) >= 78 ? "Subir al Ataque" : "Quedarse Atrás")
              : player.dem === "DEL" ? "Subir al Ataque"
                : ((Number(player.de) || 0) >= 80 ? "Quedarse Atrás" : "Equilibrado");
            if (player.duty !== duty) {
              const key = `duty:${player.id}:${duty}:${pitchPhase}:${teamTransition}`;
              add(advisorCard(topic, "duty", [player.id, duty],
                `${player.name} · ${duty.toLowerCase()}`,
                batchVoice(key, `Por sus atributos y el plan ${analystContextData().plan}, ${player.name} puede asumir una responsabilidad más clara.`,
                  `Prueba «${duty}» y observa en Dual si conserva la cobertura que necesita el equipo.`),
                { kind: "duty", playerId: player.id, value: duty },
                { level: index > 5 ? 3 : 1, basis: `${player.dem} · responsabilidad` }));
            }
            /* Reconversión posicional (spec §04.5): solo a partir de datos
               de atributos; estimación, coste de adaptación y reversión.
               T2: la puerta usa el nivel efectivo del tema y el ayudante
               (área de desarrollo cubierta) relaja un punto los umbrales —
               en el entreno diario detecta también los casos frontera. */
            const deepDev = analystAreaCovered("roles");
            if (analystEffectiveLevel("roles") >= 3 && player.dem !== "POR") {
              const rmNeed = deepDev ? 77 : 80;
              const target = player.dem === "MED" && (Number(player.rm) || 0) >= rmNeed && (Number(player.rm) - Number(player.pa)) >= (deepDev ? 3 : 6)
                ? { dem: "DEL", name: "delantero" }
                : player.dem === "MED" && (Number(player.de) || 0) >= (deepDev ? 79 : 82) && (Number(player.ve) || 0) >= (deepDev ? 75 : 78)
                  ? { dem: "DEF", name: "lateral/carrilero" }
                  : player.dem === "DEF" && (Number(player.pa) || 0) >= (deepDev ? 77 : 80)
                    ? { dem: "MED", name: "medio de salida" }
                    : player.dem === "DEL" && (Number(player.pa) || 0) >= (deepDev ? 77 : 80) && (Number(player.rm) || 0) < 78
                      ? { dem: "MED", name: "mediapunta" }
                      : null;
              if (target) {
                const est = Math.max(40, Math.round((Number(player.me) || 0) - 6 + ((Number(player[target.dem === "DEL" ? "rm" : target.dem === "DEF" ? "de" : "pa"]) || 0) - 70) * .3));
                const key = `retrain:${player.id}:${target.dem}:${Math.round(player.me || 0)}`;
                add(advisorCard(topic, "retrain", [player.id, target.dem],
                  `Entrenar a ${player.name} para ${target.name}`,
                  batchVoice(key,
                    `${player.name} (media ${Math.round(Number(player.me) || 0)}) tiene atributos compatibles con ${target.name}; estimación orientativa de encaje: ~${est}.`,
                    `El entrenamiento es gradual. Al completar la adaptación, ${target.name} será su demarcación principal.`),
                  { kind: "retrain", playerId: player.id, dem: target.dem, mentionedIds: [player.id] },
                  { tags: ["retrain"],
                    players: [player.id],
                    evidence: `${player.dem} actual · PAS ${Math.round(Number(player.pa) || 0)} · DEF ${Math.round(Number(player.de) || 0)} · REM ${Math.round(Number(player.rm) || 0)} · VEL ${Math.round(Number(player.ve) || 0)}.`,
                    benefit: `Perfil compatible con ${target.name}; encaje orientativo ~${est}.`,
                    risk: "Necesita varias jornadas; la familiaridad parcial reduce poco a poco la penalización posicional.",
                    motor: "Asigna entrenamiento semanal persistente; al completar, cambia la posición principal que usa el motor.",
                    level: 3,
                    basis: "Reconversión · atributos" }));
              }
            }
          });
        }

        if (topic === "asociaciones") {
          /* Fase 5 (spec §04.G): parejas y triángulos entre titulares reales. */
          const leftSide = xi.filter(player => getActivePos(player).y < 46).sort((a, b) => getActivePos(a).y - getActivePos(b).y);
          const rightSide = xi.filter(player => getActivePos(player).y > 54).sort((a, b) => getActivePos(a).y - getActivePos(b).y);
          const pairForSide = side => {
            const back = side.filter(player => player.dem === "DEF")[0];
            const ahead = side.filter(player => player.dem !== "DEF" && (!back || player.id !== back.id))
              .sort((a, b) => (Number(b.ve) || 0) - (Number(a.ve) || 0))[0];
            return back && ahead ? [back, ahead] : null;
          };
          [["izquierda", pairForSide(leftSide), 0], ["derecha", pairForSide(rightSide), 2]].forEach(([sideName, pair, laneIndex]) => {
            if (!pair) return;
            const [back, ahead] = pair;
            const key = `assoc:lane:${back.id}:${ahead.id}:${laneIndex}`;
            add(advisorCard(topic, "partnership", [back.id, ahead.id, laneIndex],
              `Sociedad ${back.name}–${ahead.name} por ${sideName}`,
              batchVoice(key, `${back.name} (DEF ${Math.round(Number(back.de) || 0)}) da salida por ${sideName} y ${ahead.name} (VEL ${Math.round(Number(ahead.ve) || 0)}) ofrece la línea de pase exterior.`,
                `La sociedad gana si el desdoblamiento llega por la espalda del lateral rival sin destapar el carril propio.`),
              { kind: "sequence", intent: "overlap", lane: laneIndex, mentionedIds: [back.id, ahead.id] },
              { tags: ["lateral-extremo", "superioridad", sideName === "izquierda" ? "izquierda" : "derecha"],
                players: [back.id, ahead.id],
                evidence: `${back.name} y ${ahead.name} comparten el carril ${sideName} del dibujo actual.`,
                benefit: "Crear superioridad exterior y una línea de pase nueva.",
                risk: "El carril propio queda momentáneamente sin referencia si la jugada no sale.",
                motor: "Añade un desdoblamiento y un pase al patrón de ataque persistido.",
                basis: "Asociación lateral–extremo" }));
          });
          const pivot = xi.filter(player => player.dem === "MED").sort((a, b) => (Number(b.de) || 0) - (Number(a.de) || 0))[0];
          const organ = xi.filter(player => player.dem === "MED" && (!pivot || player.id !== pivot.id)).sort((a, b) => (Number(b.pa) || 0) - (Number(a.pa) || 0))[0];
          if (pivot && organ) {
            const key = `assoc:double-pivot:${pivot.id}:${organ.id}`;
            add(advisorCard(topic, "partnership", [pivot.id, organ.id, 1],
              `Eje de salida ${pivot.name}–${organ.name}`,
              batchVoice(key, `${pivot.name} sostiene por delante de la zaga mientras ${organ.name} (PAS ${Math.round(Number(organ.pa) || 0)}) maneja el siguiente pase.`,
                `La asociación interior reduce la pérdida en la primera salida y prepara el cambio de orientación.`),
              { kind: "sequence", intent: "link", lane: 1, mentionedIds: [pivot.id, organ.id] },
              { tags: ["pivote-organizador", "centro", "interior"],
                players: [pivot.id, organ.id],
                evidence: `${pivot.name} es el medio con mejor lectura defensiva; ${organ.name} el de mejor pase.`,
                benefit: "Salida más limpia y un apoyo interior siempre disponible.",
                risk: "Si el rival marca a ${organ.name}, la salida depende de un solo canal.",
                motor: "Añade un pase de salida y un apoyo al patrón persistido.",
                basis: "Asociación pivote–organizador" }));
          }
          const strikerMain = forwards[0];
          const playmaker = midfield.find(player => player.id !== (organ && organ.id)) || midfield[0];
          if (strikerMain && playmaker) {
            const key = `assoc:creator:${playmaker.id}:${strikerMain.id}`;
            add(advisorCard(topic, "partnership", [playmaker.id, strikerMain.id, 1],
              `Conexión ${playmaker.name}→${strikerMain.name}`,
              batchVoice(key, `${playmaker.name} (PAS ${Math.round(Number(playmaker.pa) || 0)}) ve antes el desmarque de ${strikerMain.name} (REM ${Math.round(Number(strikerMain.rm) || 0)}).`,
                `Cuando el creador recibe entre líneas, el finalizador ya debe estar orientado al área.`),
              { kind: "sequence", intent: "control", lane: 1, mentionedIds: [playmaker.id, strikerMain.id] },
              { tags: ["mediapunta-delantero", "centro", "llegada"],
                players: [playmaker.id, strikerMain.id],
                evidence: `${playmaker.name} lidera el pase y ${strikerMain.name} el remate del once.`,
                benefit: "Una línea directa creador–finalizador con menos intermediarios.",
                risk: "Si el rival tapona la vertical, la jugada necesita una segunda salida.",
                motor: "Añade el pase vertical y el remate al patrón persistido.",
                basis: "Asociación creador–finalizador" }));
          }
          if (forwards.length >= 2) {
            const [a, b] = forwards;
            const key = `assoc:pair:${a.id}:${b.id}`;
            add(advisorCard(topic, "partnership", [a.id, b.id, 1],
              `Pareja de ataque ${a.name} + ${b.name}`,
              batchVoice(key, `${a.name} (REM ${Math.round(Number(a.rm) || 0)}) fija y ${b.name} ataca el espacio liberado.`,
                `Los dos delanteros se complementan mejor si no ocupan el mismo pasillo central.`),
              { kind: "sequence", intent: "finish", lane: 1, mentionedIds: [a.id, b.id] },
              { tags: ["pareja-delanteros", "centro", "área"],
                players: [a.id, b.id],
                evidence: "Los dos mejores rematadores del once comparten la última línea.",
                benefit: "Doble referencia: uno fija, otro ataca el hueco.",
                risk: "Si ambos atacan el mismo carril se anulan las líneas de pase.",
                motor: "Añade la pared y el remate al patrón persistido.",
                basis: "Complementariedad de delanteros" }));
          }
          const libero = defenders.filter(player => player.dem === "DEF").sort((a, b) => (Number(b.pa) || 0) - (Number(a.pa) || 0))[0];
          const holder = pivot || midfield[0];
          if (libero && holder && libero.id !== holder.id) {
            const key = `assoc:exit:${libero.id}:${holder.id}`;
            add(advisorCard(topic, "partnership", [libero.id, holder.id, 1],
              `Salida ${libero.name}–${holder.name}`,
              batchVoice(key, `${libero.name} (PAS ${Math.round(Number(libero.pa) || 0)}) inicia y ${holder.name} da la línea corta de seguridad.`,
                `Con construcción ${["asociativa", "mixta", "directa"][teamBuild - 1]}, la primera entrega decide si el equipo sale jugando o despeja.`),
              { kind: "sequence", intent: "exit", lane: 1, mentionedIds: [libero.id, holder.id] },
              { tags: ["central-medio", "salida", "centro"],
                players: [libero.id, holder.id],
                evidence: `${libero.name} es el defensa con mejor pase disponible.`,
                benefit: "Primera línea de pase segura desde tu área.",
                risk: "Con presión alta rival, el receptor necesita un apoyo de cara.",
                motor: "Añade la salida corta al patrón persistido.",
                basis: "Asociación de salida" }));
          }
        }

        if (topic === "planes") {
          const manager = window.PCFPRO && window.PCFPRO.state || {};
          const active = Number(manager.activeSlot) || 0;
          const planNames = ["A", "B", "C"];
          for (let index = 0; index < 3; index++) {
            const board = manager.boardSlots && manager.boardSlots[index] || {};
            const slot = manager.slots && manager.slots[index] || {};
            const preset = tacticsCatalog.find(item => item.id === board.formationPreset)
              || tacticsCatalog.find(item => item.id === slot.formation || item.name === slot.formation);
            const formation = preset?.name || slot.formation || "Sin esquema";
            const block = board.teamBlock || "Bloque medio";
            const transition = board.teamTransition || "Salida equilibrada";
            const steps = Array.isArray(board.playSteps) ? board.playSteps.length
              : Array.isArray(board.arrows) ? board.arrows.length : 0;
            const isActive = index === active;
            const key = `plan:${planNames[index]}:${formation}:${block}:${transition}:${steps}`;
            add(advisorCard(topic, "plan", [planNames[index], formation, block, transition, steps],
              `Plan ${planNames[index]}${isActive ? " · ACTIVO" : ""}`,
              `${formation}. ${block}. ${transition}. ${steps} jugadas guardadas.`,
              { kind: "plan", value: index, isActive },
              { tags: ["plan", planNames[index].toLowerCase()],
                evidence: `El Plan ${planNames[index]} guarda el esquema ${formation}, ${block.toLowerCase()} y ${transition.toLowerCase()}.`,
                benefit: isActive ? "Este es el plan seleccionado." : "Al elegirlo, pasa a ser el plan seleccionado.",
                risk: "Al cambiar de plan también cambian sus ajustes guardados.",
                motor: "Activa esta táctica en la pizarra.",
                basis: "Plan A/B/C" }));
          }
        }

        if (topic === "esquemas") {
          const manager = window.PCFPRO && window.PCFPRO.state || {};
          const active = Number(manager.activeSlot) || 0;
          const slot = manager.slots && manager.slots[active] || {};
          const board = manager.boardSlots && manager.boardSlots[active] || {};
          const current = tacticsCatalog.find(preset => preset.id === board.formationPreset)?.id
            || tacticsCatalog.find(preset => preset.id === slot.formation || preset.name === slot.formation)?.id
            || selectedPredefId;
          const candidates = tacticsCatalog
            .filter(preset => preset.id !== current)
            .map(preset => ({ preset, fit: advisorFormationFit(preset) }))
            .filter(item => item.fit)
            .sort((a, b) => b.fit.score - a.fit.score || a.preset.id.localeCompare(b.preset.id));
          candidates.forEach(({ preset, fit }) => {
            const label = `${preset.badge} ${preset.desc} ${preset.prof}`.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
            const tags = ["esquema", "plantilla"];
            if (/ofensiv|asedio|remontada|tridente/.test(label)) tags.push("ofensivo");
            if (/control|posicional|domina|interior|tecnico/.test(label)) tags.push("control");
            if (/defensiv|contencion|cerrojo|solidez|bloque bajo|proteger/.test(label)) tags.push("defensivo");
            const lines = `${fit.lines.def}-${fit.lines.mid}-${fit.lines.att}`;
            const counts = `${fit.counts.DEF} DEF · ${fit.counts.MED} MED · ${fit.counts.DEL} DEL`;
            const key = `formation:${preset.id}:${fit.score}:${lines}`;
            add(advisorCard(topic, "formation", [preset.id],
              `Probar ${preset.name}`,
              batchVoice(key,
                `Tu plantilla dispone de ${counts}. Este esquema reparte los diez puestos de campo en ${lines}.`,
                `${preset.desc} La plantilla cubre ${fit.filled}/10 puestos con su demarcación principal.`),
              { kind: "formation", value: preset.id, fitScore: fit.score, filled: fit.filled, lines: fit.lines },
              { tags,
                evidence: `Plantilla disponible: ${counts}. El esquema distribuye ${fit.lines.def} defensas, ${fit.lines.mid} medios y ${fit.lines.att} delanteros.`,
                benefit: `Cubre ${fit.filled}/10 puestos: ${fit.lines.def} DEF · ${fit.lines.mid} MED · ${fit.lines.att} DEL.`,
                risk: preset.risk,
                motor: "Aplica el sistema al plan activo y actualiza las posiciones de ataque y defensa.",
                level: 0,
                basis: `${preset.badge} · encaje de plantilla` }));
          });
        }

        if (topic === "rival") {
          const context = analystContextData();
          if (!context.rival || !context.rivalStar) {
            add(advisorCard(topic, "info", ["no-rival"],
              "Análisis no disponible",
              "Todavía no tengo información fiable suficiente del rival. Puedo analizar nuestro equipo y preparar un plan general en las otras secciones.",
              { kind: "none" },
              { tags: ["sin-datos"],
                evidence: "El calendario no ha asignado un rival con datos registrados.",
                benefit: "Ninguno hasta que haya rival.",
                risk: "Ninguno.",
                motor: "Sin efecto.",
                basis: "Calidad del dato" }));
          } else {
            const rivalPlayers = (window.PCFPRO && Array.isArray(window.PCFPRO.opponentPlayers)
              ? window.PCFPRO.opponentPlayers.filter(player => player && Number(player.id) !== 101) : [])
              .slice().sort((a, b) => (Number(b.ovr) || 0) - (Number(a.ovr) || 0));
            /* El analista amplía la vigilancia a más referencias cuando
               hay datos (T2 §3.3): mismas tarjetas, más objetivos reales. */
            const rivals = rivalPlayers.slice(0, analystAreaCovered(topic) ? 5 : 3);
            const markers = xi.filter(player => player.dem === "DEF" || player.dem === "MED")
              .sort((a, b) => (Number(b.de) || 0) - (Number(a.de) || 0));
            rivals.forEach((rival, index) => {
              const oppIndex = Math.max(0, (window.PCFPRO.opponentPlayers || []).indexOf(rival));
              const marker = markers[index % markers.length];
              if (!marker) return;
              const key = `rival:mark:${rival.num}:${marker.id}`;
              add(advisorCard(topic, "rival", [rival.num, marker.id, index],
                `Marcaje sobre ${rival.name} (#${rival.num})`,
                batchVoice(key,
                  `${rival.name} es ${index === 0 ? "la principal referencia" : "de las referencias"} de ${context.rival} (valoración ${rival.ovr}); ${marker.name} puede tomar la referencia al saltar.`,
                  `Es un dato de plantilla rival, no una tendencia observada: coordina la ayuda del compañero cercano.`),
                { kind: "mark", playerId: marker.id, oppIndex, mentionedIds: [marker.id], rivalName: context.rival },
                { tags: ["marcaje", "estrella", "emparejamiento"],
                  players: [marker.id],
                  evidence: `${rival.name} figura con valoración ${rival.ovr} en la plantilla de ${context.rival}.`,
                  benefit: `La referencia más peligrosa queda con ${marker.name} de salida.`,
                  risk: "Fijar el marcaje deja el carril del defensor con un paso menos de cobertura.",
                  motor: "Añade un arrow_mark real: el motor lo descuenta en duelos.",
                  level: index === 0 ? 0 : 3,
                  basis: "Informe rival · dato real" }));
            });
            const laneLanes = lanes.filter(lane => lane.enabled || !attackLanes.some(Boolean));
            laneLanes.forEach(lane => {
              const runner = runners[0];
              if (!runner) return;
              const key = `rival:attack:${lane.index}:${runner.id}`;
              add(advisorCard(topic, "rival", ["attack", lane.index, runner.id],
                `Probar ${runner.name} por ${lane.name}`,
                batchVoice(key,
                  `Contra ${context.rival}, el primer ensayo puede buscar a ${runner.name} por ${lane.name} antes de complicar el dibujo.`,
                  `Sin tendencias registradas del rival, la idea se apoya en tus atributos: VEL ${Math.round(Number(runner.ve) || 0)}.`),
                { kind: "sequence", intent: "counter", lane: lane.index, mentionedIds: [runner.id], rivalName: context.rival },
                { tags: ["ataque", lane.name, "espacio"],
                  players: [runner.id],
                  evidence: `No hay debilidad rival observada; la apuesta es por tu velocidad.`,
                  benefit: "Una vía clara para el primer tramo del partido.",
                  risk: "Sin datos rivales, el ensayo puede no corresponder a su punto débil.",
                  motor: "Añade ruptura y finalización al patrón persistido.",
                  level: 2,
                  basis: "Preparación general" }));
            });
            if (markers[0]) {
              const key = `rival:caution:${teamBlock}:${pressHeight}`;
              add(advisorCard(topic, "rival", ["caution", teamBlock],
                "Protegernos de sus contras",
                batchVoice(key,
                  `Contra un rival con referencia rápida como ${rivals[0].name}, un bloque suicida regala la espalda.`,
                  `Si la línea está alta, asegura al menos dos hombres con cobertura tras la primera presión.`),
                { kind: "pressure", block: "Medio Compacto", height: Math.min(pressHeight, 52), intensity: 2 },
                { tags: ["contras", "bloque", "prudencia"],
                  evidence: `${rivals[0].name} es la referencia de ${context.rival}; sin más datos, prudencia.`,
                  benefit: "Menos espacio a la espalda si pierdes el balón arriba.",
                  risk: "Cedes metros y la presión tardará más en llegar.",
                  motor: "Cambia bloque, altura e intensidad: el motor los consume.",
                  level: 2,
                  basis: "Preparación general" }));
            }
          }
        }

        if (topic === "energia") {
          /* Área física (T2 §4): la lectura fina del esfuerzo existe solo
             con preparador físico contratado — staff complementario, no la
             especialidad del segundo. Sin él la categoría sigue accesible
             con su lectura base; con él ganan población nueva (gestión
             anticipada) y evidencia de las carreras reales del dibujo. */
          const deepFit = analystAreaCovered(topic);
          const drawnRuns = player => playSteps.filter(step => step.type === "run" && step.fromId === player.id).length;
          const totalRuns = playSteps.filter(step => step.type === "run").length;
          const tired = xi.filter(player => Number(player.en) > 0 && Number(player.en) < 72)
            .sort((a, b) => (Number(a.en) || 0) - (Number(b.en) || 0));
          const loaded = xi.filter(player => player.duty === "Subir al Ataque" || player.duty === "Libertad Total");
          tired.slice(0, 6).forEach(player => {
            const key = `energy:rest:${player.id}:${Math.round(player.en)}`;
            const runs = deepFit ? drawnRuns(player) : 0;
            add(advisorCard(topic, "energy", [player.id, Math.round(player.en)],
              `${player.name} · ${Math.round(Number(player.en))}% de energía`,
              batchVoice(key,
                `${player.name} llega con ${Math.round(Number(player.en))}% y su responsabilidad actual es «${player.duty}».`,
                `Un recorrido menor preserva su segunda mitad; otra opción es repartir el esfuerzo con el bloque.`),
              { kind: "duty", playerId: player.id, value: "Quedarse Atrás" },
              { tags: ["descanso", "reparto"],
                players: [player.id],
                evidence: `Energía ${Math.round(Number(player.en))}% registrada en la plantilla.${runs ? ` La pizarra ya le pide ${runs} ${runs === 1 ? "carrera" : "carreras"} de máximo esfuerzo.` : ""}`,
                benefit: "Llega con más fuelle al tramo final del partido.",
                risk: "El equipo pierde una salida ofensiva de ese carril.",
                motor: "La responsabilidad se guarda en el modelo y modera su desgaste.",
                severity: Number(player.en) < 52 ? "critical" : "warning",
                basis: "Gestión física" }));
          });
          if (teamPressInt === 3 && tired.length >= 3) {
            const key = `energy:press:${tired.length}:${teamPressInt}`;
            add(advisorCard(topic, "energy", ["press", teamPressInt, tired.length],
              "La presión máxima pide demasiado",
              batchVoice(key,
                `${tired.length} titulares llegan por debajo del 72% y la intensidad está en ${teamPressInt}/3.`,
                `Bajar un punto la intensidad reparte el esfuerzo sin cambiar el bloque ni el dibujo.`),
              { kind: "pressure", block: teamBlock, height: pressHeight, intensity: 2 },
              { tags: ["presión", "sostenibilidad"],
                evidence: `${tired.length} jugadores por debajo del 72% con intensidad ${teamPressInt}/3.`,
                benefit: "La presión se sostiene más minutos con la misma estructura.",
                risk: "El rival tiene un paso más de margen para salir.",
                motor: "La intensidad es un canal real del informe táctico.",
                severity: "warning",
                basis: "Gestión física" }));
          }
          if (loaded.length >= 5) {
            const key = `energy:load:${loaded.length}`;
            add(advisorCard(topic, "energy", ["load", loaded.length],
              `${loaded.length} jugadores con recorrido máximo`,
              batchVoice(key,
                `${loaded.map(player => player.name).slice(0, 3).join(", ")}${loaded.length > 3 ? "…" : ""} cargan con responsabilidades de máximo desgaste.`,
                `Repartir una de ellas en «Equilibrado» suele comprar frescura sin perder la idea.`),
              { kind: "phase", value: "dual" },
              { tags: ["reparto", "responsabilidad"],
                players: loaded.slice(0, 4).map(player => player.id),
                evidence: `${loaded.length} titulares con duty ofensivo o total.`,
                benefit: "El once aguanta mejor la segunda parte.",
                risk: "Un ataque menos numeroso si todos se quedan.",
                motor: "Solo revisión visual; el cambio se decide por jugador.",
                severity: "warning",
                basis: "Gestión física" }));
          }
          if (deepFit) {
            /* Recorrido a medida (familia exclusiva del preparador):
               población NUEVA y disjunta de la de descanso — energía
               72-81% con responsabilidad ofensiva (por debajo del punto
               fresco de 85 pero aún lejos del cansado; un fresco no
               necesita que le dosifiquen — sería ruido). El gestor fino
               reparte antes de que el jugador llegue roto; el duty
               «Equilibrado» modera su desgaste en el informe — consumidor
               real. */
            xi.filter(player => Number(player.en) >= 72 && Number(player.en) < 82
              && (player.duty === "Subir al Ataque" || player.duty === "Libertad Total"))
              .slice(0, 5).forEach(player => {
                const runs = drawnRuns(player);
                const key = `energy:pace:${player.id}:${Math.round(player.en)}:${player.duty}`;
                add(advisorCard(topic, "energy", ["pace", player.id, Math.round(player.en)],
                  `${player.name} · recorrido a medida`,
                  batchVoice(key,
                    `${player.name} llega al ${Math.round(Number(player.en))}% con «${player.duty}»${runs ? ` y la pizarra ya le dibuja ${runs} ${runs === 1 ? "carrera" : "carreras"}` : ""}.`,
                    `Pasándole a «Equilibrado» llega entero al tramo que decide sin desmontar el dibujo.`),
                  { kind: "duty", playerId: player.id, value: "Equilibrado" },
                  { tags: ["reparto", "anticipación"],
                    players: [player.id],
                    evidence: `Energía ${Math.round(Number(player.en))}% · duty «${player.duty}» · ${runs} ${runs === 1 ? "carrera" : "carreras"} dibujadas en la pizarra.`,
                    benefit: "Sostiene su rendimiento en la segunda parte sin perderlo del todo en ataque.",
                    risk: "Su carril llega con menos frecuencia; el desmarque largo pesa menos.",
                    motor: "La responsabilidad se guarda en el modelo y modera su desgaste.",
                    level: 1,
                    basis: "Gestión física fina" }));
              });
            /* Carga colectiva de la pizarra: el preparador lee el dibujo,
               no solo el parte médico — avisa antes de que haya cansados
               cuando las carreras dibujadas y la intensidad se suman. Sin
               duplicar el consejo de presión por cansancio. */
            if (totalRuns >= 6 && teamPressInt >= 2 && !(teamPressInt === 3 && tired.length >= 3)) {
              const key = `energy:collective:${totalRuns}:${teamPressInt}`;
              add(advisorCard(topic, "energy", ["collective", totalRuns, teamPressInt],
                "La pizarra y la presión suman demasiado recorrido",
                batchVoice(key,
                  `El dibujo exige ${totalRuns} carreras ofensivas y la intensidad está en ${teamPressInt}/3 aunque nadie llegue fundido hoy.`,
                  `Bajar un punto la intensidad recorta el gasto colectivo sin tocar ni una flecha.`),
                { kind: "pressure", block: teamBlock, height: pressHeight, intensity: teamPressInt - 1 },
                { tags: ["presión", "sostenibilidad", "anticipación"],
                  evidence: `${totalRuns} carreras dibujadas en la pizarra con intensidad ${teamPressInt}/3.`,
                  benefit: "La misma idea táctica se sostiene más minutos.",
                  risk: "El rival sale con un paso más de margen desde atrás.",
                  motor: "La intensidad es un canal real del informe táctico.",
                  level: 1,
                  basis: "Gestión física fina" }));
            }
          }
          if (!tired.length && !loaded.length) {
            add(advisorCard(topic, "info", ["fresh"],
              "La plantilla llega en buen punto",
              `Nadie está por debajo del 72% y ningún titular carga con recorrido máximo. Si subes la intensidad, hazlo sabiendo que el coste llega a todos.`,
              { kind: "none" },
              { tags: ["estado", "ok"],
                evidence: "Energías y responsabilidades dentro de rango.",
                benefit: "Margen para exigir más sin riesgo inmediato.",
                risk: "Ninguno.",
                motor: "Sin efecto.",
                basis: "Gestión física" }));
          }
        }

        /* Fase 6 (spec §02): permutas, desdoblamientos, sobrecargas y
           trampa de presión como jugadas ensayables etiquetadas. */
        if (topic === "jugadas") {
          const overlaps = xi.filter(player => player.dem === "DEF")
            .sort((a, b) => (Number(b.ve) || 0) - (Number(a.ve) || 0)).slice(0, 3);
          overlaps.forEach(overlap => {
            const side = getActivePos(overlap).y < 50 ? 0 : 2;
            const key = `play:overlap:${overlap.id}:${side}`;
            add(advisorCard(topic, "combination", ["overlap", overlap.id, side],
              `Desdoblamiento de ${overlap.name}`,
              batchVoice(key, `${overlap.name} (VEL ${Math.round(Number(overlap.ve) || 0)}) supera por fuera mientras la banda fija.`,
                `El desdoblamiento solo suma si el medio del mismo lado cubre su espalda.`),
              { kind: "sequence", intent: "overlap", lane: side, mentionedIds: [overlap.id] },
              { tags: ["banda", "desdoblamiento", side === 0 ? "izquierda" : "derecha"],
                players: [overlap.id],
                evidence: `${overlap.name} es la defensa con más velocidad del once.`,
                benefit: "Superioridad exterior sin cambiar la estructura.",
                risk: "Su zona queda abierta si la jugada muere arriba.",
                motor: "Añade la carrera de desdoblamiento al patrón.",
                level: 2,
                basis: "Jugada · desdoblamiento" }));
          });
          lanes.filter(lane => lane.enabled || !attackLanes.some(Boolean)).forEach(lane => {
            const sidePlayers = xi.filter(player => {
              const pos = getActivePos(player);
              return lane.index === 0 ? pos.y < 50 : lane.index === 2 ? pos.y >= 50 : Math.abs(pos.y - 50) < 22;
            }).slice(0, 4);
            if (sidePlayers.length < 2) return;
            const key = `play:overload:${lane.index}:${sidePlayers.map(p => p.id).join("-")}`;
            add(advisorCard(topic, "combination", ["overload", lane.index, ...sidePlayers.map(p => p.id)],
              `Sobrecarga por ${lane.name}`,
              batchVoice(key, `${sidePlayers.map(p => p.name).slice(0, 3).join(", ")} ya gravitan a ${lane.name}; juntarlos crea el 2v1 local.`,
                `La sobrecarga funciona mientras el lado opuesto mantenga la amplitud para el cambio.`),
              { kind: "sequence", intent: "overload", lane: lane.index, mentionedIds: sidePlayers.map(p => p.id) },
              { tags: ["sobrecarga", "superioridad", lane.name],
                players: sidePlayers.map(p => p.id),
                evidence: `${sidePlayers.length} jugadores del dibujo ya ocupan ${lane.name}.`,
                benefit: "Superioridad numérica local en la zona elegida.",
                risk: "Si el rival roba, el lado contrario queda vacío.",
                motor: "Añade carreras convergentes y el pase al patrón.",
                level: 3,
                basis: "Jugada · sobrecarga" }));
          });
          const trappers = defenders.slice(0, 3);
          /* La trampa se abre con el nivel efectivo del tema (T2): el
             estratega la prepara un nivel antes en su área. */
          if (trappers.length >= 2 && analystEffectiveLevel("jugadas") >= 3) {
            const key = `play:trap:${trappers.map(p => p.id).join("-")}`;
            add(advisorCard(topic, "combination", ["trap", ...trappers.map(p => p.id)],
              `Trampa de presión ${trappers[0].name}+${trappers[1].name}`,
              batchVoice(key, `${trappers[0].name} guía hacia la banda y ${trappers[1].name} espera el pase forzado.`,
                `La trampa necesita que la línea acompañe: con la presión en ${pressHeight}% hay que subirla al saltar.`),
              { kind: "sequence", intent: "trap", lane: null, mentionedIds: trappers.map(p => p.id) },
              { tags: ["trampa", "presión", "coordinada"],
                players: trappers.map(p => p.id),
                evidence: `${trappers.map(p => p.name).join(" y ")} son los mejores defensores disponibles.`,
                benefit: "Un robo preparado en zona de salida rival.",
                risk: "Si el primer salto falla, la espalda queda libre.",
                motor: "Añade dos saltos de presión al patrón persistido.",
                level: 3,
                basis: "Jugada · trampa de presión" }));
          }
          const swapPair = xi.filter(player => player.dem === "MED").slice(0, 2);
          if (swapPair.length === 2) {
            const [a, b] = swapPair;
            const key = `play:swap:${a.id}:${b.id}`;
            add(advisorCard(topic, "combination", ["swap", a.id, b.id],
              `Permuta ${a.name}↔${b.name}`,
              batchVoice(key, `Intercambiar a ${a.name} y ${b.name} puede arrastrar a sus marcadores y abrir el pasillo que dejan.`,
                `La permuta solo sorprende una vez; úsala cuando el rival ya conozca tu dibujo.`),
              { kind: "swap", playerId: a.id, otherId: b.id, mentionedIds: [a.id, b.id] },
              { tags: ["permuta", "interior", "centro"],
                players: [a.id, b.id],
                evidence: `${a.name} y ${b.name} juegan por dentro en el dibujo actual.`,
                benefit: "Desordena las referencias de marca del rival.",
                risk: "Ambos reciben en zona nueva: un mal primer toque regala la contra.",
                motor: "Intercambia sus posiciones del dibujo persistido.",
                level: 3,
                basis: "Jugada · permuta" }));
          }
        }

        /* Puerta de nivel por tema (T2): en el área cubierta por la
           especialidad el nivel efectivo sube +1 — el especialista ve
           antes lo que otro segundo vería un nivel más arriba. */
        const minLevel = analystEffectiveLevel(topic);
        return out.filter(card => (card.level || 0) <= minLevel);
      }

      /* ————— Puntuación explicable de propuestas (T4,
         docs/TACTICA-PUNTUACION.md) —————
         Nueve criterios en escala 0-2 (más alto = más favorable; en
         coste/riesgo/complejidad la escala es de virtud: 2 = coste
         bajo, riesgo bajo, manejo simple). Total = suma ponderada con
         pesos fijos; empates exactos por id ascendente, nunca azar.
         Función pura y determinista (spec §07.13). */

      const ADVISOR_SCORE_ORDER = ["relevance", "fit", "position", "benefit", "cost", "risk", "confidence", "complexity", "diversity"];
      const ADVISOR_SCORE_WEIGHTS = { relevance: 3, fit: 2, position: 1, benefit: 2, cost: 1, risk: 1, confidence: 2, complexity: 1, diversity: 2 };
      const ADVISOR_SCORE_LABELS = {
        relevance: ["Relevancia baja", "Relevancia media", "Relevancia alta"],
        fit: ["Encaje bajo", "Encaje medio", "Encaje alto"],
        position: ["Encaje posicional bajo", "Encaje posicional medio", "Encaje posicional alto"],
        benefit: ["Beneficio bajo", "Beneficio medio", "Beneficio alto"],
        cost: ["Coste físico alto", "Coste físico medio", "Coste físico bajo"],
        risk: ["Riesgo alto", "Riesgo medio", "Riesgo bajo"],
        confidence: ["Confianza baja", "Confianza media", "Confianza plena"],
        complexity: ["Manejo complejo", "Manejo medio", "Manejo simple"],
        diversity: ["Variedad baja", "Variedad media", "Variedad alta"]
      };
      /* Zona de diagnóstico que cada tema responde (coherente con
         findingZone): un tema con aviso activo en su zona hace sus
         propuestas más relevantes — responden a un problema detectado. */
      const ADVISOR_SCORE_ZONE = {
        ataque: "att", jugadas: "att", asociaciones: "att",
        defensa: "def", dual: "def", energia: "fis",
        roles: "mid", planes: "mid", esquemas: "mid"
      };

      function advisorAttrLevel(value) {
        const amount = Number(value) || 0;
        return amount >= 80 ? 2 : amount >= 68 ? 1 : 0;
      }

      function advisorScoreParticipants(card) {
        const action = card.action || {};
        const ids = new Set();
        (card.players || []).forEach(id => ids.add(id));
        (Array.isArray(action.mentionedIds) ? action.mentionedIds : []).forEach(id => ids.add(id));
        if (action.playerId != null) ids.add(action.playerId);
        if (action.otherId != null) ids.add(action.otherId);
        return [...ids];
      }

      /* Suelo de incompatibles (T4 §6 capa 2): una tarjeta con algún
         participante fuera del once vivo no puede superar a ninguna
         viable. La capa 1 es la regeneración misma del catálogo. */
      function advisorPlayerViable(card) {
        return advisorScoreParticipants(card).every(id => advisorPlayerInXi(id));
      }

      function advisorRelevanceScore(card) {
        const action = card.action || {};
        if (action.kind === "none" || card.kind === "info") return 0;
        if (card.kind === "finding") return card.severity === "critical" ? 2 : 1;
        if (card.topic === "energia") return card.severity === "critical" ? 2 : 1;
        const zone = ADVISOR_SCORE_ZONE[card.topic];
        if (zone && analystFindings().some(finding =>
          findingZone(String(finding.id).replace(/^finding:/, "")) === zone)) return 2;
        return 1;
      }

      function advisorFitScore(card) {
        const action = card.action || {};
        const ids = Array.isArray(action.mentionedIds) ? action.mentionedIds : [];
        const playerOf = id => squad.find(item => item.id === id);
        const attrOf = (id, metric) => {
          const player = playerOf(id);
          return player ? Number(player[metric]) || 0 : 0;
        };
        if (action.kind === "sequence") {
          if (!ids.length) return 1;
          const intent = action.intent || "control";
          let metrics;
          if (intent === "press" || intent === "press-band" || intent === "trap") metrics = ids.map(() => "de");
          else if (intent === "overlap") metrics = ids.length >= 2 ? ["pa", "ve"] : ["ve"];
          else if (intent === "overload") metrics = ids.map(() => "pa");
          else if (intent === "exit") metrics = ids.map(() => "pa");
          else if (intent === "link") metrics = ids.map((id, index) => index === 0 ? "de" : "pa");
          else metrics = ["pa", "ve", "rm"];
          /* Aproximación documentada (T4 §3): la métrica se elige por la
             posición de la mención en la cadena; si sobran menciones
             repite la última. Lo que importa es la diferenciación real. */
          const levels = ids.map((id, index) =>
            advisorAttrLevel(attrOf(id, metrics[Math.min(index, metrics.length - 1)])));
          return Math.round(levels.reduce((sum, level) => sum + level, 0) / levels.length);
        }
        if (action.kind === "mark") return advisorAttrLevel(attrOf(action.playerId, "de"));
        if (action.kind === "role") {
          const player = playerOf(action.playerId);
          if (!player) return 1;
          const best = player.dem === "DEF" ? Math.max(Number(player.pa) || 0, Number(player.ve) || 0)
            : player.dem === "MED" ? Math.max(Number(player.de) || 0, Number(player.pa) || 0)
              : Math.max(Number(player.rm) || 0, Number(player.ve) || 0);
          return advisorAttrLevel(best);
        }
        if (action.kind === "retrain") {
          const metric = action.dem === "DEL" ? "rm" : action.dem === "DEF" ? "de" : "pa";
          return advisorAttrLevel(attrOf(action.playerId, metric));
        }
        if (action.kind === "formation") return advisorAttrLevel(action.fitScore);
        return 1;
      }

      function advisorPositionScore(card) {
        const action = card.action || {};
        /* La reconversión propone salir de la demarcación natural por
           definición: encaje posicional bajo y la tarjeta lo explica. */
        if (action.kind === "retrain") return 0;
        if (action.kind === "formation") return Number(action.filled) >= 10 ? 2 : Number(action.filled) >= 8 ? 1 : 0;
        if (action.kind === "role") {
          const player = squad.find(item => item.id === action.playerId);
          return player && (ADVISOR_ROLES_BY_DEM[player.dem] || []).includes(action.role) ? 2 : 0;
        }
        if (action.kind === "sequence" && (action.lane === 0 || action.lane === 2)) {
          const ids = Array.isArray(action.mentionedIds) ? action.mentionedIds : [];
          const keyId = ["control", "band", "counter", "finish"].includes(action.intent) && ids[1] != null ? ids[1] : ids[0];
          const player = squad.find(item => item.id === keyId);
          if (!player) return 1;
          const y = getActivePos(player).y;
          const lane = y < 44 ? 0 : y > 56 ? 2 : 1;
          return lane === action.lane ? 2 : lane === 1 ? 1 : 0;
        }
        return 1;
      }

      function advisorBenefitScore(card) {
        const action = card.action || {};
        if (card.kind === "finding") return card.severity === "critical" ? 2 : 1;
        /* sequence y pressure son los canales con efecto medido en el
           motor (T1 patrones, mide-tactica-real); el beneficio no
           depende de la combinación concreta — eso lo gradúan fit y
           diversity, no se fabrica aquí. */
        if (action.kind === "sequence" || action.kind === "pressure") return 2;
        if (action.kind === "formation") return Number(action.fitScore) >= 80 ? 2 : 1;
        if (action.kind === "retrain") {
          const player = squad.find(item => item.id === action.playerId);
          if (!player) return 1;
          const metric = action.dem === "DEL" ? "rm" : action.dem === "DEF" ? "de" : "pa";
          const est = Math.max(40, Math.round((Number(player.me) || 0) - 6 + ((Number(player[metric]) || 0) - 70) * .3));
          const me = Number(player.me) || 0;
          return est >= me ? 2 : est >= me - 4 ? 1 : 0;
        }
        if (action.kind === "phase" || action.kind === "none") return 0;
        return 1;
      }

      function advisorCostScore(card) {
        const action = card.action || {};
        if (action.kind === "sequence") {
          let score = ["trap", "press", "press-band", "overload"].includes(action.intent) ? 0
            : ["counter", "band", "overlap", "finish"].includes(action.intent) ? 1 : 2;
          const tiredInvolved = advisorScoreParticipants(card).some(id => {
            const player = squad.find(item => item.id === id);
            return player && Number(player.en) > 0 && Number(player.en) < 68;
          });
          if (tiredInvolved) score = Math.max(0, score - 1);
          return score;
        }
        if (action.kind === "pressure") {
          const intensity = Math.max(1, Math.min(3, Number(action.intensity) || teamPressInt));
          let score = intensity >= 3 ? 0 : intensity === 2 ? 1 : 2;
          const xi = starters();
          const avg = xi.length ? xi.reduce((sum, player) => sum + (Number(player.en) || 0), 0) / xi.length : 100;
          if (avg < 70 && intensity >= 2) score = Math.max(0, score - 1);
          return score;
        }
        if (action.kind === "duty") return action.value === "Subir al Ataque" ? 1 : 2;
        if (action.kind === "phase" || action.kind === "none") return 2;
        return 1;
      }

      function advisorRiskScore(card) {
        const action = card.action || {};
        if (action.kind === "sequence") {
          if (action.intent === "trap") return 0;
          return ["counter", "overload", "press", "press-band", "overlap"].includes(action.intent) ? 1 : 2;
        }
        if (action.kind === "pressure") {
          const height = Number(action.height) || pressHeight;
          return height >= 64 ? 0 : height >= 45 ? 1 : 2;
        }
        if (action.kind === "retrain") return 1;
        if (action.kind === "duty") return action.value === "Subir al Ataque" ? 1 : 2;
        if (action.kind === "mark" || action.kind === "swap" || action.kind === "plan"
          || action.kind === "lane" || action.kind === "width" || action.kind === "transition") return 1;
        return 2;
      }

      function advisorConfidenceScore(card) {
        const action = card.action || {};
        if (card.kind === "finding") return 2;
        /* Rival: dato de plantilla, no tendencia observada — lo dice la
           propia tarjeta. La cobertura de análisis levanta un punto. */
        if (card.topic === "rival" || action.rivalName) return analystCoverage().analisis ? 1 : 0;
        const effective = analystEffectiveLevel(card.topic);
        let score = effective >= 4 ? 2 : effective >= 2 ? 1 : 0;
        if (card.topic === "energia" && fitnessCoachPerson()) score = Math.min(2, score + 1);
        return score;
      }

      function advisorComplexityScore(card) {
        const action = card.action || {};
        if (action.kind === "retrain" || action.kind === "swap") return 0;
        if (action.kind === "sequence" && (action.intent === "trap" || action.intent === "overload")) return 0;
        if (action.kind === "none" || action.kind === "phase" || action.kind === "lane"
          || action.kind === "width" || action.kind === "transition" || action.kind === "duty"
          || action.kind === "role") return 2;
        return 1;
      }

      /* Clave de mecanismo (spec §07.8): cuándo dos propuestas son la
         misma idea con otro jugador. El carril cuenta como variación de
         zona — el spec la admite como eje de distinción. */
      function advisorMechanismKey(card) {
        const action = card.action || {};
        if (card.kind === "finding") return `finding:${card.id}`;
        if (action.kind === "sequence") return `seq:${action.intent || "control"}:${action.lane == null ? "x" : action.lane}`;
        if (action.kind === "role") return `role:${action.role}`;
        if (action.kind === "duty") return `duty:${action.value}`;
        if (action.kind === "retrain") return `retrain:${action.dem}`;
        if (action.kind === "pressure") return `press:${action.block}:${action.height}`;
        if (action.kind === "mark") return "mark";
        if (action.kind === "swap") return "swap";
        if (action.kind === "plan") return `plan:${action.value}`;
        if (action.kind === "formation") return `formation:${action.value}`;
        if (action.kind === "phase") return `phase:${action.value}`;
        if (action.kind === "lane") return "lane";
        if (action.kind === "width") return "width";
        if (action.kind === "transition") return `transition:${action.value}`;
        return `info:${action.kind || card.kind}`;
      }

      /* Puntuación completa y determinista. counts = recuento de
         mecanismos ya presentes en la mesa (la diversidad es el único
         criterio contextual: mide contra lo ya mostrado, spec §07.7). */
      function advisorScore(card, counts = {}) {
        const parts = {
          relevance: advisorRelevanceScore(card),
          fit: advisorFitScore(card),
          position: advisorPositionScore(card),
          benefit: advisorBenefitScore(card),
          cost: advisorCostScore(card),
          risk: advisorRiskScore(card),
          confidence: advisorConfidenceScore(card),
          complexity: advisorComplexityScore(card)
        };
        const seen = counts[advisorMechanismKey(card)] || 0;
        parts.diversity = seen === 0 ? 2 : seen === 1 ? 1 : 0;
        const viable = advisorPlayerViable(card);
        let total = ADVISOR_SCORE_ORDER.reduce((sum, key) => sum + (parts[key] || 0) * ADVISOR_SCORE_WEIGHTS[key], 0);
        if (!viable) total -= 100;
        return { ...parts, total, viable };
      }

      function advisorTopicCounts(topic) {
        const counts = {};
        (analystPending[topic] || []).forEach(item => {
          const key = advisorMechanismKey(item);
          counts[key] = (counts[key] || 0) + 1;
        });
        return counts;
      }

      /* Selección greedy determinista (T4 §4): la puntuación ES la
         ordenación de la cola — su consumidor real, nada decorativo.
         En cada paso se toma el máximo total con el recuento vivo de
         mecanismos (empate exacto → id ascendente) y se estampa el
         desglose en la tarjeta: la puntuación con la que entró en la
         mesa. Los totales estampados quedan monótonos no crecientes —
         la diversidad solo puede decrecer cuando el recuento crece. */
      function advisorRankedCandidates(topic, take) {
        const pool = unseenAdvisorCatalog(topic);
        const counts = advisorTopicCounts(topic);
        const picked = [];
        while (picked.length < take && pool.length) {
          let bestIndex = -1, bestScore = null;
          for (let index = 0; index < pool.length; index++) {
            const score = advisorScore(pool[index], counts);
            if (!bestScore || score.total > bestScore.total
              || (score.total === bestScore.total && pool[index].id < pool[bestIndex].id)) {
              bestScore = score;
              bestIndex = index;
            }
          }
          const winner = pool.splice(bestIndex, 1)[0];
          winner.score = bestScore;
          const key = advisorMechanismKey(winner);
          counts[key] = (counts[key] || 0) + 1;
          picked.push(winner);
        }
        return picked;
      }

      /* Fila visible del desglose (spec §07.7: explicable, sin nota
         cruda): los tres criterios de mayor contribución centrada
         |(puntuación − 1) × peso| — lo que empuja la tarjeta arriba o
         la sostiene abajo — traducidos por plantilla fija criterio×
         nivel. Cero composición libre, cero números. */
      function advisorScoreText(card) {
        const score = card.score || advisorScore(card, advisorTopicCounts(card.topic));
        const rankedKeys = ADVISOR_SCORE_ORDER.map((key, order) => ({
          key, order,
          contribution: ((score[key] || 0) - 1) * ADVISOR_SCORE_WEIGHTS[key],
          value: score[key] || 0
        })).sort((a, b) => Math.abs(b.contribution) - Math.abs(a.contribution) || a.order - b.order);
        return rankedKeys.slice(0, 3).map(item => ADVISOR_SCORE_LABELS[item.key][item.value]).join(" · ");
      }

      /* ————— Alternativas comparables de intensidad (T6,
         docs/TACTICA-ALTERNATIVAS.md) —————
         spec §07.9: cuando una propuesta tiene un gradiente de
         intensidad REAL en el motor, la misma idea se ofrece en dosis
         conservadora/equilibrada/agresiva comparadas — coste, riesgo y
         cambios concretos —; cuando solo hay una opción sensata no se
         fabrican tres. El gradiente es real solo donde el motor lo
         consume: presión (bloque/altura/intensidad son canales del
         informe táctico) y responsabilidad (duty mueve desgaste y
         balance por jugador). Las secuencias no lo tienen: son patrones
         aditivos, no ajustes excluyentes, y la agresividad entre intents
         pertenece a mecanismos distintos que ya compiten en la cola
         (spec §07.8) — ofrecerlas como dosis de una misma idea sería
         renombrado. «2v1 en Bandas» queda fuera del eje: es una
         variante de foco, no de intensidad. */

      const ADVISOR_PRESSURE_LADDER = [
        { block: "Bloque Bajo", height: 34, intensity: 1, intent: "Proteger la espalda" },
        { block: "Medio Compacto", height: 50, intensity: 2, intent: "Replegar y cerrar el centro" },
        { block: "Presión Alta", height: 68, intensity: 3, intent: "Saltar tras pérdida" }
      ];
      const ADVISOR_ALT_STANCES = ["Conservadora", "Equilibrada", "Más agresiva"];
      const ADVISOR_DUTY_LADDER = ["Quedarse Atrás", "Equilibrado", "Subir al Ataque"];

      function advisorPressureRank(block) {
        const index = ADVISOR_PRESSURE_LADDER.findIndex(item => item.block === block);
        return index < 0 ? 1 : index;
      }

      /* Orden de agresividad del ajuste de presión: primero el bloque,
         después la intensidad, al final la altura fina. Solo sirve para
         ordenar y filtrar la escalera — nunca se muestra como número. */
      function advisorPressureAggression(point) {
        return advisorPressureRank(point.block) * 100
          + Math.max(1, Math.min(3, Number(point.intensity) || 2)) * 10
          + (Number(point.height) || 50) / 10;
      }

      /* Misma tolerancia que el propio generador de formas de bloque:
         un peldaño dentro de ella respecto al ajuste vivo no es un
         cambio — ofrecerlo sería fabricar una alternativa vacía. */
      function advisorPressureSamePoint(a, b) {
        return a && b && a.block === b.block
          && Math.abs((Number(a.height) || 50) - (Number(b.height) || 50)) < 8
          && Math.max(1, Math.min(3, Number(a.intensity) || 2)) === Math.max(1, Math.min(3, Number(b.intensity) || 2));
      }

      function advisorDutyAggression(value) {
        const index = ADVISOR_DUTY_LADDER.indexOf(value);
        /* Libertad Total queda por encima de la escalera (el asesor no
           la propone, pero puede ser la responsabilidad actual). */
        return index < 0 ? 3 : index;
      }

      /* Comparación medible de cada fila con el vocabulario ya
         explicable de T4 (spec §07.9: comparar beneficio y riesgo sin
         números crudos). El beneficio de los ajustes de presión/duty es
         plano por familia en la puntuación (T4 §3) — lo que diferencia
         las dosis es coste y riesgo, y eso es lo que la fila enseña. */
      function advisorAltCompare(card, action) {
        const probe = { ...card, action };
        return `${ADVISOR_SCORE_LABELS.cost[advisorCostScore(probe)]} · ${ADVISOR_SCORE_LABELS.risk[advisorRiskScore(probe)]}`;
      }

      function advisorPressureRowMain(action, intent) {
        const params = `${action.block} · altura ${Math.round(Number(action.height) || 0)}% · intensidad ${Math.max(1, Math.min(3, Number(action.intensity) || 2))}/3`;
        return intent ? `${intent} — ${params}` : params;
      }

      /* Escalera de presión. Dos ejes honestos según lo que la acción
         modula: si cambia el bloque (o solo la altura dentro del mismo
         bloque) los peldaños son los tres anclajes canónicos — las
         posturas que el propio juego nombra —; si solo modula la
         intensidad dentro del bloque actual, la escala ordinal 1-3 con
         bloque y altura fijos en los de la propuesta. Filtros de no
         fabricación: nunca un peldaño que ya es el ajuste actual
         (no-op), nunca la propia propuesta duplicada, y en modulación
         de intensidad nada que sobrepase el ajuste vivo en la dirección
         contraria a la de la propuesta (una dosis que baja no ofrece
         subir: eso es rechazar la idea, no una variante de ella). */
      function advisorPressureAlternatives(card) {
        const a = card.action;
        const current = { block: teamBlock, height: pressHeight, intensity: teamPressInt };
        const own = {
          block: a.block || teamBlock,
          height: Math.max(24, Math.min(72, Number(a.height) || pressHeight)),
          intensity: Math.max(1, Math.min(3, Number(a.intensity) || teamPressInt))
        };
        const structural = own.block !== teamBlock;
        const intensityModulation = !structural && own.intensity !== teamPressInt;
        const ladder = [];
        if (!intensityModulation) {
          ADVISOR_PRESSURE_LADDER.forEach((item, rung) => ladder.push({
            action: { kind: "pressure", block: item.block, height: item.height, intensity: item.intensity },
            rung, intent: item.intent
          }));
        } else {
          [1, 2, 3].forEach(intensity => ladder.push({
            action: { kind: "pressure", block: own.block, height: own.height, intensity },
            rung: intensity - 1, intent: null
          }));
        }
        const ownAction = { kind: "pressure", ...own };
        const matched = ladder.find(point => advisorPressureSamePoint(point.action, ownAction));
        const ownRung = matched ? matched.rung
          : intensityModulation ? own.intensity - 1 : advisorPressureRank(own.block);
        const ownAgg = advisorPressureAggression(ownAction);
        const curAgg = advisorPressureAggression(current);
        const rows = [];
        const pushRow = (action, rung, intent, isOwn) => rows.push({
          stance: ADVISOR_ALT_STANCES[Math.max(0, Math.min(2, rung))],
          own: !!isOwn,
          action,
          aggression: advisorPressureAggression(action),
          main: advisorPressureRowMain(action, isOwn && !matched ? null : intent),
          compare: advisorAltCompare(card, action)
        });
        ladder.forEach(point => {
          if (matched === point) return;
          if (advisorPressureSamePoint(point.action, current)) return;
          if (intensityModulation) {
            const agg = advisorPressureAggression(point.action);
            if (ownAgg < curAgg && agg >= curAgg) return;
            if (ownAgg > curAgg && agg <= curAgg) return;
          }
          pushRow(point.action, point.rung, point.intent, false);
        });
        if (!rows.length) return null;
        pushRow(ownAction, ownRung, matched ? matched.intent : null, true);
        rows.sort((x, y) => x.aggression - y.aggression);
        return { axis: "pressure", rows };
      }

      /* Escalera de responsabilidad: ordinal y consumida por el motor
         (desgaste y balance ataque/defensa por jugador). En el tema de
         energía la propuesta existe para conservar — nunca ofrece
       escalar el esfuerzo por encima de lo que el jugador ya tiene. */
      function advisorDutyAlternatives(card) {
        const a = card.action;
        const player = squad.find(item => item.id === a.playerId);
        if (!player) return null;
        const currentDuty = player.duty || "Equilibrado";
        const curAgg = advisorDutyAggression(currentDuty);
        const ownRung = ADVISOR_DUTY_LADDER.indexOf(a.value);
        if (ownRung < 0) return null;
        const rows = [];
        const pushRow = (value, rung, isOwn) => rows.push({
          stance: ADVISOR_ALT_STANCES[rung],
          own: !!isOwn,
          action: { kind: "duty", playerId: a.playerId, value },
          aggression: rung,
          main: `«${value}» para ${player.name}`,
          compare: advisorAltCompare(card, { kind: "duty", playerId: a.playerId, value })
        });
        ADVISOR_DUTY_LADDER.forEach((value, rung) => {
          if (value === a.value || value === currentDuty) return;
          if (card.topic === "energia") {
            if (ownRung < curAgg && rung >= curAgg) return;
            if (ownRung > curAgg && rung <= curAgg) return;
          }
          pushRow(value, rung, false);
        });
        if (!rows.length) return null;
        pushRow(a.value, ownRung, true);
        rows.sort((x, y) => x.aggression - y.aggression);
        return { axis: "duty", rows };
      }

      /* Marco de alternativas por propuesta: null donde no existe
         gradiente real — secuencias, roles, marcajes, planes y demás
         familias discretas o aditivas quedan fuera por diseño, y el
         detalle no muestra nada (spec §07.9: no forzar tres). */
      function advisorAlternatives(card) {
        if (!card || !card.action) return null;
        if (card.action.kind === "pressure") return advisorPressureAlternatives(card);
        if (card.action.kind === "duty") return advisorDutyAlternatives(card);
        return null;
      }

      /* Opciones prefijadas por tema (spec §05.4): cada grupo filtra o
         reordena el catálogo; ninguna opción es texto libre. T6: el
         grupo «¿Cómo lo resolvemos?» (min/eq/max) se retira — no tenía
         consumidor en advisorFilter y era decorativo (violación de
         spec §03.12); la implementación honesta de §07.9 es el marco
         de alternativas por propuesta (advisorAlternatives). */
      function advisorOptions(topic) {
        const opts = {
          diagnostico: [
            { group: "zone", label: "¿Qué zona revisamos?", options: [
              { v: "all", t: "Todos los avisos" }, { v: "def", t: "Defensa" },
              { v: "mid", t: "Medio" }, { v: "att", t: "Ataque" }, { v: "fis", t: "Estado físico" }] }
          ],
          ataque: [
            { group: "goal", label: "¿Qué quieres mejorar?", options: [
              { v: "any", t: "Cualquiera" }, { v: "salida", t: "Sacar el balón" },
              { v: "banda", t: "Jugar por banda" }, { v: "interior", t: "Jugar por dentro" }] }
          ],
          defensa: [
            { group: "how", label: "¿Cómo defendemos?", options: [
              { v: "any", t: "Cualquiera" }, { v: "bajo", t: "Proteger el área" },
              { v: "medio", t: "Mantener el bloque" }, { v: "alta", t: "Presionar arriba" },
              { v: "perdida", t: "Presionar al perderla" }] }
          ],
          dual: [
            { group: "which", label: "¿Qué transición corregimos?", options: [
              { v: "atkdef", t: "Ataque a defensa" }, { v: "defatk", t: "Defensa a ataque" }, { v: "both", t: "Ambas" }] }
          ],
          jugadas: [
            { group: "type", label: "¿Qué jugada ensayamos?", options: [
              { v: "any", t: "Ver todas" }, { v: "exit", t: "Salida desde atrás" },
              { v: "band", t: "Progresión por banda" }, { v: "control", t: "Combinación interior" },
              { v: "counter", t: "Ruptura al espacio" }, { v: "finish", t: "Centro y remate" },
              { v: "advanced", t: "Jugadas avanzadas" }] }
          ],
          roles: [
            { group: "what", label: "¿Qué revisamos?", options: [
              { v: "role", t: "Roles" }, { v: "duty", t: "Responsabilidades" },
              { v: "support", t: "Apoyos" }, { v: "retrain", t: "Reconversión" }] }
          ],
          asociaciones: [
            { group: "pair", label: "¿Qué asociación buscamos?", options: [
              { v: "any", t: "Recomiéndame una" }, { v: "lateral-extremo", t: "Lateral y extremo" },
              { v: "pivote-organizador", t: "Pivote y organizador" }, { v: "mediapunta-delantero", t: "Mediapunta y delantero" },
              { v: "pareja-delanteros", t: "Pareja de delanteros" }, { v: "central-medio", t: "Central y medio de salida" }] }
          ],
          planes: [],
          esquemas: [
            { group: "fit", label: "¿Qué estilo buscamos?", options: [
              { v: "best", t: "Mejor encaje" }, { v: "attack", t: "Más ataque" },
              { v: "control", t: "Más control" }, { v: "defense", t: "Más seguridad" }] }
          ],
          rival: [
            { group: "prep", label: "¿Qué preparamos?", options: [
              { v: "any", t: "Revisar rival" },
              { v: "estrella", t: "Frenar su referencia" }, { v: "debil", t: "Atacar su zona" },
              { v: "presion", t: "Evitar su presión" }, { v: "contra", t: "Proteger contras" }, { v: "duelos", t: "Comparar emparejamientos" }] }
          ],
          energia: [
            { group: "prio", label: "¿Qué priorizamos?", options: [
              { v: "any", t: "Ver todas" },
              { v: "fresh", t: "Llegar frescos al final" }, { v: "press", t: "Mantener presión" },
              { v: "reparto", t: "Repartir esfuerzos" }, { v: "ruta", t: "Reducir recorridos" }] }
          ]
        };
        return opts[topic] || [];
      }

      function advisorQuery(topic) {
        if (!analystQuery[topic]) analystQuery[topic] = {};
        const allowed = {
          diagnostico: ["zone"], ataque: ["goal"], defensa: ["how"], dual: ["which"],
          jugadas: ["type"], roles: ["what"], asociaciones: ["pair"], planes: ["cmp"],
          esquemas: ["fit"], rival: ["prep"], energia: ["prio"]
        }[topic] || [];
        Object.keys(analystQuery[topic]).forEach(key => {
          if (!allowed.includes(key)) delete analystQuery[topic][key];
        });
        return analystQuery[topic];
      }

      /* Efectos inmediatos de algunas opciones prefijadas: la elección de
         transición Dual mueve la fase real de la pizarra. */
      function advisorApplyOptionSideEffect(topic, group, value) {
        if (topic === "dual" && group === "which") {
          pitchPhase = value === "atkdef" ? "attack" : value === "defatk" ? "defense" : "dual";
          syncAdvisorControls();
          renderPitch();
        }
      }

      function findingZone(id) {
        if (/^(energy:|affinity:)/.test(id)) return "fis";
        if (/^(keepers:|slow-high-line:|line-order|block:|press:|marking:|mark:|exposure:)/.test(id)) return "def";
        if (/^(isolated:|lanes:|width:|play:)/.test(id)) return "att";
        return "mid";
      }

      /* Filtra el catálogo según las opciones prefijadas visibles. */
      function advisorFilter(topic, card) {
        /* Jugada activa en la pizarra: mientras haya pasos ensayados, toda
           propuesta de secuencia es excluyente — aceptarla la concatenaría
           con la que se está trabajando y el simulador mezclaría jugadas
           distintas en una sola animación. No se ofrecen en ningún tema
           (ataque y rival también inyectan secuencias en la misma pizarra);
           al vaciar los pasos vuelven solas. */
        if (playSteps.length && card && card.action && card.action.kind === "sequence") return false;
        const q = advisorQuery(topic);
        const tags = card.tags || [];
        const kind = card.action ? card.action.kind : "none";
        const intent = card.action && card.action.intent;
        if (topic === "diagnostico" && q.zone && q.zone !== "all") {
          if (card.kind === "finding" && !card.id.startsWith("finding:balanced:") && findingZone(card.id.replace(/^finding:/, "")) !== q.zone) return false;
        }
        if (topic === "ataque") {
          if (q.goal === "banda" && !(intent === "band" || tags.includes("banda"))) return false;
          if (q.goal === "interior" && !(intent === "control" || tags.includes("interior"))) return false;
          if (q.goal === "area" && !(intent === "finish" || tags.includes("área") || tags.includes("llegada"))) return false;
          if (q.goal === "ruptura" && intent !== "counter") return false;
          if (q.goal === "salida" && !(intent === "exit" || tags.includes("salida"))) return false;
        }
        if (topic === "defensa") {
          const pressureAction = kind === "pressure" ? card.action : null;
          if (q.how === "bajo" && !(pressureAction
            && (pressureAction.block === "Bloque Bajo" || pressureAction.height <= 40))) return false;
          if (q.how === "medio" && pressureAction?.block !== "Medio Compacto") return false;
          if (q.how === "alta" && !(intent === "press" || pressureAction?.block === "Presión Alta")) return false;
          if (q.how === "perdida" && !(intent === "press" || (pressureAction && Number(pressureAction.intensity) >= 2))) return false;
          if (q.how === "contra" && pressureAction?.block !== "Bloque Bajo") return false;
        }
        if (topic === "jugadas") {
          if (q.type && q.type !== "any") {
            const wanted = q.type;
            const match = wanted === "advanced"
              ? ["overlap", "overload", "trap", "press", "press-band"].includes(intent) || kind === "swap"
              : intent === wanted || (wanted === "finish" && intent === "finish")
                || (wanted === "band" && intent === "band")
                || (wanted === "control" && intent === "link");
            if (!match) return false;
          }
        }
        if (topic === "roles" && q.what && q.what !== "role") {
          if (q.what === "duty" && card.action.kind !== "duty") return false;
          if (q.what === "support" && card.action.kind !== "duty" && card.action.kind !== "role") return false;
          if (q.what === "retrain" && card.action.kind !== "retrain") return false;
        }
        if (topic === "asociaciones" && q.pair && q.pair !== "any" && !tags.includes(q.pair)) return false;
        if (topic === "planes" && q.cmp && q.cmp !== "any") {
          if (q.cmp === "review" && kind !== "review") return false;
          if ((q.cmp === "b" || q.cmp === "c")) {
            if (kind === "phase") return false;
            if (kind === "plan" && card.action.value !== { b: 1, c: 2 }[q.cmp]) return false;
          }
        }
        if (topic === "esquemas" && q.fit && q.fit !== "best") {
          const style = q.fit === "attack" ? "ofensivo"
            : q.fit === "control" ? "control" : "defensivo";
          if (!tags.includes(style)) return false;
        }
        if (topic === "rival" && q.prep) {
          if (q.prep === "estrella" && !(tags.includes("estrella") || tags.includes("marcaje"))) return false;
          if (q.prep === "debil" && !tags.includes("ataque") && !tags.includes("espacio")) return false;
          if (q.prep === "contra" && !tags.includes("contras") && !tags.includes("bloque")) return false;
          if (q.prep === "duelos" && !tags.includes("emparejamiento") && !tags.includes("marcaje")) return false;
        }
        if (topic === "energia" && q.prio) {
          if (q.prio === "fresh" && !tags.includes("descanso")) return false;
          if (q.prio === "press" && !tags.includes("presión")) return false;
          if (q.prio === "reparto" && !tags.includes("reparto")) return false;
          if (q.prio === "ruta" && !tags.includes("descanso") && !tags.includes("reparto")) return false;
        }
        return true;
      }

      /* Precarga por tema (T2 §3.2): el nivel efectivo amplía la cola
         disponible, pero la interfaz solo enseña hasta tres opciones por
         tanda; «Más propuestas» revela el resto bajo demanda. */
      function advisorBatchSize(topic) {
        const level = topic ? analystEffectiveLevel(topic) : analystLevel();
        return Math.min(7, 2 + Math.floor(level * .8));
      }

      function advisorDisplayBatchSize(topic) {
        return topic === "planes" || topic === "jugadas" ? 3 : Math.min(2, advisorBatchSize(topic));
      }

      function advisorBasicCard(topic, card) {
        if (!ADVISOR_BASIC_TOPICS.has(topic)) return true;
        const kind = card.action?.kind || "none";
        if (topic === "diagnostico") {
          /* «role» entra desde el reparto por demarcación: tras un cambio
             de esquema el rol a revisar es el aviso más urgente y su
             remedio ya existe (aplicar rol recomendado) — no es un
             finding de solo lectura como «phase». */
          return card.kind === "finding" && ["pressure", "width", "transition", "lane", "position", "role", "retrain"].includes(kind);
        }
        if (topic === "ataque") return ["width", "transition", "lane"].includes(kind);
        if (topic === "defensa") return kind === "pressure";
        if (topic === "esquemas") return kind === "formation";
        if (topic === "planes") return kind === "plan";
        /* Jugadas básicas: solo los ensayos directos (salida, banda,
           combinación, ruptura, remate). Las variantes complejas
           (desborde, superioridad, trampa, presión) entran por el filtro
           «Jugadas avanzadas» de las opciones del tema. */
        if (topic === "jugadas") {
          if (kind === "swap") return advisorQuery(topic).type === "advanced";
          if (kind !== "sequence") return false;
          const advanced = ["overlap", "overload", "trap", "press", "press-band"].includes(card.action?.intent);
          return !advanced || advisorQuery(topic).type === "advanced";
        }
        return false;
      }

      function advisorVisibleLimit(topic) {
        return Math.max(advisorDisplayBatchSize(topic), Number(analystVisibleCount[topic]) || 0);
      }

      function advisorMatchingQueue(topic) {
        return (analystPending[topic] || []).filter(card => advisorBasicCard(topic, card) && advisorFilter(topic, card));
      }

      function advisorVisibleCards(topic) {
        const cards = analystSavedView ? analystSaved : advisorMatchingQueue(topic);
        if (analystSavedView) return cards;
        if (topic === "esquemas" && analystPausedTopics.esquemas) return [];
        if (ADVISOR_BASIC_TOPICS.has(topic)) {
          const offset = Math.max(0, Number(analystPageOffset[topic]) || 0);
          return cards.slice(offset, offset + advisorDisplayBatchSize(topic));
        }
        return cards.slice(0, advisorVisibleLimit(topic));
      }

      function pendingAdvisorIds(topic) {
        const contextKey = advisorHash(advisorContextKey());
        analystPending[topic] = (analystPending[topic] || []).filter(item =>
          item.contextKey === contextKey && (item.level || 0) <= analystEffectiveLevel(topic));
        return (analystPending[topic] || []).map(item => item.id);
      }

      function unseenAdvisorCatalog(topic) {
        const pending = new Set(pendingAdvisorIds(topic));
        return buildAdvisorCatalog(topic).filter(item =>
          advisorBasicCard(topic, item) && !pending.has(item.id)
            && !advisorBlockedFromQueue(item) && advisorFilter(topic, item));
      }

      function advisorTopicPoolSize(topic) {
        return buildAdvisorCatalog(topic).filter(item => advisorBasicCard(topic, item) && advisorFilter(topic, item)).length;
      }

      function fillAdvisorQueue(topic, append = false) {
        if (!Array.isArray(analystPending[topic])) analystPending[topic] = [];
        pendingAdvisorIds(topic);
        if (!append && analystPending[topic].length) return;
        const capacity = Math.max(0, 24 - analystPending[topic].length);
        /* T4: la cola entra ordenada por la puntuación explicable —
           selección greedy determinista con diversidad contra lo ya
           mostrado; el desglose queda estampado en cada tarjeta. */
        const next = advisorRankedCandidates(topic, Math.min(capacity, advisorBatchSize(topic)));
        analystPending[topic].push(...next);
        /* Ciclo de vida T3: entrar en cola marca "mostrada" — nunca una
           decisión, pero la firma archivada de la última decisión se
           conserva en la entrada para que el bloqueo siga reconociendo
           la situación en que se descartó. Una decidida cuya firma ya no
           coincide regresa marcada con la causa prefijada del cambio
           (spec §09 sesión 7): el asesor explica qué cambió, no la
           presenta como nueva. */
        next.forEach(item => {
          const entry = analystCardState[item.id];
          const keepSig = entry && entry.sig != null ? entry.sig : null;
          if (entry && (entry.state === "aplicada" || entry.state === "descartada") && keepSig) {
            item.returning = true;
            item.returnFrom = entry.state;
            item.returnCause = advisorReturnCause(entry.sig, advisorCardSignature(item));
          }
          advisorSetState(item.id, "mostrada", keepSig ? { sig: keepSig } : {});
        });
      }

      function ensureAdvisorQueue(topic, count) {
        if (!Array.isArray(analystPending[topic])) analystPending[topic] = [];
        pendingAdvisorIds(topic);
        let matching = advisorMatchingQueue(topic).length;
        while (matching < count && analystPending[topic].length < 24) {
          const before = analystPending[topic].length;
          fillAdvisorQueue(topic, true);
          if (analystPending[topic].length === before) break;
          matching = advisorMatchingQueue(topic).length;
        }
      }

      function refreshAdvisorQueue(topic) {
        if (!Array.isArray(analystPending[topic])) analystPending[topic] = [];
        pendingAdvisorIds(topic);
        if (topic === "esquemas" && analystPausedTopics.esquemas) {
          analystPageOffset.esquemas = 0;
          return;
        }
        analystPending[topic] = advisorMatchingQueue(topic);
        if (ADVISOR_BASIC_TOPICS.has(topic)) {
          analystPageOffset[topic] = 0;
          ensureAdvisorQueue(topic, advisorDisplayBatchSize(topic));
        } else {
          analystVisibleCount[topic] = advisorDisplayBatchSize(topic);
          ensureAdvisorQueue(topic, analystVisibleCount[topic]);
        }
      }

      function advisorHasMore(topic) {
        if (analystSavedView) return false;
        if (topic === "esquemas" && analystPausedTopics.esquemas) {
          return advisorMatchingQueue(topic).length > 0
            || ((analystPending[topic] || []).length < 24 && unseenAdvisorCatalog(topic).length > 0);
        }
        if (ADVISOR_BASIC_TOPICS.has(topic)) {
          const offset = Math.max(0, Number(analystPageOffset[topic]) || 0);
          return offset + advisorDisplayBatchSize(topic) < advisorMatchingQueue(topic).length
            || ((analystPending[topic] || []).length < 24 && unseenAdvisorCatalog(topic).length > 0);
        }
        return advisorMatchingQueue(topic).length > advisorVisibleCards(topic).length
          || ((analystPending[topic] || []).length < 24 && unseenAdvisorCatalog(topic).length > 0);
      }

      function renderAnalystTopics() {
        doc.querySelectorAll("[data-advisor-topic]").forEach(button => {
          const topic = button.dataset.advisorTopic;
          const selected = topic === analystTopic;
          button.hidden = !ADVISOR_BASIC_TOPICS.has(topic);
          button.id = `advisor-tab-${topic}`;
          button.setAttribute("aria-controls", "analyst-advice-list");
          button.setAttribute("aria-selected", String(selected));
          button.tabIndex = selected ? 0 : -1;
          pendingAdvisorIds(topic);
          const paused = topic === "esquemas" && analystPausedTopics.esquemas;
          const remaining = paused ? 0 : advisorMatchingQueue(topic).length + unseenAdvisorCatalog(topic).length;
          const batch = Math.min(advisorDisplayBatchSize(topic), remaining);
          button.replaceChildren(document.createTextNode(ADVISOR_TOPICS.find(item => item.id === topic)?.label || topic));
          const badge = document.createElement("small");
          badge.textContent = `${batch}${remaining > batch ? "+" : ""}`;
          badge.title = remaining > batch ? `Tanda de ${batch}; hay más propuestas si pides otra.` : `${batch} propuestas disponibles.`;
          button.appendChild(badge);
        });
        const panel = doc.getElementById("analyst-advice-list");
        if (panel) panel.setAttribute("aria-labelledby", `advisor-tab-${analystTopic}`);
      }

      function renderAnalystQuestion() {
        const host = doc.getElementById("analyst-question");
        if (!host) return;
        const context = analystContextData();
        const question = advisorOptions(analystTopic)[0]?.label || "";
        host.textContent = analystTopic === "diagnostico"
          ? question
          : analystTopic === "rival" && !context.rival
            ? "Aún no hay rival con datos; puedo preparar un plan general."
            : analystTopic === "rival"
              ? `Contra ${context.rival}: ${question}`
              : analystTopic === "esquemas"
                ? "¿Qué estilo encaja mejor con la plantilla?"
              : analystTopic === "planes"
                ? "A, B y C guardan tácticas distintas. No tienen una función fija: el plan resaltado es el que se usa al jugar."
              : question;
      }

      function renderAnalystOptions() {
        const host = doc.getElementById("analyst-options");
        if (!host) return;
        host.replaceChildren();
        const groups = advisorOptions(analystTopic);
        if (analystSavedView) {
          const back = document.createElement("button");
          back.type = "button";
          back.className = "btn-top";
          back.textContent = "← Volver a las propuestas";
          back.addEventListener("click", () => {
            analystSavedView = false;
            renderAnalystOptions();
            renderAnalystAdvice();
          });
          host.appendChild(back);
          return;
        }
        if (!groups.length) return;
        const q = advisorQuery(analystTopic);
        groups.forEach(group => {
          const wrap = document.createElement("div");
          wrap.className = "analyst-option-group";
          const chips = document.createElement("div");
          chips.className = "analyst-option-chips";
          group.options.forEach(option => {
            const chip = document.createElement("button");
            chip.type = "button";
            chip.className = "analyst-option-chip";
            const active = (q[group.group] || group.options[0].v) === option.v;
            chip.classList.toggle("active", active);
            chip.setAttribute("aria-pressed", String(active));
            chip.textContent = option.t;
            chip.addEventListener("click", () => {
              if (option.v === (q[group.group] || group.options[0].v)) return;
              q[group.group] = option.v;
              if (analystTopic === "esquemas" && analystPausedTopics.esquemas) {
                analystPausedTopics.esquemas = false;
                analystPageOffset.esquemas = 0;
              }
              advisorApplyOptionSideEffect(analystTopic, group.group, option.v);
              analystSelected = null;
              refreshAdvisorQueue(analystTopic);
              addAnalystMessage("user", `${group.label}: ${option.t}`, analystTopic);
              renderAnalystOptions();
              renderAnalystAdvice();
              renderAnalystDetail();
              addAnalystMessage("assistant", analystOptionReply(analystTopic, group.label, option.t), analystTopic);
              persistAnalystChat();
            });
            chips.appendChild(chip);
          });
          wrap.appendChild(chips);
          host.appendChild(wrap);
        });
      }

      /* ==== Pantalla dedicada de desarrollo posicional ====
         Vista propia (modal-training): plantilla con el estado de cada
         trabajo a la izquierda y, a la derecha, ficha del jugador, campo
         clicable con las demarcaciones del motor y la lectura honesta del
         trabajo (merma hoy, media plena al completar y jornadas con el
         preparador actual). */
      function trainingSquad() {
        const roster = window.PCFPRO?.state?.positionPlayers;
        return (Array.isArray(roster) && roster.length ? roster : squad)
          .filter(player => player.dem !== "POR" && player.posGroup !== "GK");
      }
      function trainingStatusOf(player) {
        return typeof window.PCFPRO?.positionTrainingOf === "function"
          ? window.PCFPRO.positionTrainingOf(player.id)
          : player.positionTraining || null;
      }
      function openTrainingModal(playerId = null) {
        if (playerId != null) trainingPlayerId = Number(playerId);
        trainingReturnFocus = doc.getElementById("btn-position-training");
        renderTrainingScreen();
        openModal("modal-training");
        const dialog = doc.getElementById("training-dialog");
        if (dialog && !dialog.contains(doc.activeElement)) dialog.focus();
      }
      function renderTrainingScreen(feedbackMsg = "", feedbackError = false) {
        const rosterHost = doc.getElementById("training-roster");
        const mainHost = doc.getElementById("training-main");
        if (!rosterHost || !mainHost) return;
        rosterHost.replaceChildren();
        mainHost.replaceChildren();
        const players = trainingSquad();
        if (!players.length) {
          const empty = document.createElement("p");
          empty.className = "training-empty";
          empty.textContent = "No hay jugadores de campo disponibles para asignar este trabajo.";
          mainHost.appendChild(empty);
          return;
        }
        if (!players.some(player => Number(player.id) === Number(trainingPlayerId))) {
          trainingPlayerId = players[0].id;
        }
        const player = players.find(item => Number(item.id) === Number(trainingPlayerId)) || players[0];
        const status = trainingStatusOf(player);
        const evidenceOf = (target, who = player) => typeof window.PCFPRO?.positionEvidenceOf === "function"
          ? window.PCFPRO.positionEvidenceOf(who.id, target)?.kind || "unsupported"
          : "unsupported";
        const evidenceLabel = kind => kind === "primary" ? "natural registrada"
          : kind === "secondary" ? "secundaria real" : "sin evidencia";
        const evidenceBadge = kind => kind === "primary" ? "Posición natural registrada"
          : kind === "secondary" ? "Secundaria real del jugador" : "Sin evidencia: aprende más despacio";
        /* Retrato compartido: foto real si el pack la trae, iniciales si no. */
        const makeFace = (who, cls) => {
          const face = document.createElement("span");
          face.className = cls;
          const fallback = document.createElement("span");
          fallback.className = "training-face-fallback";
          fallback.textContent = String(who.name || "?").split(/\s+/).map(word => word[0]).slice(0, 2).join("").toUpperCase();
          face.appendChild(fallback);
          const photo = makeAvatar(who);
          if (photo) {
            const img = document.createElement("img");
            img.alt = "";
            img.loading = "lazy";
            img.onload = () => { fallback.hidden = true; };
            img.onerror = () => { img.removeAttribute("src"); };
            img.src = photo;
            face.appendChild(img);
          }
          return face;
        };
        const currentFine = status?.primaryFine || player.primaryFine || null;
        const positions = POSITION_TRAINING_OPTIONS
          .filter(([value]) => value !== currentFine)
          .map(([value, label, group]) => ({ value, label, group, evidence: evidenceOf(value) }));
        /* El destino elegido por el míster manda: solo se auto-elige si la
           selección actual no es válida (al cambiar de jugador). Con trabajo
           activo se preselecciona su destino, pero el míster puede mirar
           otro — empezarlo abandona el actual (se avisa abajo). */
        if (!positions.some(position => position.value === trainingTarget)) {
          const next = status && !status.completed
            && positions.find(position => position.value === status.target)
            || positions.find(position => position.evidence === "secondary")
            || positions.find(position => position.evidence !== "unsupported")
            || positions[0];
          trainingTarget = next?.value || "";
        }

        /* Columna de plantilla: cada fila resume el estado del trabajo del
           jugador (ruta principal → destino y porcentaje) y selecciona. */
        const head = document.createElement("div");
        head.className = "training-roster-head";
        const headTitle = document.createElement("b");
        headTitle.textContent = "Plantilla";
        const activeJobs = players.filter(item => {
          const st = trainingStatusOf(item);
          return st && st.target && !st.completed;
        }).length;
        const headCount = document.createElement("span");
        headCount.textContent = activeJobs ? `${activeJobs} trabajo${activeJobs === 1 ? "" : "s"} activo${activeJobs === 1 ? "" : "s"}` : "sin trabajos activos";
        head.append(headTitle, headCount);
        rosterHost.appendChild(head);
        players.forEach(item => {
          const st = trainingStatusOf(item);
          const row = document.createElement("button");
          row.type = "button";
          row.className = "training-row" + (Number(item.id) === Number(trainingPlayerId) ? " is-selected" : "");
          row.dataset.player = String(item.id);
          const num = shirtNum(item.num || item.id);
          const name = document.createElement("span");
          name.className = "training-row-name";
          name.textContent = item.name;
          const med = document.createElement("span");
          med.className = "training-row-med";
          med.textContent = String(item.baseOvr ?? item.me ?? "—");
          row.append(num, makeFace(item, "training-row-face"), name, med);
          const sub = document.createElement("span");
          sub.className = "training-row-sub";
          if (st && st.target) {
            const route = document.createElement("span");
            route.className = "training-job-route";
            route.textContent = `${st.primaryFine || st.primary || item.dem} → ${st.target}`;
            const bar = document.createElement("span");
            bar.className = "analyst-position-training-progress";
            const fill = document.createElement("i");
            fill.style.width = `${Math.max(0, Math.min(100, Number(st.progress) || 0))}%`;
            bar.appendChild(fill);
            const state = document.createElement("span");
            state.className = "training-job-state"
              + (st.completed ? " is-done" : item.injured || st.paused ? " is-paused" : "");
            state.textContent = st.completed ? "Principal"
              : item.injured ? `${Math.round(st.progress || 0)}% · lesionado`
              : st.paused ? `${Math.round(st.progress || 0)}% · pausado`
              : `${Math.round(st.progress || 0)}%`;
            sub.append(route, bar, state);
            row.title = `Trabajo: ${POSITION_TRAINING_LABEL[st.target] || st.target} · ${Math.round(st.progress || 0)}%`;
          } else {
            const pos = document.createElement("span");
            pos.className = "training-job-route";
            const fine = item.primaryFine || item.dem;
            const extraRoles = (item.secondaryFine || []).filter(code => code && code !== fine).length;
            pos.textContent = `${POSITION_TRAINING_LABEL[fine] || fine}${extraRoles ? ` · +${extraRoles}` : ""}${item.injured ? " · lesionado" : ""}`;
            sub.appendChild(pos);
          }
          row.appendChild(sub);
          row.addEventListener("click", () => {
            trainingPlayerId = Number(item.id);
            trainingTarget = "";
            renderTrainingScreen();
          });
          rosterHost.appendChild(row);
        });

        /* Ficha del jugador: foto, media destacada y principal actual. */
        const hero = document.createElement("div");
        hero.className = "training-hero";
        const face = makeFace(player, "training-face");
        const heroName = document.createElement("div");
        heroName.className = "training-hero-name";
        const flagHost = document.createElement("span");
        flagHost.className = "training-hero-flag";
        if (player.flag && window.PCFFlagIcons) {
          const tpl = document.createElement("template");
          tpl.innerHTML = window.PCFFlagIcons.html(player.flag);
          const flag = tpl.content.firstElementChild;
          if (flag) {
            flag.setAttribute("role", "img");
            flagHost.appendChild(flag);
          }
        }
        const heroNameText = document.createElement("span");
        heroNameText.textContent = player.name;
        heroName.append(flagHost, heroNameText);
        const currentName = currentFine
          ? `${POSITION_TRAINING_LABEL[currentFine] || currentFine} (${currentFine})`
          : player.dem;
        const heroSub = document.createElement("div");
        heroSub.className = "training-hero-sub";
        const roleName = (PRO_ROLES[player.role] && PRO_ROLES[player.role].name) || player.roleName || player.role || "";
        heroSub.textContent = `${player.dem}${roleName ? ` · ${roleName}` : ""} · Principal actual: ${currentName}`;
        const heroInfo = document.createElement("div");
        heroInfo.append(heroName, heroSub);
        /* Sus roles: histórico (la demarcación de origen, siempre
           visible aunque ya no sea la principal), principal actual en
           naranja y secundarias en azul — incluidas las que quedaron
           como secundarias al completar un trabajo. */
        const rolesRow = document.createElement("div");
        rolesRow.className = "training-roles";
        const roleChip = (code, cls, kind) => {
          const chip = document.createElement("span");
          chip.className = `training-role-chip${cls ? ` ${cls}` : ""}`;
          const label = POSITION_TRAINING_LABEL[code] || code;
          chip.textContent = `${label} (${code})`;
          chip.title = `${kind}: ${label} (${code})`;
          return chip;
        };
        const historical = player.historicalFine || null;
        if (currentFine) {
          const principalLabel = historical && historical !== currentFine ? "Principal actual" : "Principal e histórico";
          const chip = roleChip(currentFine, "is-primary", principalLabel);
          chip.textContent += historical && historical !== currentFine ? " · principal" : " · principal e histórico";
          rolesRow.appendChild(chip);
        }
        if (historical && historical !== currentFine) {
          const chip = roleChip(historical, "is-hist", "Rol histórico: su demarcación de origen");
          chip.textContent += " · histórico";
          rolesRow.appendChild(chip);
        }
        (player.secondaryFine || []).forEach(code => {
          if (!code || code === currentFine || code === historical) return;
          rolesRow.appendChild(roleChip(code, "", "Secundaria"));
        });
        if (rolesRow.childNodes.length) heroInfo.appendChild(rolesRow);
        const medBox = document.createElement("div");
        medBox.className = "training-hero-med";
        const medValue = document.createElement("b");
        medValue.textContent = String(player.baseOvr ?? player.me ?? "—");
        const medLabel = document.createElement("span");
        medLabel.textContent = "MED";
        medBox.append(medValue, medLabel);
        const heroShirt = shirtNum(player.num || player.id);
        heroShirt.setAttribute("aria-label", `Dorsal ${player.num || player.id}`);
        hero.append(face, heroShirt, heroInfo, medBox);
        if (player.injured) {
          const injured = document.createElement("span");
          injured.className = "training-injured";
          injured.textContent = "Lesionado";
          hero.appendChild(injured);
        }
        mainHost.appendChild(hero);

        /* Escenario: campo clicable + panel de detalle del destino. */
        const stage = document.createElement("div");
        stage.className = "training-stage";
        const mapWrap = document.createElement("div");
        mapWrap.className = "training-map-wrap";
        mapWrap.id = "training-map";
        const currentSpot = currentFine && POSITION_FINE_SPOTS[currentFine]
          ? { x: POSITION_FINE_SPOTS[currentFine][0], y: POSITION_FINE_SPOTS[currentFine][1] } : null;
        const unsupported = new Set(positions.filter(p => p.evidence === "unsupported").map(p => p.value));
        const evidenced = new Set(positions.filter(p => p.evidence !== "unsupported").map(p => p.value));
        mapWrap.appendChild(positionMapSvg(trainingTarget, {
          current: currentSpot,
          dimmed: unsupported,
          evidence: evidenced,
          onPick: code => {
            if (code === currentFine) {
              renderTrainingScreen(`${player.name} ya tiene ${POSITION_TRAINING_LABEL[code] || code} (${code}) como posición principal.`, true);
              return;
            }
            trainingTarget = code;
            renderTrainingScreen();
          }
        }));
        const legend = document.createElement("div");
        legend.className = "training-legend";
        legend.innerHTML = `<span class="lg-current"><i></i>Principal actual</span>
          <span class="lg-target"><i></i>Destino elegido</span>
          <span class="lg-evidence"><i></i>Con evidencia</span>
          <span class="lg-none"><i></i>Sin evidencia</span>`;
        const mapHint = document.createElement("p");
        mapHint.className = "analyst-position-training-note";
        mapHint.textContent = "Toca una demarcación en el campo para elegir el destino del trabajo.";
        mapWrap.append(legend, mapHint);
        stage.appendChild(mapWrap);

        const detail = document.createElement("div");
        detail.className = "training-detail";
        const targetLabel = POSITION_TRAINING_LABEL[trainingTarget] || trainingTarget;
        const detailHead = document.createElement("div");
        detailHead.className = "training-detail-head";
        const detailKicker = document.createElement("b");
        detailKicker.textContent = "Destino elegido";
        const detailTitle = document.createElement("h3");
        detailTitle.textContent = trainingTarget ? `${targetLabel} (${trainingTarget})` : "Elige una demarcación";
        detailHead.append(detailKicker, detailTitle);
        detail.appendChild(detailHead);

        /* Selector explícito de demarcación, sincronizado con el campo
           clicable: mismo destino por ambas vías. */
        const pickLabel = document.createElement("label");
        pickLabel.className = "training-target-label";
        pickLabel.textContent = "Demarcación a entrenar";
        const pickSelect = document.createElement("select");
        pickSelect.id = "training-target-select";
        pickSelect.className = "training-select";
        const appendGroup = (label, list) => {
          if (!list.length) return;
          const group = document.createElement("optgroup");
          group.label = label;
          list.forEach(position => {
            const option = document.createElement("option");
            option.value = position.value;
            option.textContent = `${position.label} (${position.value}) · ${evidenceLabel(position.evidence)}`;
            group.appendChild(option);
          });
          pickSelect.appendChild(group);
        };
        appendGroup("Con evidencia del jugador", positions.filter(p => p.evidence !== "unsupported"));
        appendGroup("Sin evidencia", positions.filter(p => p.evidence === "unsupported"));
        pickSelect.value = trainingTarget;
        pickSelect.addEventListener("change", () => {
          trainingTarget = pickSelect.value;
          renderTrainingScreen();
        });
        pickLabel.appendChild(pickSelect);
        detail.appendChild(pickLabel);

        if (trainingTarget) {
          const evidence = evidenceOf(trainingTarget);
          const badge = document.createElement("span");
          badge.className = "training-evidence";
          badge.dataset.kind = evidence;
          badge.textContent = evidenceBadge(evidence);
          detail.appendChild(badge);
        }

        /* Lectura honesta del destino: media con merma si lo pones hoy,
           media plena al completar (el techo no depende del preparador)
           y los factores que aceleran o frenan el trabajo. */
        const sameJob = !!(status && !status.completed && status.target === trainingTarget);
        const finishedJob = !!(status && status.completed && status.target === trainingTarget);
        const switchJob = !!(status && !status.completed && status.target && status.target !== trainingTarget);
        const estimate = trainingTarget && typeof window.PCFPRO?.positionTrainingEstimate === "function"
          ? window.PCFPRO.positionTrainingEstimate(player.id, trainingTarget) : null;
        if (estimate) {
          const stats = document.createElement("div");
          stats.className = "training-stats";
          const mkStat = (label, value) => {
            const cell = document.createElement("div");
            cell.className = "training-stat";
            const b = document.createElement("b");
            b.innerHTML = value;
            const span = document.createElement("span");
            span.textContent = label;
            cell.append(b, span);
            return cell;
          };
          stats.append(
            mkStat("Media hoy", `${estimate.effectiveMed}${estimate.penalty > 0 ? ` <small>−${estimate.penalty}</small>` : ""}`),
            mkStat("Media al completar", estimate.med),
            mkStat("Jornadas estimadas", estimate.weeks != null ? `~${estimate.weeks}` : "—")
          );
          detail.appendChild(stats);
          const factors = document.createElement("p");
          factors.className = "training-factors";
          const evText = estimate.evidence === "primary" ? "es su posición natural: aprende un 25% más rápido"
            : estimate.evidence === "secondary" ? "es secundaria real: ritmo normal de aprendizaje"
            : "sin evidencia: aprende un 25% más lento";
          const distText = estimate.penalty > 0
            ? `la demarcación queda lejos de su zona natural (merma −${estimate.penalty} mientras aprende)`
            : "la demarcación cae dentro de su zona (sin merma)";
          const age = player.age != null ? Number(player.age) : null;
          const ageText = age != null && age <= 21 ? "su juventud acelera el aprendizaje"
            : age != null && age >= 28 ? "su edad frena el aprendizaje" : null;
          factors.innerHTML = `<b>Cómo influye:</b> ${[evText, distText, ageText].filter(Boolean).join(" · ")}.
            ${estimate.prepName || "El preparador"} (nivel ${String(estimate.prepLevel).replace(".", ",")}) marca el ritmo (~${estimate.weekly} puntos por jornada) — mejorarlo acorta el proceso, la media al completar siempre es la plena.`;
          detail.appendChild(factors);
          if (estimate.injured || (sameJob && status.paused)) {
            const warn = document.createElement("p");
            warn.className = "analyst-position-training-note is-estimate";
            warn.textContent = estimate.injured
              ? "Está lesionado: el trabajo queda pausado hasta que se recupere."
              : "El trabajo está pausado por tu decisión; retómalo para seguir progresando.";
            detail.appendChild(warn);
          }
        }

        const note = document.createElement("p");
        note.className = "analyst-position-training-note";
        if (status && status.target) {
          const stName = `${POSITION_TRAINING_LABEL[status.target] || status.target} (${status.target})`;
          note.textContent = status.completed
            ? `${player.name} ya tiene ${stName} como posición principal. La posición registrada original se conserva como secundaria.`
            : status.paused
              ? `Trabajo pausado: ${stName} · ${Math.round(status.progress || 0)}% conservado. No avanza hasta que lo retomes — el progreso no se pierde.`
              : `Trabajo activo: ${stName} · ${Math.round(status.progress || 0)}% · ${evidenceLabel(status.evidence || evidenceOf(status.target))}. Ahora su principal es ${currentName}; la afinidad mejora jornada a jornada.`;
          const progress = document.createElement("div");
          progress.className = "analyst-position-training-progress";
          const fill = document.createElement("i");
          fill.style.width = `${Math.max(0, Math.min(100, Number(status.progress) || 0))}%`;
          progress.appendChild(fill);
          detail.append(note, progress);
          if (switchJob) {
            /* El míster está mirando otro destino: empezar ese trabajo
               abandona el actual y su progreso se pierde. */
            const pct = Math.round(status.progress || 0);
            const warn = document.createElement("p");
            warn.className = "analyst-position-training-note is-warn";
            warn.textContent = pct > 0
              ? `Aviso: empezar este trabajo abandona el de ${stName} — se perderá el ${pct}% acumulado.`
              : `Aviso: empezar este trabajo abandona el de ${stName} (todavía estaba al 0%).`;
            detail.appendChild(warn);
          }
        } else if (trainingTarget) {
          const evidence = evidenceOf(trainingTarget);
          note.textContent = evidence === "secondary"
            ? "Es una posición secundaria real del jugador; al completar pasará a ser la principal."
            : evidence === "primary"
              ? "Es su posición natural registrada; el entrenamiento permite recuperarla como principal."
              : "No hay evidencia específica; se permite aprenderla, pero progresa más despacio.";
          detail.appendChild(note);
        }

        const assign = document.createElement("button");
        assign.type = "button";
        assign.id = "training-assign";
        if (finishedJob) {
          assign.className = "btn-top training-assign";
          assign.textContent = "Ya es su posición principal";
          assign.disabled = true;
        } else if (sameJob && status.paused) {
          assign.className = "btn-top training-assign gold";
          assign.textContent = "Continuar entrenamiento";
        } else if (sameJob) {
          assign.className = "btn-top training-assign";
          assign.textContent = "Pausar entrenamiento";
        } else {
          assign.className = "btn-top training-assign gold";
          assign.textContent = "Empezar entrenamiento";
        }
        assign.addEventListener("click", () => {
          const target = trainingTarget;
          if (!target || finishedJob) return;
          /* Pausar/retomar el trabajo activo: conserva el % acumulado. */
          if (sameJob) {
            const pauser = window.PCFPRO?.setPositionTrainingPaused;
            if (typeof pauser !== "function") {
              renderTrainingScreen("No puedo pausarlo porque no hay una carrera cargada en el motor.", true);
              return;
            }
            const next = !status.paused;
            if (pauser(player.id, next) !== true) {
              renderTrainingScreen("No se pudo cambiar el estado del trabajo.", true);
              return;
            }
            player.positionTraining = typeof window.PCFPRO.positionTrainingOf === "function"
              ? window.PCFPRO.positionTrainingOf(player.id) : player.positionTraining;
            renderTrainingScreen(next
              ? `Trabajo pausado: ${player.name} conserva el ${Math.round(status.progress || 0)}% en ${targetLabel} (${target}).`
              : `Trabajo retomado: ${player.name} sigue entrenando ${targetLabel} (${target}).`);
            return;
          }
          const setter = window.PCFPRO && window.PCFPRO.startPositionTraining;
          if (typeof setter !== "function") {
            renderTrainingScreen("No puedo asignarlo porque no hay una carrera cargada en el motor.", true);
            return;
          }
          const result = setter(player.id, target);
          if (result !== true) {
            const reasons = {
              "ya-es-su-posicion": `${player.name} ya tiene esa demarcación como principal.`,
              portero: "El portero no puede reconvertirse a una posición de campo.",
              demarcacion: "Esa demarcación no está disponible para entrenamiento."
            };
            renderTrainingScreen(reasons[result] || "No se pudo asignar el entrenamiento.", true);
            return;
          }
          player.positionTraining = typeof window.PCFPRO.positionTrainingOf === "function"
            ? window.PCFPRO.positionTrainingOf(player.id)
            : { target, progress: 0, completed: false };
          renderTrainingScreen(switchJob
            ? `Nuevo trabajo empezado: ${player.name} ahora entrena ${POSITION_TRAINING_LABEL[target] || target} (${target}). Se perdió el ${Math.round(status.progress || 0)}% que llevaba en ${POSITION_TRAINING_LABEL[status.target] || status.target} (${status.target}). Su puesto no cambia de golpe: al llegar al 100% pasará a ser su posición principal.`
            : `Trabajo empezado: ${player.name} ahora entrena ${POSITION_TRAINING_LABEL[target] || target} (${target}). Su puesto no cambia de golpe: al llegar al 100% pasará a ser su posición principal.`);
        });
        /* Cancelar el trabajo del todo: borra el registro y su progreso.
           Doble clic: el primero arma la confirmación con lo que se pierde,
           el segundo ejecuta — misma cautela que el aviso de cambio. */
        const actions = document.createElement("div");
        actions.className = "training-actions";
        actions.appendChild(assign);
        if (sameJob) {
          const cancel = document.createElement("button");
          cancel.type = "button";
          cancel.className = "training-cancel";
          cancel.textContent = "Cancelar trabajo";
          const jobName = `${POSITION_TRAINING_LABEL[status.target] || status.target} (${status.target})`;
          cancel.addEventListener("click", () => {
            if (!cancel.classList.contains("is-armed")) {
              cancel.classList.add("is-armed");
              cancel.textContent = `¿Seguro? Se perderá el ${Math.round(status.progress || 0)}% — pulsa otra vez`;
              return;
            }
            const stopper = window.PCFPRO && window.PCFPRO.stopPositionTraining;
            if (typeof stopper !== "function") {
              renderTrainingScreen("No puedo cancelarlo porque no hay una carrera cargada en el motor.", true);
              return;
            }
            if (stopper(player.id) !== true) {
              renderTrainingScreen("No se pudo cancelar el trabajo.", true);
              return;
            }
            player.positionTraining = null;
            renderTrainingScreen(`Trabajo cancelado: ${player.name} deja de entrenar ${jobName}; se perdió el ${Math.round(status.progress || 0)}% acumulado.`);
          });
          actions.appendChild(cancel);
        }
        const feedback = document.createElement("p");
        feedback.className = "training-feedback" + (feedbackError ? " is-error" : "");
        feedback.id = "training-feedback";
        feedback.textContent = feedbackMsg;
        detail.append(actions, feedback);
        stage.appendChild(detail);
        mainHost.appendChild(stage);
      }

      /* Respuesta del entrenador a cada opción elegida: reconoce la
         elección, dice cuántas propuestas quedan en la mesa y nombra la
         primera — la conversación siempre avanza con el filtro. */
      function analystOptionReply(topic, groupLabel, optionText) {
        const cards = advisorVisibleCards(topic);
        const first = cards[0];
        const key = `reply:${topic}:${groupLabel}:${optionText}:${cards.length}`;
        const leads = advisorPick([
          "De acuerdo.", "Anotado.", "Vamos a ello.", "Bien, así lo veo yo.", "Me cuadra."
        ], key);
        if (!cards.length) {
          if (ADVISOR_BASIC_TOPICS.has(topic)) return `${leads} No veo otro cambio sencillo con esa opción.`;
          const empty = advisorPick([
            `con «${optionText}» no me queda ninguna propuesta útil ahora mismo; cambia otra variable o pide más opciones.`,
            `ese filtro agota lo que tengo preparado en esta situación; mueve otra pieza y miro de nuevo.`
          ], `${key}:empty`);
          return `${leads} ${empty}`;
        }
        const countText = cards.length === 1 ? "una propuesta" : `${cards.length} propuestas`;
        const firstTitle = advisorBasicTitle(first);
        const tail = advisorPick([
          `te dejo ${countText} — empezaría por «${firstTitle}».`,
          `con eso quedan ${countText}; la opción más sencilla es «${firstTitle}».`,
          `me quedan ${countText}; probaría primero «${firstTitle}».`
        ], `${key}:tail`);
        return `${leads} ${tail}`;
      }

      const ADVISOR_INTENT_LABEL = {
        exit: "Salida desde atrás", band: "Progresión por banda", control: "Combinación interior",
        counter: "Ruptura al espacio", finish: "Centro y remate", link: "Enlace creador–finalizador",
        overlap: "Desborde del carrilero", overload: "Superioridad en banda", trap: "Trampa de presión",
        press: "Presión coordinada", "press-band": "Presión a la banda"
      };
      function advisorSequenceTitle(action) {
        const label = ADVISOR_INTENT_LABEL[action.intent] || "Jugada ensayada";
        const laneName = { 0: "izquierda", 2: "derecha" }[action.lane] || "";
        const runner = squad.find(item => item.id === (action.mentionedIds || [])[1]);
        return `${label}${laneName ? ` ${laneName}` : ""}${runner ? ` · ${runner.name}` : ""}`;
      }

      function advisorBasicTitle(card) {
        if (!ADVISOR_BASIC_TOPICS.has(card.topic)) return card.title;
        const action = card.action || {};
        if (action.kind === "sequence") return advisorSequenceTitle(action);
        if (action.kind === "formation") {
          const preset = tacticsCatalog.find(item => item.id === action.value);
          return preset ? `Probar ${preset.name}` : "Cambiar esquema";
        }
        if (action.kind === "plan") {
          const name = ["A", "B", "C"][action.value] || "A";
          return action.isActive ? `Plan ${name} · activo` : `Usar Plan ${name}`;
        }
        if (action.kind === "pressure") {
          if (Number(action.intensity) < teamPressInt || Number(action.height) < pressHeight) return "Presionar menos";
          if (Number(action.intensity) > teamPressInt || Number(action.height) > pressHeight) return "Presionar más";
          return action.block && action.block !== teamBlock ? `Cambiar bloque a ${action.block}` : "Ajustar defensa";
        }
        if (action.kind === "width") return Number(action.value) > teamWidth ? "Abrir el equipo" : "Juntar el equipo";
        if (action.kind === "transition") return `Cambiar salida a ${action.value}`;
        if (action.kind === "lane") return `Atacar por ${["la izquierda", "el centro", "la derecha"][action.lane] || "esta zona"}`;
        if (action.kind === "position") {
          const player = squad.find(item => item.id === action.playerId);
          return player ? `Acercar a ${player.name} a su zona` : "Acercar al jugador a su zona";
        }
        if (action.kind === "role") {
          const player = squad.find(item => item.id === action.playerId);
          const role = PRO_ROLES[action.role];
          return player && role ? `Probar a ${player.name} como ${role.name}` : "Probar el rol sugerido";
        }
        return card.title;
      }

      function advisorPositionGeometry(player) {
        if (!player || !player.naturalZone) return null;
        const current = getOffPos(player);
        const target = { x: player.naturalZone.x * 100, y: player.naturalZone.y * 100 };
        return {
          current,
          target,
          distance: Math.round(Math.hypot(target.x - current.x, (target.y - current.y) * .72))
        };
      }

      function advisorBasicSummary(card) {
        const action = card.action || {};
        if (action.kind === "sequence") {
          const plan = makeAnalystPlan(action.intent, action.lane, action.mentionedIds || []);
          const names = (action.mentionedIds || [])
            .map(id => squad.find(item => item.id === id)?.name).filter(Boolean);
          const steps = plan ? plan.steps.length : 0;
          return `${names.join(" · ") || "El once"}: ${steps} ${steps === 1 ? "acción ensayada" : "acciones ensayadas"} que se suman a la sección Jugadas.`;
        }
        if (action.kind === "formation") {
          const fit = advisorFormationFit(tacticsCatalog.find(item => item.id === action.value));
          return fit
            ? `Cubre ${fit.filled} de 10 puestos: ${fit.lines.def} defensas, ${fit.lines.mid} medios y ${fit.lines.att} delanteros.`
            : "Cambia el dibujo del equipo.";
        }
        if (action.kind === "plan") {
          const manager = window.PCFPRO && window.PCFPRO.state || {};
          const index = Number(action.value) || 0;
          const board = manager.boardSlots && manager.boardSlots[index] || {};
          const slot = manager.slots && manager.slots[index] || {};
          const preset = tacticsCatalog.find(item => item.id === board.formationPreset)
            || tacticsCatalog.find(item => item.id === slot.formation || item.name === slot.formation);
          return `${preset?.name || slot.formation || "Sin esquema"} · ${board.teamBlock || "Bloque medio"} · ${board.teamTransition || "Salida equilibrada"}.`;
        }
        if (action.kind === "pressure") {
          const level = ["baja", "normal", "alta"][Math.max(1, Math.min(3, Number(action.intensity) || teamPressInt)) - 1];
          return `${action.block || teamBlock}; presión ${level}.`;
        }
        if (action.kind === "width") {
          const width = ["estrecha", "equilibrada", "ancha"][Math.max(1, Math.min(3, Number(action.value) || teamWidth)) - 1];
          return `Anchura ${width}.`;
        }
        if (action.kind === "transition") return `Salida: ${action.value}.`;
        if (action.kind === "lane") return `Prioriza ${["la izquierda", "el centro", "la derecha"][action.lane] || "esta zona"}.`;
        if (action.kind === "position") {
          const player = squad.find(item => item.id === action.playerId);
          const geometry = advisorPositionGeometry(player);
          return player
            ? `${player.name} está a ${geometry ? geometry.distance : "—"} puntos de su zona natural.`
            : "Acerca al jugador a su demarcación habitual.";
        }
        if (action.kind === "role") {
          const player = squad.find(item => item.id === action.playerId);
          const next = PRO_ROLES[action.role];
          const current = player && PRO_ROLES[player.role];
          return player && next
            ? `${player.name} figura como ${current ? current.name : player.role} en ${player.dem}; sus atributos apuntan a ${next.name}.`
            : "Cambia el rol indicado en la ficha del jugador.";
        }
        return `${String(card.body || card.benefit || "").split(/[.!?](?:\s|$)/)[0].trim()}.`;
      }

      function advisorBasicApplyResult(card, fallback) {
        const action = card.action || {};
        if (action.kind === "pressure") {
          const level = ["baja", "normal", "alta"][Math.max(1, Math.min(3, Number(action.intensity) || teamPressInt)) - 1];
          return `He ajustado la defensa: ${action.block || teamBlock}, presión ${level}.`;
        }
        if (action.kind === "width") {
          const width = ["estrecha", "equilibrada", "ancha"][Math.max(1, Math.min(3, Number(action.value) || teamWidth)) - 1];
          return `El equipo jugará con anchura ${width}.`;
        }
        if (action.kind === "transition") return `La salida será ${action.value}.`;
        if (action.kind === "lane") return `La zona preferente será ${["la izquierda", "el centro", "la derecha"][action.lane] || "esta zona"}.`;
        if (action.kind === "position") {
          const player = squad.find(item => item.id === action.playerId);
          return player ? `${player.name} queda más cerca de su zona habitual.` : fallback;
        }
        if (action.kind === "role") {
          const player = squad.find(item => item.id === action.playerId);
          const role = PRO_ROLES[action.role];
          return player && role ? `${player.name} queda como ${role.name}.` : fallback;
        }
        if (action.kind === "formation") {
          const preset = tacticsCatalog.find(item => item.id === action.value);
          return preset ? `He cambiado el esquema a ${preset.name}.` : fallback;
        }
        if (action.kind === "sequence") {
          const plan = makeAnalystPlan(action.intent, action.lane, action.mentionedIds || []);
          const steps = plan ? plan.steps.length : 0;
          return `La jugada queda ensayada en la pizarra: ${steps} ${steps === 1 ? "paso nuevo" : "pasos nuevos"} en la sección Jugadas.`;
        }
        return fallback;
      }

      function advisorCardSummary(card) {
        if (ADVISOR_BASIC_TOPICS.has(card.topic)) return advisorBasicSummary(card);
        const raw = String(card.kind === "finding" ? card.body : card.benefit || card.body || "").trim();
        const end = raw.search(/[.!?](?:\s|$)/);
        const sentence = end >= 0 ? raw.slice(0, end + 1) : raw;
        return sentence.length > 145 ? `${sentence.slice(0, 142).trimEnd()}…` : sentence;
      }

      function renderAnalystAdvice() {
        const host = doc.getElementById("analyst-advice-list");
        if (!host) return;
        doc.querySelector(".analyst-results")?.classList.toggle("has-selection", !!analystSelected);
        if (!analystSavedView && !(analystTopic === "esquemas" && analystPausedTopics.esquemas)) {
          const needed = ADVISOR_BASIC_TOPICS.has(analystTopic)
            ? (Number(analystPageOffset[analystTopic]) || 0) + advisorDisplayBatchSize(analystTopic)
            : advisorDisplayBatchSize(analystTopic);
          ensureAdvisorQueue(analystTopic, needed);
        }
        host.replaceChildren();
        const cards = advisorVisibleCards(analystTopic);
        host.classList.toggle("has-single-proposal", !analystSavedView && cards.length === 1);
        if (!cards.length) {
          if (!analystSavedView && analystTopic === "esquemas" && analystPausedTopics.esquemas) {
            const status = document.createElement("section");
            status.className = "analyst-scheme-applied";
            const label = document.createElement("span");
            label.textContent = "ESQUEMA APLICADO";
            const name = document.createElement("strong");
            name.textContent = analystContextData().formation;
            const note = document.createElement("p");
            note.textContent = `Está activo en el Plan ${analystContextData().plan}. No te mostraré otros sistemas hasta que los pidas.`;
            status.append(label, name, note);
            host.appendChild(status);
          } else {
            const empty = document.createElement("div");
            empty.className = "analyst-empty";
            empty.textContent = analystSavedView
              ? "No hay propuestas guardadas. Usa «Guardar» en una tarjeta para recuperarla después."
              : analystTopic === "jugadas" && playSteps.length
                ? `La pizarra tiene una jugada activa de ${playSteps.length} ${playSteps.length === 1 ? "paso" : "pasos"}. Las jugadas ensayadas se excluyen entre sí: vacía los pasos desde la pestaña Jugadas para proponer o simular otra.`
                : "Ya revisamos las combinaciones de este contexto. Cambia un ajuste, plan o jugador para abrir nuevas lecturas.";
            host.appendChild(empty);
          }
        } else {
          cards.forEach(card => {
            /* T3: en la vista Guardadas la tarjeta incompatible se muestra
               como tal — atenuada y etiquetada, nunca desaparece en
               silencio; en la cola, un regreso contextual va etiquetado
               para no presentarse como novedad. */
            const invalid = analystSavedView ? advisorCardInvalidReason(card) : null;
            const article = document.createElement("article");
            article.className = "analyst-advice-card" + (analystSelected === card.id ? " is-selected" : "")
              + (invalid ? " is-incompatible" : "");
            article.dataset.severity = card.severity || "normal";
            article.tabIndex = 0;
            article.setAttribute("role", "button");
            article.setAttribute("aria-label", `Ver detalle: ${card.title}`);
            const header = document.createElement("header");
            const tag = document.createElement("span");
            tag.textContent = card.kind === "finding" ? "AVISO" : "RECOMENDACIÓN";
            const rank = document.createElement("span");
            rank.textContent = invalid ? (ADVISOR_BASIC_TOPICS.has(card.topic) ? "NO DISPONIBLE" : "INAPLICABLE")
              : card.returning ? "VUELVE · CONTEXTO NUEVO"
                : card.severity === "critical" ? "IMPORTANTE" : card.severity === "warning" ? "REVISAR" : "IDEA";
            header.append(tag, rank);
            const title = document.createElement("h3");
            title.textContent = advisorBasicTitle(card);
            const body = document.createElement("p");
            body.textContent = advisorCardSummary(card);
            const footer = document.createElement("footer");
            const hint = document.createElement("span");
            const actionKind = card.action ? card.action.kind : "none";
            hint.textContent = actionKind === "sequence" ? "Jugada"
              : actionKind === "role" ? "Rol"
              : actionKind === "retrain" ? "Entrenar posición"
                  : actionKind === "formation" ? "Cambiar esquema"
                  : actionKind === "plan" ? (card.action.isActive ? "Plan seleccionado" : "Cambiar de plan")
                  : actionKind === "review" ? "Ver avisos"
                : actionKind === "none" ? "Solo lectura"
                  : "Cambio táctico";
            const open = document.createElement("button");
            open.type = "button";
            open.className = "btn-top";
            open.dataset.advisorOpen = card.id;
            open.textContent = analystSelected === card.id ? "Seleccionada" : "Ver detalle";
            open.addEventListener("click", event => {
              event.stopPropagation();
              selectAdvisorCard(card.id);
            });
            footer.append(hint, open);
            article.append(header, title, body, footer);
            if (!analystSavedView && cards.length === 1) {
              article.classList.add("analyst-advice-card--solo");
              const preview = document.createElement("div");
              preview.className = "analyst-advice-preview";
              const detailFields = advisorDetailFields(card);
              (ADVISOR_BASIC_TOPICS.has(card.topic) ? detailFields.slice(0, 2)
                : (card.kind === "finding" ? [1, 5] : [5]).map(index => detailFields[index]).filter(Boolean))
                .forEach(([label, value]) => {
                  const row = document.createElement("div");
                  row.className = "analyst-advice-preview-row";
                  const key = document.createElement("b");
                  key.textContent = label;
                  const text = document.createElement("span");
                  text.textContent = value;
                  row.append(key, text);
                  preview.appendChild(row);
                });
              article.appendChild(preview);
            }
            article.addEventListener("click", event => {
              if (event.target.closest("[data-advisor-open]")) return;
              selectAdvisorCard(card.id);
            });
            article.addEventListener("keydown", event => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                selectAdvisorCard(card.id);
              }
            });
            host.appendChild(article);
          });
        }
        const more = doc.getElementById("analyst-more");
        if (more) {
          more.textContent = analystTopic === "esquemas"
            ? analystPausedTopics.esquemas ? "Ver otros sistemas" : "Más sistemas"
            : "Más ideas";
          more.hidden = analystTopic === "planes";
          more.disabled = !advisorHasMore(analystTopic);
        }
        const saved = doc.getElementById("analyst-saved");
        if (saved) saved.hidden = ADVISOR_BASIC_TOPICS.has(analystTopic);
        const simulate = doc.getElementById("analyst-simulate");
        if (simulate) simulate.hidden = ADVISOR_BASIC_TOPICS.has(analystTopic) && analystTopic !== "jugadas";
        renderAnalystTopics();
        updateAnalystStepCount();
      }

      function advisorCardById(id) {
        return (analystPending[analystTopic] || []).find(item => item.id === id)
          || analystSaved.find(item => item.id === id) || null;
      }

      function selectAdvisorCard(id) {
        if (analystSelected === id) return;
        analystSelected = id;
        renderAnalystAdvice();
        renderAnalystDetail();
        const card = advisorCardById(id);
        if (card) {
          const explanation = ADVISOR_BASIC_TOPICS.has(card.topic)
            ? advisorBasicSummary(card)
            : card.benefit || "Te dejo la evidencia y el efecto detallados en el panel.";
          addAnalystMessage("assistant",
            `${advisorBasicTitle(card)}: ${explanation}`,
            analystTopic, "PROPUESTA EXPLICADA");
          const detail = doc.getElementById("analyst-detail");
          if (detail) detail.scrollTop = 0;
        }
      }

      /* Mini-pizarra contextual (spec §06.9): solo resalta implicados. */
      function advisorMiniPitch(card) {
        const svgNS = "http://www.w3.org/2000/svg";
        const svg = document.createElementNS(svgNS, "svg");
        svg.setAttribute("viewBox", "0 0 100 72");
        svg.setAttribute("class", "advisor-mini-pitch");
        svg.setAttribute("aria-hidden", "true");
        const field = document.createElementNS(svgNS, "rect");
        field.setAttribute("x", "1"); field.setAttribute("y", "1");
        field.setAttribute("width", "98"); field.setAttribute("height", "70");
        field.setAttribute("rx", "2");
        svg.appendChild(field);
        const mid = document.createElementNS(svgNS, "line");
        mid.setAttribute("x1", "50"); mid.setAttribute("y1", "1");
        mid.setAttribute("x2", "50"); mid.setAttribute("y2", "71");
        mid.setAttribute("class", "amp-line");
        svg.appendChild(mid);
        const areaL = document.createElementNS(svgNS, "rect");
        areaL.setAttribute("x", "1"); areaL.setAttribute("y", "21");
        areaL.setAttribute("width", "12"); areaL.setAttribute("height", "30");
        areaL.setAttribute("class", "amp-line");
        svg.appendChild(areaL);
        const areaR = areaL.cloneNode();
        areaR.setAttribute("x", "87");
        svg.appendChild(areaR);
        const involved = new Set(card.players && card.players.length ? card.players : (card.action && card.action.mentionedIds || []));
        const proposedPreset = card.action?.kind === "formation"
          ? tacticsCatalog.find(preset => preset.id === card.action.value) : null;
        starters().forEach((player, index) => {
          const x = proposedPreset?.coords?.[0]?.[index * 2];
          const y = proposedPreset?.coords?.[0]?.[index * 2 + 1];
          const pos = x == null || y == null ? getOffPos(player) : { x, y };
          const highlight = !!proposedPreset || involved.has(player.id);
          const dot = document.createElementNS(svgNS, "circle");
          dot.setAttribute("cx", String(Math.max(2, Math.min(98, pos.x))));
          dot.setAttribute("cy", String(Math.max(2, Math.min(70, pos.y * .72))));
          dot.setAttribute("r", highlight ? "2.6" : "1.6");
          dot.setAttribute("class", highlight ? "amp-dot hi" : "amp-dot");
          svg.appendChild(dot);
          if (involved.has(player.id) && !proposedPreset) {
            const label = document.createElementNS(svgNS, "text");
            label.setAttribute("x", String(Math.max(2, Math.min(98, pos.x))));
            label.setAttribute("y", String(Math.max(5, Math.min(69, pos.y * .72 - 4))));
            label.setAttribute("class", "amp-label");
            label.textContent = player.name.length > 12 ? player.name.slice(0, 12) : player.name;
            svg.appendChild(label);
          }
        });
        const positionPlayer = card.action?.kind === "position"
          ? squad.find(player => player.id === card.action.playerId) : null;
        const positionGeometry = advisorPositionGeometry(positionPlayer);
        if (positionPlayer && positionGeometry) {
          const now = {
            x: Math.max(2, Math.min(98, positionGeometry.current.x)),
            y: Math.max(2, Math.min(70, positionGeometry.current.y * .72))
          };
          const target = {
            x: Math.max(2, Math.min(98, positionGeometry.target.x)),
            y: Math.max(2, Math.min(70, positionGeometry.target.y * .72))
          };
          svg.removeAttribute("aria-hidden");
          svg.setAttribute("role", "img");
          svg.setAttribute("data-position-visual", String(positionPlayer.id));
          svg.setAttribute("aria-label",
            `${positionPlayer.name}: posición actual naranja, zona natural verde, ${positionGeometry.distance} puntos de distancia.`);
          const guide = document.createElementNS(svgNS, "line");
          guide.setAttribute("x1", String(now.x));
          guide.setAttribute("y1", String(now.y));
          guide.setAttribute("x2", String(target.x));
          guide.setAttribute("y2", String(target.y));
          guide.setAttribute("class", "amp-position-guide");
          svg.appendChild(guide);
          const targetDot = document.createElementNS(svgNS, "circle");
          targetDot.setAttribute("cx", String(target.x));
          targetDot.setAttribute("cy", String(target.y));
          targetDot.setAttribute("r", "4");
          targetDot.setAttribute("class", "amp-position-target");
          svg.appendChild(targetDot);
          const currentDot = document.createElementNS(svgNS, "circle");
          currentDot.setAttribute("cx", String(now.x));
          currentDot.setAttribute("cy", String(now.y));
          currentDot.setAttribute("r", "2.8");
          currentDot.setAttribute("class", "amp-position-current");
          svg.appendChild(currentDot);
          const distanceLabel = document.createElementNS(svgNS, "text");
          distanceLabel.setAttribute("x", "50");
          distanceLabel.setAttribute("y", "6");
          distanceLabel.setAttribute("class", "amp-position-label is-now");
          distanceLabel.textContent = `DISTANCIA ${positionGeometry.distance}`;
          svg.appendChild(distanceLabel);
        }
        if (card.action && card.action.kind === "sequence") {
          const plan = makeAnalystPlan(card.action.intent, card.action.lane, card.action.mentionedIds || []);
          (plan ? plan.steps : []).forEach(step => {
            const from = squad.find(item => item.id === step.fromId);
            if (!from) return;
            const start = step.type === "back" || step.type === "mark" ? getDefPos(from) : getActivePos(from);
            const ln = document.createElementNS(svgNS, "line");
            ln.setAttribute("x1", String(start.x));
            ln.setAttribute("y1", String(start.y * .72));
            ln.setAttribute("x2", String(Math.max(2, Math.min(98, step.ex))));
            ln.setAttribute("y2", String(Math.max(2, Math.min(70, step.ey * .72))));
            ln.setAttribute("class", `amp-arrow amp-${step.type}`);
            svg.appendChild(ln);
          });
        }
        if (card.action && card.action.kind === "mark") {
          const opp = OPP_COORDS[Math.max(0, Math.min(10, Number(card.action.oppIndex) || 0))];
          const marker = squad.find(item => item.id === card.action.playerId);
          if (marker && opp) {
            const start = getDefPos(marker);
            const ln = document.createElementNS(svgNS, "line");
            ln.setAttribute("x1", String(start.x));
            ln.setAttribute("y1", String(start.y * .72));
            ln.setAttribute("x2", String(opp[0]));
            ln.setAttribute("y2", String(opp[1] * .72));
            ln.setAttribute("class", "amp-arrow amp-mark");
            svg.appendChild(ln);
          }
        }
        return svg;
      }

      function advisorCompareRows(card) {
        const a = card.action || { kind: "none" };
        const rows = [];
        if (a.kind === "pressure") {
          rows.push(["Bloque", teamBlock, a.block || teamBlock]);
          rows.push(["Altura", `${pressHeight}%`, `${a.height ?? pressHeight}%`]);
          rows.push(["Intensidad", `${teamPressInt}/3`, `${a.intensity ?? teamPressInt}/3`]);
        } else if (a.kind === "role") {
          const player = squad.find(item => item.id === a.playerId);
          rows.push(["Rol", PRO_ROLES[player && player.role] ? PRO_ROLES[player.role].name : "—", PRO_ROLES[a.role] ? PRO_ROLES[a.role].name : a.role]);
        } else if (a.kind === "duty") {
          const player = squad.find(item => item.id === a.playerId);
          rows.push(["Responsabilidad", player ? player.duty : "—", a.value]);
        } else if (a.kind === "lane") {
          rows.push(["Carril", attackLanes.map((on, i) => on ? ["Izquierda", "Centro", "Derecha"][i] : null).filter(Boolean).join("·") || "—", ["Izquierda", "Centro", "Derecha"][a.lane] || "—"]);
        } else if (a.kind === "width") {
          rows.push(["Anchura", ["Estrecha", "Equilibrada", "Ancha"][teamWidth - 1], ["Estrecha", "Equilibrada", "Ancha"][Math.max(1, Math.min(3, a.value)) - 1]]);
        } else if (a.kind === "transition") {
          rows.push(["Transición", teamTransition, a.value]);
        } else if (a.kind === "sequence") {
          const plan = makeAnalystPlan(a.intent, a.lane, a.mentionedIds || []);
          rows.push(["Pasos", `${playSteps.length} en pizarra`, `+${plan ? plan.steps.length : 0} acciones`]);
        } else if (a.kind === "swap") {
          const pa = squad.find(item => item.id === a.playerId);
          const pb = squad.find(item => item.id === a.otherId);
          rows.push(["Permuta", `${pa ? pa.name : "?"} ↔ ${pb ? pb.name : "?"}`, "zonas intercambiadas"]);
        } else if (a.kind === "position") {
          const player = squad.find(item => item.id === a.playerId);
          const current = player ? getOffPos(player) : null;
          const target = player && player.naturalZone
            ? { x: Math.round(player.naturalZone.x * 100), y: Math.round(player.naturalZone.y * 100) } : null;
          rows.push(["Zona de ataque", current ? `${Math.round(current.x)} · ${Math.round(current.y)}` : "—",
            target ? `${target.x} · ${target.y} · zona natural` : "—"]);
        } else if (a.kind === "retrain") {
          const player = squad.find(item => item.id === a.playerId);
          const status = player && window.PCFPRO && window.PCFPRO.positionTrainingOf
            ? window.PCFPRO.positionTrainingOf(player.id) : player && player.positionTraining;
          const current = status && status.target
            ? `${status.target} · ${Math.round(status.progress || 0)}%`
            : "Sin entrenamiento asignado";
          rows.push(["Trabajo posicional", current, `${a.dem} al completar`]);
        } else if (a.kind === "plan") {
          rows.push(["Plan activo", analystContextData().plan, ["A", "B", "C"][a.value] || "—"]);
        } else if (a.kind === "formation") {
          const preset = tacticsCatalog.find(item => item.id === a.value);
          const fit = advisorFormationFit(preset);
          rows.push(["Sistema", analystContextData().formation, preset ? preset.name : "—"]);
          rows.push(["Encaje con plantilla", fit ? `${fit.filled}/10 puestos naturales` : "—",
            fit ? `${fit.counts.DEF} DEF · ${fit.counts.MED} MED · ${fit.counts.DEL} DEL` : "—"]);
        } else if (a.kind === "mark") {
          const marker = squad.find(item => item.id === a.playerId);
          rows.push(["Marcaje", "sin asignar", `${marker ? marker.name : "?"} → rival #${(a.oppIndex ?? 0) + 1}`]);
        }
        return rows;
      }

      function advisorDetailFields(card) {
        const a = card.action || { kind: "none" };
        if (ADVISOR_BASIC_TOPICS.has(card.topic)) {
          if (a.kind === "position") {
            const player = squad.find(item => item.id === a.playerId);
            const geometry = advisorPositionGeometry(player);
            return [
              ["Desvío actual", geometry ? `${geometry.distance} puntos de su zona natural` : "No medido"],
              ["Vista", "Naranja: posición actual · verde: zona habitual"],
              ["Cambio", "Acerca la ficha; no cambia su rol ni su posición principal."]
            ];
          }
          if (card.topic === "planes") {
            return [
              ["A/B/C", "Son tres tácticas guardadas; no tienen una función fija."],
              ["Este plan", `${advisorBasicTitle(card)} · ${advisorBasicSummary(card)}`],
              ["En el partido", a.isActive ? "Este es el plan seleccionado." : "El plan resaltado es el que se usa al jugar."]
            ];
          }
          if (card.topic === "esquemas") {
            return [
              ["Encaje", card.evidence || advisorBasicSummary(card)],
              ["Cambio", advisorBasicSummary(card)],
              ["Riesgo", card.risk || "El dibujo cambia las posiciones del equipo."]
            ];
          }
          if (a.kind === "sequence") {
            const plan = makeAnalystPlan(a.intent, a.lane, a.mentionedIds || []);
            const names = (a.mentionedIds || [])
              .map(id => squad.find(item => item.id === id)?.name).filter(Boolean).join(" · ");
            return [
              ["Qué ensaya", card.body],
              ["Participan", names || "Todo el once"],
              ["Dónde queda", plan
                ? `${plan.steps.length} ${plan.steps.length === 1 ? "paso nuevo" : "pasos nuevos"} en la sección Jugadas; se suman a los que ya haya, no los borran.`
                : "Sección Jugadas de la pizarra."],
              ["Efecto en el motor", card.motor || "Añade la secuencia al patrón ensayado que el motor usa en el partido."],
              ["Cómo la puntúo", advisorScoreText(card)]
            ];
          }
          return [
            ["Aviso", card.title],
            ["Cambio sencillo", `${advisorBasicTitle(card)} · ${advisorBasicSummary(card)}`],
            ["Resultado", card.benefit || "El cambio se guarda en el plan activo."]
          ];
        }
        const playerIds = [...new Set([...(card.players || []), a.playerId, a.otherId].filter(Boolean))];
        const involved = playerIds.map(id => squad.find(item => item.id === id)).filter(Boolean);
        const fit = a.kind === "formation" ? advisorFormationFit(tacticsCatalog.find(item => item.id === a.value)) : null;
        const names = fit
          ? `Plantilla completa · ${fit.counts.DEF} DEF, ${fit.counts.MED} MED, ${fit.counts.DEL} DEL`
          : involved.map(player => player.name).join(", ") || "Todo el equipo";
        const effect = card.motor || (a.kind === "sequence" ? "Añade acciones al patrón que el motor consume."
          : a.kind === "pressure" ? "Modifica bloque, altura e intensidad del modelo táctico."
            : a.kind === "role" || a.kind === "duty" ? "Cambia instrucciones persistidas del jugador."
              : a.kind === "none" ? "Sin efecto: solo lectura."
                : "Cambio reversible en el modelo táctico.");
        return [
          ["Qué he visto", card.evidence || card.body],
          ["Por qué importa", card.benefit || "Mejora el comportamiento colectivo del once en este plan."],
          ["Quién participa", names],
          ["Riesgo / coste", card.risk || (a.kind === "none" ? "Ninguno." : "Coste bajo; revísalo en la pizarra.")],
          ["Efecto en el motor", effect],
          /* T4: el desglose visible de la puntuación — los tres criterios
             que más contribuyen, en texto prefijado; nunca números. */
          ["Cómo la puntúo", advisorScoreText(card)]
        ];
      }

      function appendAdvisorOccupationEditor(host, card) {
        if (card.kind !== "finding") return;
        const action = card.action || {};
        const playerId = action.playerId || (card.players || [])[0];
        const player = squad.find(item => Number(item.id) === Number(playerId));
        const definitions = typeof window.PCFPRO?.positionDefinitions === "function"
          ? window.PCFPRO.positionDefinitions() : [];
        if (!player || !definitions.length) return;
        const editor = document.createElement("section");
        editor.className = "analyst-player-editor";
        const heading = document.createElement("strong");
        heading.textContent = `Ajuste rápido · ${player.name}`;
        const label = document.createElement("span");
        label.className = "editor-label";
        label.textContent = "Demarcación a ocupar";
        const select = document.createElement("select");
        select.id = "analyst-player-occupation";
        select.setAttribute("aria-label", `Demarcación a ocupar de ${player.name}`);
        const gkOption = document.createElement("option");
        gkOption.value = "GK";
        gkOption.textContent = "Portero (GK)";
        select.appendChild(gkOption);
        definitions.forEach(definition => {
          const option = document.createElement("option");
          option.value = definition.code;
          option.textContent = `${definition.label} (${definition.code})`;
          select.appendChild(option);
        });
        const current = getOffPos(player);
        const closest = definitions.reduce((best, definition) => {
          const distance = Math.hypot(definition.depth * 100 - current.x,
            (definition.lane * 100 - current.y) * .72);
          return !best || distance < best.distance ? { code: definition.code, distance } : best;
        }, null);
        select.value = player.dem === "POR" ? "GK" : (closest?.code || definitions[0].code);
        label.appendChild(select);
        const mapHost = document.createElement("div");
        mapHost.className = "position-map-wrap";
        const refreshMap = () => mapHost.replaceChildren(
          positionMapSvg(select.value, {
            current: player.dem !== "POR" ? getOffPos(player) : null,
            spots: { GK: GK_SPOT },
            onPick: code => { select.value = code; refreshMap(); }
          }));
        refreshMap();
        select.addEventListener("change", refreshMap);
        const apply = document.createElement("button");
        apply.type = "button";
        apply.className = "btn-top gold";
        apply.dataset.advisorOccupationApply = String(player.id);
        apply.textContent = "Aplicar demarcación";
        apply.addEventListener("click", () => {
          const definition = definitions.find(item => item.code === select.value);
          if (select.value !== "GK" && !definition) return;
          const dutyOffset = player.duty === "Subir al Ataque" ? 5 : player.duty === "Quedarse Atrás" ? -5 : 0;
          const widthOffset = (teamWidth - 2) * (player.y < 50 ? -4 : player.y > 50 ? 4 : 0);
          pushHistory();
          if (select.value === "GK") {
            player.offX = GK_SPOT[0];
            player.offY = GK_SPOT[1];
          } else {
            player.offX = Math.max(5, Math.min(94, definition.depth * 100 - dutyOffset));
            player.offY = Math.max(8, Math.min(92, definition.lane * 100 - widthOffset));
          }
          selectedPlayerId = player.id;
          pitchPhase = "attack";
          if (activeRightTab !== "player") doc.querySelector('#cmd-tabs .ctab[data-tab="player"]')?.click();
          renderSquad();
          syncPlayerPanel();
          renderPitch();
          renderAnalystDetail();
        });
        editor.append(heading, label, mapHost, apply);
        host.appendChild(editor);
      }

      function renderAnalystDetail() {
        const host = doc.getElementById("analyst-detail");
        if (!host) return;
        host.replaceChildren();
        const card = analystSelected ? advisorCardById(analystSelected) : null;
        if (!card) {
          doc.querySelector(".analyst-results")?.classList.remove("has-selection");
          const empty = document.createElement("p");
          empty.className = "analyst-detail-empty";
          empty.textContent = "Selecciona una propuesta para ver el motivo, los jugadores y la vista previa.";
          host.appendChild(empty);
          return;
        }
        doc.querySelector(".analyst-results")?.classList.add("has-selection");
        const actionKind = card.action ? card.action.kind : "none";
        const back = document.createElement("button");
        back.type = "button";
        back.className = "btn-top analyst-detail-back";
        back.dataset.advisorBack = card.id;
        back.textContent = "Volver a propuestas";
        back.addEventListener("click", () => {
          analystSelected = null;
          renderAnalystAdvice();
          renderAnalystDetail();
          renderAnalystOptions();
        });
        host.appendChild(back);
        const head = document.createElement("header");
        head.className = "analyst-detail-head";
        const title = document.createElement("h3");
        title.textContent = advisorBasicTitle(card);
        const sev = document.createElement("span");
        sev.className = "analyst-detail-sev";
        sev.dataset.severity = card.severity || "normal";
        sev.textContent = ADVISOR_BASIC_TOPICS.has(card.topic)
          ? card.action?.isActive ? "Activo" : "Sugerencia"
          : card.severity === "critical" ? "Prioridad" : card.severity === "warning" ? "Atención" : "Propuesta";
        head.append(title, sev);
        host.appendChild(head);
        if (!ADVISOR_BASIC_TOPICS.has(card.topic)) appendAdvisorOccupationEditor(host, card);
        /* T3: el detalle abre con el estado cuando no es el natural —
           motivo de incompatibilidad de una guardada o causa del regreso
           contextual de una decidida (spec §09: explicar qué cambió). */
        const invalidReason = analystSaved.some(item => item.id === card.id) ? advisorCardInvalidReason(card) : null;
        const stateRows = [];
        if (invalidReason) stateRows.push(["Por qué ya no aplica", advisorInvalidText(invalidReason)]);
        else if (card.returning && card.returnCause) {
          stateRows.push(["Por qué regresa", `${card.returnFrom === "aplicada" ? "La aplicaste en su momento" : "La descartaste en su momento"}; vuelve porque ${card.returnCause}.`]);
        }
        stateRows.forEach(([label, value]) => {
          const row = document.createElement("div");
          row.className = "analyst-detail-row analyst-detail-row--state";
          const key = document.createElement("b");
          key.textContent = label;
          const text = document.createElement("span");
          text.textContent = value;
          row.append(key, text);
          host.appendChild(row);
        });
        advisorDetailFields(card).forEach(([label, value]) => {
          const row = document.createElement("div");
          row.className = "analyst-detail-row";
          const key = document.createElement("b");
          key.textContent = label;
          const text = document.createElement("span");
          text.textContent = value;
          row.append(key, text);
          host.appendChild(row);
        });
        if (!ADVISOR_BASIC_TOPICS.has(card.topic) || ["formation", "position", "sequence"].includes(actionKind)) {
          host.appendChild(advisorMiniPitch(card));
          if (actionKind === "position") {
            const player = squad.find(item => item.id === card.action.playerId);
            const geometry = advisorPositionGeometry(player);
            if (player && geometry) {
              const legend = document.createElement("div");
              legend.className = "analyst-position-legend";
              const now = document.createElement("span");
              const nowDot = document.createElement("i");
              nowDot.className = "is-now";
              now.append(nowDot, document.createTextNode("Ahora"));
              const target = document.createElement("span");
              const targetDot = document.createElement("i");
              targetDot.className = "is-target";
              target.append(targetDot, document.createTextNode("Zona natural"));
              const distance = document.createElement("strong");
              distance.textContent = `${geometry.distance} pt`;
              legend.append(now, target, distance);
              host.appendChild(legend);
            }
          }
        }
        const showCompare = !ADVISOR_BASIC_TOPICS.has(card.topic)
          || ["formation", "plan", "pressure", "sequence"].includes(actionKind);
        if (showCompare) {
          const compare = document.createElement("div");
          compare.className = "analyst-compare";
          const compareHead = document.createElement("b");
          compareHead.textContent = "Ahora / después";
          compare.appendChild(compareHead);
          const rows = advisorCompareRows(card);
          if (!rows.length) {
            const none = document.createElement("span");
            none.textContent = "No cambia ningún ajuste.";
            compare.appendChild(none);
          } else {
            rows.forEach(([label, now, after]) => {
              const row = document.createElement("div");
              row.className = "analyst-compare-row";
              const l = document.createElement("span");
              l.textContent = label;
              const n = document.createElement("span");
              n.textContent = now;
              const f = document.createElement("b");
              f.textContent = after;
              row.append(l, n, f);
              compare.appendChild(row);
            });
          }
          host.appendChild(compare);
        }
        /* T6: alternativas comparables de intensidad (spec §07.9) —
           solo donde el gradiente es real en el motor (presión, duty);
           en el resto de familias el bloque no existe y nada se
           fabrica. Cada variante se aplica de verdad por la misma vía
           que la propuesta. */
        const alternatives = ADVISOR_BASIC_TOPICS.has(card.topic) ? null : advisorAlternatives(card);
        if (alternatives && alternatives.rows.length > 1) {
          const altsBlock = document.createElement("div");
          altsBlock.className = "analyst-alts";
          const altsHead = document.createElement("b");
          altsHead.textContent = "Alternativas de intensidad";
          altsBlock.appendChild(altsHead);
          alternatives.rows.forEach(row => {
            const line = document.createElement("div");
            line.className = `analyst-alt-row${row.own ? " is-own" : ""}`;
            const stance = document.createElement("span");
            stance.className = "analyst-alt-stance";
            stance.textContent = row.stance;
            const body = document.createElement("div");
            body.className = "analyst-alt-text";
            const main = document.createElement("span");
            main.className = "analyst-alt-main";
            main.textContent = row.main;
            const sub = document.createElement("span");
            sub.className = "analyst-alt-sub";
            sub.textContent = row.compare;
            body.append(main, sub);
            line.append(stance, body);
            if (row.own) {
              const badge = document.createElement("span");
              badge.className = "analyst-alt-own";
              badge.textContent = "la propuesta";
              line.appendChild(badge);
            } else {
              const variantBtn = document.createElement("button");
              variantBtn.type = "button";
              variantBtn.className = "btn-top";
              variantBtn.textContent = "Aplicar";
              variantBtn.title = `${row.stance}: aplica esta variante en lugar de la propuesta`;
              variantBtn.setAttribute("data-advisor-variant", card.id);
              if (invalidReason) {
                variantBtn.disabled = true;
                variantBtn.title = advisorInvalidText(invalidReason);
              } else {
                variantBtn.addEventListener("click", () => applyAdvisorVariant(card.id, row.action, row.stance));
              }
              line.appendChild(variantBtn);
            }
            altsBlock.appendChild(line);
          });
          host.appendChild(altsBlock);
        }
        const actions = document.createElement("div");
        actions.className = "analyst-detail-actions";
        const mk = (label, cls, fn, title, attr) => {
          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = `btn-top ${cls || ""}`;
          btn.textContent = label;
          if (title) btn.title = title;
          if (attr) btn.setAttribute(attr, card.id);
          btn.addEventListener("click", fn);
          return btn;
        };
        const applyLabel = actionKind === "plan" ? (card.action.isActive ? "Plan ya activo" : `Usar Plan ${["A", "B", "C"][card.action.value] || "A"}`)
          : actionKind === "sequence" ? "Añadir jugada"
          : actionKind === "retrain" ? "Asignar entrenamiento"
            : actionKind === "position" ? "Acercar a su zona"
              : actionKind === "role" ? "Aplicar rol recomendado"
                : actionKind === "formation" ? "Aplicar esquema"
            : actionKind === "none" ? "Anotar" : "Aplicar cambio";
        const applyBtn = mk(applyLabel, "gold", () => applyAdvisorCard(card.id),
          actionKind === "retrain" ? "Asigna un plan de trabajo semanal en la carrera"
            : actionKind === "position" ? "Mueve al jugador a su zona natural de ataque"
              : "Aplica la propuesta al plan", "data-advisor-apply");
        const hasPlayer = !!(card.action?.playerId || (card.players || []).length);
        const boardBtn = mk(actionKind === "review" ? "Abrir diagnóstico" : hasPlayer ? "Editar jugador en pizarra" : "Ver en pizarra", "",
          () => viewAdvisorOnBoard(card.id),
          actionKind === "review" ? "Abre los avisos del plan activo"
            : hasPlayer ? "Selecciona al jugador y abre sus controles de rol, responsabilidad y zona"
              : "Muestra la propuesta en la pizarra sin aplicarla");
        if (actionKind === "formation") boardBtn.hidden = true;
        const saveBtn = mk("Guardar", "", () => saveAdvisorCard(card.id), "Conserva la propuesta para después");
        const dismissBtn = mk("Descartar", "analyst-dismiss", () => dismissAdvisorCard(card.id), "Oculta la propuesta y registra la decisión");
        if (ADVISOR_BASIC_TOPICS.has(card.topic)) {
          boardBtn.hidden = actionKind !== "sequence";
          saveBtn.hidden = true;
          dismissBtn.hidden = true;
        }
        if (actionKind === "plan" && card.action.isActive) applyBtn.disabled = true;
        if (invalidReason) {
          /* T3: la incompatible nunca se aplica en silencio — botones
             apagados con el motivo en el tooltip; queda Descartar. */
          applyBtn.disabled = true;
          applyBtn.title = advisorInvalidText(invalidReason);
          boardBtn.disabled = true;
          boardBtn.title = advisorInvalidText(invalidReason);
        }
        actions.append(
          applyBtn,
          boardBtn,
          saveBtn,
          dismissBtn
        );
        host.appendChild(actions);
      }

      function saveAdvisorCard(id) {
        const card = advisorCardById(id);
        if (!card) return;
        analystPending[analystTopic] = (analystPending[analystTopic] || []).filter(item => item.id !== card.id);
        if (!analystSaved.some(item => item.id === card.id)) {
          analystSaved.push(card);
          analystSaved = analystSaved.slice(-24);
        }
        advisorSetState(card.id, "guardada");
        addAnalystMessage("assistant", advisorCopy(`saved:${card.id}`, `Guardo «${card.title}» en tu carpeta; puedes recuperarla desde el botón Guardadas.`), analystTopic, "GUARDADA PARA DESPUÉS");
        analystSelected = null;
        renderAnalystAdvice();
        renderAnalystDetail();
        updateAnalystStepCount();
        persistAnalystChat();
      }

      function viewAdvisorOnBoard(id) {
        const card = advisorCardById(id);
        if (!card) return;
        const actionKind = card.action ? card.action.kind : "none";
        if (actionKind === "review") {
          const first = card.action.cardId || buildAdvisorCatalog("diagnostico").find(item => item.kind === "finding")?.id;
          switchAnalystTopic("diagnostico");
          if (first && advisorCardById(first)) selectAdvisorCard(first);
          else addAnalystMessage("assistant", "He revisado el plan: no quedan avisos activos.", "diagnostico");
          return;
        }
        if (actionKind === "sequence") {
          const plan = makeAnalystPlan(card.action.intent, card.action.lane, card.action.mentionedIds || []);
          advisorPreview = plan ? plan.steps : null;
        } else if (actionKind === "mark") {
          advisorPreview = [{ type: "mark", fromId: card.action.playerId, toId: null, oppIndex: card.action.oppIndex || 0, ex: OPP_COORDS[card.action.oppIndex || 0][0], ey: OPP_COORDS[card.action.oppIndex || 0][1] }];
        } else {
          advisorPreview = null;
        }
        const playerId = card.action?.playerId || (card.players && card.players[0]);
        if (playerId) {
          selectedPlayerId = playerId;
          if (activeRightTab !== "player") doc.querySelector('#cmd-tabs .ctab[data-tab="player"]')?.click();
        }
        if (actionKind === "pressure" || actionKind === "mark") {
          pitchPhase = "defense";
        } else if (actionKind === "sequence" || actionKind === "swap" || actionKind === "position") {
          pitchPhase = "attack";
        }
        syncPlayerPanel();
        syncAdvisorControls();
        renderPitch();
        closeModal("modal-analyst");
        addAnalystMessage("assistant", advisorCopy(`board:${card.id}`, `Te marco «${card.title}» en la pizarra como vista previa punteada; aún no está aplicada.`), analystTopic, "VISTA EN PIZARRA");
      }

      function switchAnalystTopic(topic) {
        if (!ADVISOR_TOPICS.some(item => item.id === topic)) return;
        analystTopic = topic;
        analystSelected = null;
        analystSavedView = false;
        refreshAdvisorQueue(topic);
        renderAnalystQuestion();
        renderAnalystOptions();
        renderAnalystTopics();
        renderAnalystAdvice();
        renderAnalystDetail();
        const hasThread = analystChat.some(item => (item.topic || "diagnostico") === topic);
        if (!hasThread) addAnalystMessage("assistant", analystOpeningLine(topic), topic, ADVISOR_TOPICS.find(item => item.id === topic)?.label.toUpperCase());
        else renderAnalystChat();
        persistAnalystChat();
      }

      function syncAdvisorControls() {
        const text = (id, value) => {
          const element = doc.getElementById(id);
          if (element) element.textContent = value;
        };
        doc.getElementById("rng-pressure").value = pressHeight;
        doc.getElementById("s-press-int").value = teamPressInt;
        doc.getElementById("s-width").value = teamWidth;
        doc.getElementById("s-build").value = teamBuild;
        text("v-press-int", ["Baja", "Tras Pérdida", "Muy alta"][teamPressInt - 1]);
        text("v-width", ["Estrecha", "Equilibrada", "Ancha"][teamWidth - 1]);
        text("v-build", ["Asociativa", "Mixta", "Directa"][teamBuild - 1]);
        text("v-block", teamBlock);
        text("v-trans", teamTransition);
        text("v-lanes", attackLanes.every(Boolean) ? "Todas las zonas"
          : attackLanes.map((on, index) => on ? ["Izquierda", "Centro", "Derecha"][index] : null).filter(Boolean).join(" · ") || "Sin preferencia");
        doc.querySelectorAll("#block-grid [data-blk]").forEach(button => button.classList.toggle("active", button.dataset.blk === teamBlock));
        doc.querySelectorAll("#lane-grid [data-lane]").forEach(button => button.classList.toggle("active", !!attackLanes[Number(button.dataset.lane)]));
        doc.querySelectorAll("#trans-grid [data-tr]").forEach(button => button.classList.toggle("active", button.dataset.tr === teamTransition));
        doc.querySelectorAll("[data-phase]").forEach(button => {
          const active = button.dataset.phase === pitchPhase;
          button.classList.toggle("active", active);
          button.setAttribute("aria-pressed", String(active));
        });
        updatePressureUI();
      }

      function setAdvisorPressure(action) {
        teamBlock = action.block || teamBlock;
        teamPressInt = Math.max(1, Math.min(3, Number(action.intensity) || teamPressInt));
        pressHeight = Math.max(24, Math.min(72, Number(action.height) || pressHeight));
        syncAdvisorControls();
      }

      function executeAdvisorAction(action, options = {}) {
        if (!action) return { ok: true, result: "Anotado; es una lectura, no hace falta tocar la pizarra." };
        if (action.kind === "sequence") {
          /* Las jugadas ensayadas se excluyen entre sí: la pizarra solo
             trabaja una. Una tarjeta en cola de antes de que hubiera pasos
             (o guardada) no puede colarse por aquí — hay que vaciar la
             jugada activa antes de ensayar otra. */
          if (playSteps.length) return {
            ok: false,
            result: `Ya hay una jugada activa en la pizarra (${playSteps.length} ${playSteps.length === 1 ? "paso" : "pasos"}). Las jugadas se excluyen entre sí: vacía los pasos en la pestaña Jugadas antes de ensayar otra.`
          };
          const plan = makeAnalystPlan(action.intent, action.lane, action.mentionedIds || []);
          if (!plan) return { ok: false, result: "Necesito un once titular para convertir esta idea en jugada." };
          /* La coordinación de la presión aplicada también usa el nivel
             efectivo del área de la jugada (T2): el especialista la deja
             mejor ajustada en su terreno. */
          const pressLevel = Math.min(5, analystLevel() + (analystCoverage()[advisorIntentArea(action.intent)] ? 1 : 0));
          if (plan.pressing) setAdvisorPressure({
            block: "Presión Alta",
            intensity: pressLevel >= 3 ? 3 : 2,
            height: Math.max(pressHeight, pressLevel >= 4 ? 68 : 62)
          });
          playSteps.push(...plan.steps);
          setPlaysPanelActive();
          updateGuideText();
          renderPlaysList();
          renderPitch();
          return { ok: true, result: `Añado ${plan.steps.length} pasos editables; ya están en la pizarra junto a los anteriores.` };
        }
        if (action.kind === "pressure") {
          setAdvisorPressure(action);
          renderPitch();
          return { ok: true, result: `Ajusto bloque a ${teamBlock}, altura ${pressHeight}% e intensidad ${teamPressInt}/3.` };
        }
        if (action.kind === "lane") {
          attackLanes = [false, false, false];
          attackLanes[Math.max(0, Math.min(2, Number(action.lane) || 0))] = true;
          syncAdvisorControls();
          renderPitch();
          return { ok: true, result: `Dejo como zona prioritaria ${["izquierda", "centro", "derecha"][attackLanes.findIndex(Boolean)]}.` };
        }
        if (action.kind === "width") {
          teamWidth = Math.max(1, Math.min(3, Number(action.value) || 2));
          syncAdvisorControls();
          renderPitch();
          return { ok: true, result: `La anchura queda en ${["estrecha", "equilibrada", "ancha"][teamWidth - 1]}.` };
        }
        if (action.kind === "phase") {
          pitchPhase = action.value === "defense" || action.value === "dual" ? action.value : "attack";
          syncAdvisorControls();
          renderPitch();
          return { ok: true, result: `Cambio la vista a ${pitchPhase === "dual" ? "Dual" : pitchPhase === "defense" ? "Defensa" : "Ataque"} para que compares las posiciones.` };
        }
        if (action.kind === "review") {
          const findings = buildAdvisorCatalog("diagnostico").filter(card => card.kind === "finding");
          return findings.length
            ? {
              ok: true,
              result: `Abro Diagnóstico: hay ${findings.length} avisos. Te señalo «${findings[0].title}» para empezar.`,
              nextTopic: "diagnostico",
              nextCardId: action.cardId || findings[0].id
            }
            : { ok: true, result: "Reviso el plan: no encuentro avisos activos. Puedes pasar a Jugadas o comparar los planes A/B/C." };
        }
        if (action.kind === "role") {
          const player = squad.find(item => item.id === action.playerId);
          if (!player || !PRO_ROLES[action.role]) return { ok: false, result: "El jugador ya no está disponible en este once." };
          player.role = action.role;
          player.roleName = PRO_ROLES[action.role].name;
          selectedPlayerId = player.id;
          renderSquad();
          syncPlayerPanel();
          renderPitch();
          return { ok: true, result: `${player.name} queda con el rol ${PRO_ROLES[action.role].name}. Puedes cambiarlo desde la ficha si la prueba no encaja.` };
        }
        if (action.kind === "position") {
          const player = squad.find(item => item.id === action.playerId);
          if (!player || !player.naturalZone) return { ok: false, result: "No tengo una zona natural válida para este jugador." };
          const before = getOffPos(player);
          const targetX = player.naturalZone.x * 100;
          const targetY = player.naturalZone.y * 100;
          const dutyOffset = player.duty === "Subir al Ataque" ? 5 : player.duty === "Quedarse Atrás" ? -5 : 0;
          const widthOffset = (teamWidth - 2) * (player.y < 50 ? -4 : player.y > 50 ? 4 : 0);
          player.offX = Math.max(5, Math.min(94, targetX - dutyOffset));
          player.offY = Math.max(8, Math.min(92, targetY - widthOffset));
          selectedPlayerId = player.id;
          pitchPhase = "attack";
          if (activeRightTab !== "player") doc.querySelector('#cmd-tabs .ctab[data-tab="player"]')?.click();
          renderSquad();
          syncPlayerPanel();
          renderPitch();
          const after = getOffPos(player);
          const beforeDist = Math.hypot(player.naturalZone.x * 100 - before.x, (player.naturalZone.y * 100 - before.y) * .72);
          const afterDist = Math.hypot(player.naturalZone.x * 100 - after.x, (player.naturalZone.y * 100 - after.y) * .72);
          return { ok: true, result: `${player.name} queda acercado a su zona natural: la distancia baja de ${Math.round(beforeDist)} a ${Math.round(afterDist)} puntos.` };
        }
        if (action.kind === "duty") {
          const player = squad.find(item => item.id === action.playerId);
          if (!player || !["Subir al Ataque", "Quedarse Atrás", "Equilibrado"].includes(action.value)) {
            return { ok: false, result: "La responsabilidad ya no corresponde a un jugador del once." };
          }
          player.duty = action.value;
          selectedPlayerId = player.id;
          renderSquad();
          syncPlayerPanel();
          renderPitch();
          return { ok: true, result: `${player.name} queda con la responsabilidad «${action.value}». La variación solo afecta su dibujo táctico.` };
        }
        if (action.kind === "transition") {
          teamTransition = action.value;
          syncAdvisorControls();
          renderPitch();
          return { ok: true, result: `La transición queda en ${teamTransition}.` };
        }
        if (action.kind === "mark") {
          const marker = squad.find(item => item.id === action.playerId);
          const oppIndex = Math.max(0, Math.min(10, Number(action.oppIndex) || 0));
          if (!marker) return { ok: false, result: "El marcador ya no está en el once." };
          playSteps.push({ type: "mark", source: "analyst", fromId: marker.id, toId: null, oppIndex, ex: OPP_COORDS[oppIndex][0], ey: OPP_COORDS[oppIndex][1], elbowX: OPP_COORDS[oppIndex][0], elbowY: OPP_COORDS[oppIndex][1] });
          setPlaysPanelActive();
          updateGuideText();
          renderPlaysList();
          renderPitch();
          return { ok: true, result: `${marker.name} queda marcando al rival #${oppIndex + 1}; la orden queda en la pizarra.` };
        }
        if (action.kind === "swap") {
          const a = squad.find(item => item.id === action.playerId);
          const b = squad.find(item => item.id === action.otherId);
          if (!a || !b) return { ok: false, result: "La permuta ya no tiene a los dos jugadores en el once." };
          [a.offX, b.offX] = [b.offX, a.offX];
          [a.offY, b.offY] = [b.offY, a.offY];
          [a.baseDefX, b.baseDefX] = [b.baseDefX, a.baseDefX];
          [a.defY, b.defY] = [b.defY, a.defY];
          selectedPlayerId = a.id;
          renderSquad();
          syncPlayerPanel();
          renderPitch();
          return { ok: true, result: `${a.name} y ${b.name} intercambian sus zonas en ataque y defensa. Deshacer lo revierte.` };
        }
        if (action.kind === "retrain") {
          const player = squad.find(item => item.id === action.playerId);
          /* demFine = objetivo fino en vocabulario PCF (la demarcación
             exacta de la plaza, p.ej. MD); el motor lo normaliza a FC26
             (MD→RM) en setPositionTraining. */
          const target = action.demFine || action.dem;
          if (!player || (!action.demFine && !["DEF", "MED", "DEL"].includes(action.dem))) {
            return { ok: false, result: "El jugador ya no está en el once." };
          }
          if (!window.PCFPRO || typeof window.PCFPRO.startPositionTraining !== "function") {
            return { ok: false, result: "La partida actual no permite asignar entrenamiento posicional." };
          }
          const assigned = window.PCFPRO.startPositionTraining(player.id, target);
          if (assigned !== true) return { ok: false, result: `No se pudo iniciar el entrenamiento (${assigned}).` };
          player.positionTraining = window.PCFPRO.positionTrainingOf
            ? window.PCFPRO.positionTrainingOf(player.id) : { target: action.dem, progress: 0, completed: false };
          const ALI2FC = { LD: "RB", LI: "LB", DFC: "CB", MCD: "CDM", MC: "CM", MD: "RM", MI: "LM", MP: "CAM", ED: "RW", EI: "LW", DC: "ST" };
          const demLabel = action.demFine
            ? (POSITION_TRAINING_LABEL[ALI2FC[action.demFine]] || action.demFine)
            : (action.dem === "DEL" ? "delantera" : action.dem === "DEF" ? "defensa" : "centrocampo");
          selectedPlayerId = player.id;
          return { ok: true, result: `Asigno a ${player.name} entrenamiento para ${demLabel}. Su puesto no cambia de golpe: acumula familiaridad cada jornada y la nueva posición principal se activa al completar el proceso.` };
        }
        if (action.kind === "formation") {
          const preset = tacticsCatalog.find(item => item.id === action.value);
          if (!preset || !applyPredefinedPreset(preset, true)) {
            return { ok: false, result: "No se pudo aplicar el esquema al plan activo." };
          }
          renderAnalystContext();
          return { ok: true, result: `Aplico ${preset.name} al plan activo; la pizarra y el modelo táctico quedan actualizados.` };
        }
        if (action.kind === "plan") {
          const target = Math.max(0, Math.min(2, Number(action.value) || 0));
          if (window.PCFPRO && typeof window.PCFPRO.switchPlan === "function") {
            window.PCFPRO.switchPlan(target, { persist: !options.deferCommit });
            renderAnalystContext();
            return { ok: true, result: `Activo el plan ${["A", "B", "C"][target]}; la pizarra entera queda con su dibujo.` };
          }
          return { ok: false, result: "El cambio de plan no está disponible en este contexto." };
        }
        if (action.kind === "none") {
          return { ok: true, result: "Anotado; no hay nada que aplicar en la pizarra." };
        }
        return { ok: false, result: "Esta recomendación necesita revisión manual en la pizarra." };
      }

      function recordAdvisorDecision(card, applied, result = "", announce = true) {
        /* T3: la decisión archiva la firma del contexto relevante — solo
           así el regreso sabe si la situación sigue siendo la misma. */
        advisorSetState(card.id, applied ? "aplicada" : "descartada", { sig: advisorCardSignature(card) });
        analystPending[analystTopic] = (analystPending[analystTopic] || []).filter(item => item.id !== card.id);
        analystSaved = analystSaved.filter(item => item.id !== card.id);
        const status = !applied ? "DESCARTADA POR EL MÍSTER"
          : card.action?.kind === "retrain" ? "ENTRENAMIENTO ASIGNADO"
            : card.action?.kind === "formation" ? "ESQUEMA APLICADO"
              : card.action?.kind === "plan" ? "PLAN ACTIVADO" : "APLICADA A LA PIZARRA";
        const wrap = ADVISOR_BASIC_TOPICS.has(card.topic)
          ? advisorPick(["Hecho.", "Listo.", "Aplicado."], `${card.id}:${Object.keys(analystCardState).length}`)
          : advisorPick([
            "Anotado en el plan.",
            "Queda registrado para esta táctica.",
            "Lo incorporo a la conversación del equipo.",
            "Tomo nota; no volveré a ofrecer esta misma combinación mientras nada cambie."
          ], `${card.id}:${Object.keys(analystCardState).length}`);
        const detail = applied ? result : `Dejo fuera «${card.title}» y paso a otra alternativa del tema.`;
        if (announce) addAnalystMessage("assistant", `${wrap} ${detail}`, analystTopic, status);
        if (analystSelected === card.id) analystSelected = null;
        renderAnalystTopics();
        renderAnalystAdvice();
        renderAnalystDetail();
        renderAnalystContext();
        updateAnalystHomeSummary();
        persistAnalystChat();
      }

      /* T3: una guardada incompatible nunca se aplica en silencio,
         ni siquiera por una vía distinta del botón deshabilitado —
         vale igual para la propuesta que para sus variantes T6. */
      function advisorApplyBlocked(card) {
        if (!analystSaved.some(item => item.id === card.id)) return false;
        const invalid = advisorCardInvalidReason(card);
        if (!invalid) return false;
        advisorSetState(card.id, "incompatible", { reason: invalid.key });
        addAnalystMessage("assistant", advisorCopy(`${card.id}:incompatible`, advisorInvalidText(invalid)), analystTopic, "INAPLICABLE");
        renderAnalystAdvice();
        renderAnalystDetail();
        persistAnalystChat();
        return true;
      }

      function applyAdvisorActionFlow(card, action, resultPrefix = "") {
        if (!action || action.kind !== "retrain") pushHistory();
        if (action?.kind === "plan" && window.PCFPRO && typeof window.PCFPRO.switchPlan === "function") {
          const name = ["A", "B", "C"][Number(action.value)] || "A";
          recordAdvisorDecision(card, true, `${resultPrefix}Activo el Plan ${name}; esa táctica se usará al jugar.`, false);
          const outcome = executeAdvisorAction(action, { deferCommit: true });
          if (!outcome.ok) {
            addAnalystMessage("assistant", outcome.result, analystTopic, "CAMBIO DE PLAN");
            return;
          }
          addAnalystMessage("assistant", `Plan ${name} activado. Esta es la táctica seleccionada para jugar.`, analystTopic, "PLAN ACTIVO");
          if (commitAppliedTacticalChange() === false) reportTacticalSaveFailure();
          revalidateSavedCards();
          return;
        }
        const outcome = executeAdvisorAction(action);
        if (!outcome.ok) {
          addAnalystMessage("assistant", advisorCopy(`${card.id}:blocked`, outcome.result), analystTopic, "REVISIÓN");
          return;
        }
        const result = ADVISOR_BASIC_TOPICS.has(card.topic)
          ? advisorBasicApplyResult(card, outcome.result) : outcome.result;
        recordAdvisorDecision(card, true, `${resultPrefix}${result}`);
        if (card.topic === "esquemas" && action.kind === "formation") {
          analystPausedTopics.esquemas = true;
          analystPageOffset.esquemas = 0;
          renderAnalystAdvice();
          renderAnalystDetail();
          renderAnalystTopics();
          persistAnalystChat();
        }
        if (commitAppliedTacticalChange() === false) reportTacticalSaveFailure();
        if (outcome.nextTopic) {
          switchAnalystTopic(outcome.nextTopic);
          if (outcome.nextCardId && advisorCardById(outcome.nextCardId)) {
            selectAdvisorCard(outcome.nextCardId);
          }
        }
        /* la aplicación puede invalidar o reactivar otras guardadas
           (el rol o la demarcación de un jugador clave acaba de cambiar). */
        revalidateSavedCards();
      }

      function applyAdvisorCard(id) {
        const card = advisorCardById(id);
        if (!card) return;
        if (advisorApplyBlocked(card)) return;
        applyAdvisorActionFlow(card, card.action);
      }

      /* T6: aplicar una variante de intensidad en lugar de la propuesta
         (spec §07.9). La decisión se registra sobre la tarjeta — la idea
         aplicada es la suya, en la dosis elegida — y el resultado nombra
         la variante para que el chat cuente exactamente qué se aplicó. */
      function applyAdvisorVariant(id, action, stance) {
        const card = advisorCardById(id);
        if (!card || !action) return;
        if (advisorApplyBlocked(card)) return;
        applyAdvisorActionFlow(card, action, `Opción ${String(stance || "").toLowerCase()}: `);
      }

      function dismissAdvisorCard(id) {
        const card = advisorCardById(id);
        if (!card) return;
        pushHistory();
        analystSaved = analystSaved.filter(item => item.id !== id);
        recordAdvisorDecision(card, false);
      }

      function analystOpeningLine(topic = "diagnostico") {
        const context = analystContextData();
        const players = analystPlayers();
        const passer = players.passer, runner = players.runner, shooter = players.shooter;
        const starters = {
          diagnostico: `Veo ${analystFindings().length} avisos. Empezaré por los cambios más sencillos.`,
          ataque: `${passer?.name || "El medio con mejor pase"} puede iniciar; te mostraré cambios sencillos para avanzar.`,
          defensa: `Reviso la presión y el bloque. Solo propondré ajustes básicos.`,
          dual: `Ahora estás viendo ${pitchPhase === "attack" ? "ataque" : pitchPhase === "defense" ? "defensa" : "las dos fases"}. En Dual revisaré si las distancias entre salida y repliegue son razonables.`,
          jugadas: `${passer?.name || "El mejor pasador"}, ${runner?.name || "el mejor desmarcador"} y ${shooter?.name || "el mejor rematador"} dan varias combinaciones. Las nuevas se suman; no borran las anteriores.`,
          roles: `Cruzo los roles actuales con pase, defensa, velocidad y remate. Solo propondré un cambio si el perfil da un motivo para probarlo.`,
          asociaciones: `Busco sociedades entre tus once reales: carriles compartidos, eje de salida y la conexión creador–finalizador.`,
          planes: `A, B y C son tres tácticas guardadas; no tienen una función fija. El plan resaltado es el que se usa al jugar.`,
          esquemas: `Comparo las formaciones con tus jugadores y te enseño primero las que mejor encajan.`,
          rival: "",
          energia: `Reviso energías y responsabilidades: la idea es que el plan aguante los 90 minutos sin regalar el último tramo.`
        };
        const questions = {
          diagnostico: "Elige un aviso para ver el cambio recomendado.",
          ataque: "Elige qué quieres mejorar: salida, bandas o juego interior.",
          defensa: "Elige si prefieres defender más cerca o presionar más arriba.",
          dual: "¿Revisamos primero a los laterales o la distancia entre medios y delanteros?",
          jugadas: "¿Qué tipo de jugada quieres ensayar?",
          roles: "¿Probamos un rol de salida, equilibrio o finalización?",
          asociaciones: "¿Qué sociedad quieres que montemos?",
          planes: "",
          esquemas: "Elige el estilo que prefieres.",
          rival: "",
          energia: "¿Priorizamos frescura final, presión sostenida o reparto?"
        };
        const key = `${topic}:${context.formation}:${context.plan}:${analystChat.length}`;
        const lead = advisorPick(["Te sigo el plan.", "He cruzado el dibujo con los perfiles del once.", "Antes de tocar nada, esta es mi lectura."], key);
        return `${lead} ${starters[topic] || starters.diagnostico} ${questions[topic] || questions.diagnostico}`.trim();
      }

      function openAnalystModal() {
        const person = analystPerson();
        if (!person) return;
        syncAnalystViewportMode();
        analystReturnFocus = doc.getElementById("assistant-card");
        analystSelected = null;
        analystSavedView = false;
        analystVisibleCount = {};
        analystPageOffset = {};
        const name = person.name || "Segundo entrenador";
        const level = analystLevel();
        const modalName = doc.getElementById("analyst-modal-name");
        modalName.textContent = name;
        doc.getElementById("analyst-modal-role").textContent = person.specialty || person.role || "Segundo entrenador";
        doc.getElementById("analyst-modal-level").textContent = `${String(level).replace(".", ",")} / 5`;
        doc.getElementById("analyst-modal-level-fill").style.width = `${level * 20}%`;
        doc.getElementById("analyst-modal-quality").textContent =
          "Propuestas sencillas para ajustar el equipo, el esquema y el plan.";
        const photo = doc.getElementById("analyst-modal-photo");
        const fallback = doc.getElementById("analyst-face-fallback");
        fallback.textContent = name.split(/\s+/).map(part => part[0]).join("").slice(0, 2).toUpperCase();
        fallback.hidden = !!person.photo;
        photo.hidden = !person.photo;
        photo.alt = person.photo ? `Retrato de ${name}` : "";
        photo.onerror = () => { photo.hidden = true; fallback.hidden = false; };
        if (person.photo) photo.src = person.photo;
        else photo.removeAttribute("src");
        analystAvatar = { photo: person.photo || "", initials: fallback.textContent, name: name.toUpperCase() };

        renderAnalystContext();
        refreshAdvisorQueue(analystTopic);
        /* T3: al abrir se reevalúa la carpeta — la incompatibilidad se
           muestra al entrar, nunca se descubre al aplicar. */
        revalidateSavedCards();
        renderAnalystQuestion();
        renderAnalystOptions();
        renderAnalystTopics();
        renderAnalystAdvice();
        renderAnalystDetail();
        renderAnalystChat();
        if (!analystChat.some(item => (item.topic || "diagnostico") === analystTopic)) {
          addAnalystMessage("assistant", analystOpeningLine(analystTopic), analystTopic, "LECTURA INICIAL");
        }
        /* T3 (spec §09 sesión 7): un regreso contextual se anuncia una
           sola vez — la primera tarjeta regresada aún no anunciada de la
           cola viva; nunca por tanda, para que no se convierta en spam. */
        const returningCard = (analystPending[analystTopic] || []).find(item => item.returning && !item.returnAnnounced);
        if (returningCard) {
          returningCard.returnAnnounced = true;
          addAnalystMessage("assistant", `«${returningCard.title}» vuelve a la mesa: ${returningCard.returnCause}. Revísala con los datos de hoy si quieres.`, analystTopic, "VUELVE CON CONTEXTO NUEVO");
        }
        updateAnalystStepCount();
        persistAnalystChat();
        openModal("modal-analyst");
        doc.getElementById("analyst-dialog").focus();
      }

      function analystPoint(player, advance, laneY) {
        const pos = getActivePos(player);
        return {
          x: Math.max(8, Math.min(95, Math.max(pos.x + advance, advance > 0 ? 55 : pos.x))),
          y: Math.max(8, Math.min(92, laneY == null ? pos.y : laneY))
        };
      }

      function analystMove(type, from, to, point, shot) {
        const origin = getActivePos(from);
        return {
          type,
          source: "analyst",
          fromId: from.id,
          toId: to ? to.id : null,
          ex: Math.round(point.x),
          ey: Math.round(point.y),
          elbowX: Math.round(origin.x + (point.x - origin.x) * .58),
          elbowY: Math.round(origin.y + (point.y - origin.y) * .28),
          shotX: shot ? 97 : null,
          shotY: shot ? Math.max(34, Math.min(66, 50 + (point.y - 50) * .32)) : null
        };
      }

      function makeAnalystPlan(intent, laneOverride, mentionedIds = []) {
        const context = analystContextData();
        const profiles = analystPlayers();
        const { xi } = profiles;
        const mentioned = mentionedIds.map(id => xi.find(player => player.id === id)).filter(Boolean);
        const passer = mentioned.find(player => player.dem === "MED" && player.id !== profiles.passer?.id)
          || mentioned.find(player => player.dem === "MED")
          || mentioned.find(player => player.dem === "DEF")
          || profiles.passer;
        const runner = mentioned.find(player => player.id !== passer.id && player.dem !== "POR") || profiles.runner;
        const shooter = [...mentioned].reverse().find(player => player.dem === "DEL") || profiles.shooter;
        const presser = mentioned.find(player => player.dem === "DEF" || player.dem === "MED") || profiles.presser;
        const receiver = mentioned.find(player => player.id !== passer.id && player.dem === "MED") || profiles.receiver;
        const overlap = mentioned.find(player => (!runner || player.id !== runner.id) && player.dem === "DEF") || profiles.overlap;
        if (!xi.length || !passer || !runner || !shooter) return null;
        /* Tope de pasos por nivel efectivo del área de la jugada (T2 §3.1):
           la presión se construye con más detalle si la defensiva está
           cubierta, el ataque si lo está la ofensiva. El viejo +1 global
           del analista queda absorbido aquí — la especialización es real
           y el bonus deja de ser universal. */
        const level = analystLevel();
        const effLevel = Math.min(5, level + (analystCoverage()[advisorIntentArea(intent)] ? 1 : 0));
        const cap = effLevel >= 4 ? 5 : effLevel >= 2 ? 4 : 3;
        const enabledLanes = attackLanes.map((enabled, index) => enabled ? index : -1).filter(index => index >= 0);
        let laneIndex = laneOverride == null
          ? (enabledLanes.find(index => index !== 1) ?? enabledLanes[0] ?? 2)
          : laneOverride;
        if (laneIndex === 1 && intent.includes("band")) laneIndex = enabledLanes.find(index => index !== 1) ?? 0;
        const laneY = laneIndex === 0 ? 28 : laneIndex === 2 ? 72 : 50;
        const laneName = laneIndex === 0 ? "izquierda" : laneIndex === 2 ? "derecha" : "centro";
        const moves = [];
        const pressing = intent === "press" || intent === "press-band";
        const wingPool = xi.filter(player => (player.dem === "MED" || player.dem === "DEL") && player.id !== passer.id);
        const winger = mentioned.find(player => (player.dem === "MED" || player.dem === "DEL") && player.id !== passer.id)
          || (wingPool.length ? wingPool : xi)
          .sort((a, b) => {
            const aY = getActivePos(a).y, bY = getActivePos(b).y;
            return ((Number(b.ve) || 0) + (Number(b.rg) || 0) * .35 - Math.abs(bY - laneY) * .18)
              - ((Number(a.ve) || 0) + (Number(a.rg) || 0) * .35 - Math.abs(aY - laneY) * .18);
          })[0] || runner;
        const overlapPlayer = overlap || receiver || runner;
        const pressurePoint = {
          x: Math.max(55, Math.min(82, pressHeight + 10)),
          y: laneY
        };
        if (pressing) moves.push(analystMove("press", presser || passer, null, pressurePoint, false));

        if (intent === "trap") {
          const trappers = mentioned.length >= 2 ? mentioned.slice(0, 3)
            : [presser, overlap, receiver].filter(Boolean);
          const trapLane = laneIndex === 1 ? (enabledLanes.find(index => index !== 1) ?? 0) : laneIndex;
          const trapY = trapLane === 0 ? 30 : 70;
          const funnel = { x: Math.max(56, Math.min(80, pressHeight + 14)), y: trapY };
          moves.push(analystMove("press", trappers[0], null, funnel, false));
          if (trappers[1]) moves.push(analystMove("run", trappers[1], null, analystPoint(trappers[1], 14, trapY + (trapY > 50 ? -14 : 14)), false));
          if (trappers[2] || receiver) moves.push(analystMove("run", trappers[2] || receiver, null, analystPoint(trappers[2] || receiver, 8, 50), false));
        } else if (intent === "overlap") {
          const holder = winger || runner;
          const back = overlap || presser || passer;
          const holderPoint = analystPoint(holder, 6, laneY);
          const overlapPoint = analystPoint(back, 26, laneY);
          const strikerPoint = analystPoint(shooter, 8, 50);
          moves.push(analystMove("pass", passer, holder, holderPoint, false));
          moves.push(analystMove("run", back, null, overlapPoint, false));
          moves.push(analystMove("pass", holder, shooter, strikerPoint, false));
          moves.push(analystMove("shot", shooter, null, analystPoint(shooter, 0, 50), true));
        } else if (intent === "overload") {
          const side = laneIndex === 0 ? -1 : laneIndex === 2 ? 1 : 0;
          const core = mentioned.length >= 2 ? mentioned.slice(0, 3) : [passer, winger, runner];
          core.forEach((actor, index) => {
            const target = analystPoint(actor, 10 + index * 4, laneY + (index % 2 === 0 ? 0 : -8 * (side || 1)));
            moves.push(index === 0 && actor.id === passer.id
              ? analystMove("pass", passer, core[1] || actor, analystPoint(core[1] || actor, 10, laneY), false)
              : analystMove("run", actor, null, target, false));
          });
          moves.push(analystMove("pass", passer, shooter, analystPoint(shooter, 8, 50), false));
          moves.push(analystMove("shot", shooter, null, analystPoint(shooter, 0, 50), true));
        } else if (intent === "link") {
          const a = mentioned[0] || passer;
          const b = mentioned[1] || receiver || runner;
          const midPoint = analystPoint(a, 12, laneY);
          const backPoint = analystPoint(b, 16, 50);
          moves.push(analystMove("pass", a, b, midPoint, false));
          moves.push(analystMove("run", b, null, analystPoint(b, 18, laneY), false));
          moves.push(analystMove("pass", b, shooter, analystPoint(shooter, 10, 50), false));
          moves.push(analystMove("shot", shooter, null, analystPoint(shooter, 0, 50), true));
        } else if (intent === "exit") {
          const back = mentioned.find(player => player.dem === "DEF") || overlap || passer;
          const holder = mentioned.find(player => player.dem === "MED") || receiver || runner;
          const holderPoint = analystPoint(holder, 14, laneY);
          moves.push(analystMove("pass", back, holder, holderPoint, false));
          moves.push(analystMove("run", runner, null, analystPoint(runner, 20, laneY), false));
          moves.push(analystMove("pass", holder, shooter, analystPoint(shooter, 10, laneY === 50 ? 50 : laneY), false));
          moves.push(analystMove("shot", shooter, null, analystPoint(shooter, 0, 50), true));
        } else if (intent === "cross") {
          const crosser = winger || overlap || runner;
          const crossPoint = analystPoint(crosser, 18, laneY);
          moves.push(analystMove("run", crosser, null, crossPoint, false));
          moves.push(analystMove("pass", passer, crosser, crossPoint, false));
          moves.push(analystMove("pass", crosser, shooter, { x: 90, y: 50 }, false));
          moves.push(analystMove("shot", shooter, null, { x: 90, y: 50 }, true));
        } else if (intent === "band" || intent === "press-band") {
          const wingerPoint = analystPoint(winger, 12, laneY);
          const overlapPoint = analystPoint(overlapPlayer, 20, laneY);
          const strikerPoint = analystPoint(shooter, 8, laneY);
          moves.push(analystMove("pass", passer, winger, wingerPoint, false));
          moves.push(analystMove("run", overlapPlayer, null, overlapPoint, false));
          moves.push(analystMove("pass", winger, shooter, strikerPoint, false));
          moves.push(analystMove("shot", shooter, null, analystPoint(shooter, 0, laneY), true));
        } else if (intent === "counter") {
          const runnerPoint = analystPoint(runner, teamTransition === "Pausa y Control" ? 12 : 24, laneY);
          const supportPoint = analystPoint(overlapPlayer, 16, laneY);
          moves.push(analystMove("run", runner, null, runnerPoint, false));
          moves.push(analystMove("pass", passer, runner, runnerPoint, false));
          moves.push(analystMove("run", receiver || overlapPlayer, null, supportPoint, false));
          moves.push(analystMove("shot", shooter, null, analystPoint(shooter, 0, laneY), true));
        } else if (intent === "finish") {
          const strikerPoint = analystPoint(shooter, 9, laneY);
          moves.push(analystMove("run", runner, null, analystPoint(runner, 16, laneY), false));
          moves.push(analystMove("pass", passer, shooter, strikerPoint, false));
          moves.push(analystMove("shot", shooter, null, analystPoint(shooter, 0, laneY), true));
        } else {
          const link = receiver || runner;
          const linkPoint = analystPoint(link, teamBuild === 3 ? 22 : 10, laneIndex === 1 ? 50 : laneY);
          const runnerPoint = analystPoint(runner, 18, laneY);
          const strikerPoint = analystPoint(shooter, 8, laneY);
          moves.push(analystMove("pass", passer, link, linkPoint, false));
          moves.push(analystMove("run", runner, null, runnerPoint, false));
          moves.push(analystMove("pass", link, shooter, strikerPoint, false));
          moves.push(analystMove("shot", shooter, null, analystPoint(shooter, 0, laneY), true));
        }

        const shot = moves[moves.length - 1];
        const selectedMoves = moves.length > cap ? [...moves.slice(0, cap - 1), shot] : moves;
        const formation = context.formation;
        const key = `${intent}:${formation}:${laneName}:${passer.id}:${runner.id}:${shooter.id}:${playSteps.length}`;
        const fact = pressing
          ? `${presser.name} activa la zona de ${laneName}; tras recuperar, la transición ${teamTransition} debe encontrar a ${runner.name} y a ${shooter.name}.`
          : intent === "band"
            ? `${passer.name} (PAS ${Math.round(Number(passer.pa) || 0)}) abre a ${winger.name} (VEL ${Math.round(Number(winger.ve) || 0)}) por ${laneName}, con ${shooter.name} (REM ${Math.round(Number(shooter.rm) || 0)}) como destino final.`
            : intent === "counter"
              ? `Con ${teamTransition.toLowerCase()}, ${runner.name} rompe primero, ${passer.name} entrega el pase y ${shooter.name} llega a finalizar.`
              : intent === "finish"
                ? `${runner.name} fija la última línea para liberar a ${shooter.name}; ${passer.name} tiene el pase de entrada.`
                : `${passer.name} inicia con ${["", "construcción asociativa", "construcción mixta", "salida directa"][teamBuild]}, ${runner.name} ataca el intervalo y ${shooter.name} termina la secuencia.`;
        let reply = advisorCopy(key, `${fact} He añadido ${selectedMoves.length} acciones a la pizarra.`);
        if (level <= 1) reply += " Empiezo con una secuencia corta; al subir de nivel ampliaré apoyos y variantes.";
        else if (level >= 4) reply += " Por mi nivel puedo encadenar apoyos y una segunda solución si se cierra la primera.";
        reply += " Puedes añadir más órdenes y simular todos los pasos acumulados.";
        return { steps: selectedMoves, reply, laneName, pressing };
      }

      function setPlaysPanelActive() {
        const tab = doc.querySelector('#cmd-tabs .ctab[data-tab="plays"]');
        if (tab && !tab.classList.contains("active")) tab.click();
        if (activeTool !== "run" && activeTool !== "pass") {
          activeTool = "pass";
          doc.querySelectorAll("#tool-group .tool-btn").forEach(button => {
            button.classList.toggle("active", button.dataset.tool === activeTool);
          });
        }
        pendingFromPlayer = null;
        tempEndPoint = null;
      }

      doc.getElementById("assistant-card").addEventListener("click", openAnalystModal);
      doc.getElementById("assistant-card").addEventListener("keydown", event => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          openAnalystModal();
        }
      });
      doc.getElementById("analyst-position-training").addEventListener("click", () => {
        openTrainingModal(selectedPlayerId);
      });
      doc.getElementById("btn-position-training").addEventListener("click", () => {
        openTrainingModal(selectedPlayerId);
      });
      doc.querySelectorAll("[data-advisor-topic]").forEach(button => {
        button.addEventListener("click", () => switchAnalystTopic(button.dataset.advisorTopic));
        button.addEventListener("keydown", event => {
          if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
          event.preventDefault();
          const tabs = [...doc.querySelectorAll("#analyst-topic-nav [data-advisor-topic]:not([hidden])")];
          const index = tabs.indexOf(button);
          const direction = event.key === "ArrowRight" ? 1 : -1;
          const next = tabs[(index + direction + tabs.length) % tabs.length];
          if (!next) return;
          switchAnalystTopic(next.dataset.advisorTopic);
          next.focus();
        });
      });
      doc.getElementById("analyst-more").addEventListener("click", () => {
        const topic = analystTopic;
        if (topic === "esquemas" && analystPausedTopics.esquemas) {
          analystPausedTopics.esquemas = false;
          analystPageOffset.esquemas = 0;
          refreshAdvisorQueue(topic);
          renderAnalystAdvice();
          persistAnalystChat();
          return;
        }
        if (ADVISOR_BASIC_TOPICS.has(topic)) {
          const nextOffset = (Number(analystPageOffset[topic]) || 0) + advisorDisplayBatchSize(topic);
          analystPageOffset[topic] = nextOffset;
          ensureAdvisorQueue(topic, nextOffset + advisorDisplayBatchSize(topic));
        } else {
          const nextLimit = advisorVisibleLimit(topic) + advisorDisplayBatchSize(topic);
          analystVisibleCount[topic] = nextLimit;
          ensureAdvisorQueue(topic, nextLimit);
        }
        renderAnalystAdvice();
        persistAnalystChat();
      });
      doc.getElementById("analyst-saved").addEventListener("click", () => {
        analystSavedView = !analystSavedView;
        analystSelected = null;
        /* T3: entrar en la carpeta reevalúa cada guardada contra el
           contexto vivo — la incompatible se muestra con su motivo. */
        if (analystSavedView) revalidateSavedCards();
        renderAnalystOptions();
        renderAnalystAdvice();
        renderAnalystDetail();
        updateAnalystStepCount();
      });
      doc.getElementById("analyst-simulate").addEventListener("click", () => {
        if (!playSteps.length) return;
        closeModal("modal-analyst", runSimulation);
      });
      addDocListener("keydown", event => {
        const modal = [...doc.querySelectorAll(".modal-bg.open")].pop();
        if (!modal) return;
        if (event.key === "Escape") {
          closeModal(modal.id);
          return;
        }
        if (event.key === "Tab") {
          const focusable = [...modal.querySelectorAll('button:not(:disabled), input:not(:disabled), [tabindex="0"]')]
            .filter(element => element.getClientRects().length);
          if (!focusable.length) return;
          const first = focusable[0], last = focusable[focusable.length - 1];
          if (event.shiftKey && doc.activeElement === first) {
            event.preventDefault();
            last.focus();
          } else if (!event.shiftKey && doc.activeElement === last) {
            event.preventDefault();
            first.focus();
          }
        }
      });

      doc.querySelectorAll("[data-close]").forEach(btn => {
        btn.addEventListener("click", () => closeModal(btn.dataset.close));
      });
      doc.querySelectorAll(".modal-bg").forEach(bg => {
        bg.addEventListener("click", (e) => { if (e.target === bg) closeModal(bg.id); });
        bg.addEventListener("animationend", event => {
          if (event.target !== bg || event.animationName !== "tacpro-sweep") return;
          if (bg.classList.contains("is-entering")) bg.classList.remove("is-entering");
          if (bg.classList.contains("is-leaving")) finishModalClose(bg);
        });
      });

      function renderPredefModal() {
        const menu = doc.getElementById("predef-menu");
        menu.innerHTML = "";
        tacticsCatalog.forEach(t => {
          const btn = document.createElement("button");
          btn.className = "predef-btn" + (t.id === selectedPredefId ? " active" : "");
          btn.innerHTML = `<div><strong style="font-size:12px;">${t.name}</strong><div style="font-size:10px; color:var(--text-muted);">${t.sub}</div></div><span style="font-size:9.5px; color:var(--cyan); font-weight:800;">${t.badge}</span>`;
          btn.addEventListener("click", () => { selectedPredefId = t.id; renderPredefModal(); });
          menu.appendChild(btn);
        });

        const cur = tacticsCatalog.find(t => t.id === selectedPredefId) || tacticsCatalog[0];
        doc.getElementById("pd-title").textContent = cur.name;
        doc.getElementById("pd-desc").textContent = cur.desc;
        doc.getElementById("pd-str").textContent = cur.str;
        doc.getElementById("pd-risk").textContent = cur.risk;
        doc.getElementById("pd-prof").textContent = cur.prof;
        doc.getElementById("pd-when").textContent = cur.when;

        const mini = doc.getElementById("predef-mini");
        mini.innerHTML = "";
        const xi = starters();
        cur.coords[0].forEach((val, idx) => {
          if (idx % 2 === 1) return;
          const pIdx = idx / 2;
          const x = val;
          const y = cur.coords[0][idx + 1];
          const dot = document.createElement("div");
          dot.className = "mini-dot";
          dot.style.left = x + "%";
          dot.style.top = y + "%";
          dot.textContent = xi[pIdx] ? xi[pIdx].num : pIdx + 1;
          mini.appendChild(dot);
        });
      }

      doc.getElementById("btn-open-predef").addEventListener("click", () => {
        renderPredefModal();
        openModal("modal-predef");
      });

      function applyPredefinedPreset(cur, historyAlreadyPushed = false) {
        if (!cur) return false;
        selectedPredefId = cur.id;
        if (window.PCFPRO && window.PCFPRO.managerReady
          && typeof window.PCFPRO.onApplyPredefined === "function") {
          return window.PCFPRO.onApplyPredefined(cur.id, cur.coords[0], cur.name) === true;
        }
        if (!historyAlreadyPushed) pushHistory();
        if (window.PCFPRO && window.PCFPRO.managerReady) window.PCFPRO.state._formationDirty = true;
        stopSim();
        const xi = starters();
        for (let i = 0; i < xi.length; i++) {
          const x = cur.coords[0][i * 2];
          const y = cur.coords[0][i * 2 + 1];
          if (x != null && y != null) {
            xi[i].offX = x;
            xi[i].offY = y;
            xi[i].baseDefX = Math.max(6, Math.round(x * 0.72));
            xi[i].defY = y;
          }
        }
        const clubName = window.PCFPRO && window.PCFPRO.managerReady ? window.PCFPRO.state.homeName : "R. Oviedo";
        doc.getElementById("lbl-system-name").textContent = `Sistema: ${cur.name} · ${clubName}`;
        updateKPIs();
        renderSquad();
        syncPlayerPanel();
        renderPlaysList();
        renderPitch();
        return true;
      }

      doc.getElementById("btn-apply-predef").addEventListener("click", () => {
        const cur = tacticsCatalog.find(t => t.id === selectedPredefId) || tacticsCatalog[0];
        if (applyPredefinedPreset(cur)) {
          closeModal("modal-predef");
          return;
        }
        doc.getElementById("status-bar-txt").textContent = "No se pudo aplicar el sistema al plan activo.";
      });

      // SAVED TACTICS — multihueco estilo PCF: 8 huecos numerados que
      // viajan dentro del save (sus jugadas y roles apuntan a jugadores
      // reales de esta plantilla; una biblioteca global referenciaría
      // ids de otra carrera).
      const STORAGE_KEY = "pcf7_pro_saved_slots_v2";
      const TAC_SLOTS = 8;
      let savedSlots = [];
      let selTacIdx = 0;
      let confirmCb = null;

      /* Mini-modal de confirmación: borrado y sobrescritura de huecos
         preguntan antes de actuar (el borrado antes era inmediato). */
      function askConfirm(title, text, yesLabel, cb) {
        doc.getElementById("modal-confirm-title").textContent = title;
        doc.getElementById("modal-confirm-text").textContent = text;
        doc.getElementById("btn-confirm-yes").textContent = yesLabel;
        confirmCb = cb;
        openModal("modal-confirm");
      }
      doc.getElementById("btn-confirm-yes").addEventListener("click", () => {
        const cb = confirmCb; confirmCb = null;
        closeModal("modal-confirm");
        if (cb) cb();
      });
      doc.getElementById("btn-confirm-no").addEventListener("click", () => {
        confirmCb = null;
        closeModal("modal-confirm");
      });

      function loadSlotsFromStorage() {
        if (window.PCFPRO && window.PCFPRO.managerReady) {
          savedSlots = Array.isArray(window.PCFPRO.state.schemes)
            ? window.PCFPRO.state.schemes.map((scheme, index) => ({ ...scheme, id: scheme.id || `scheme_${index}` }))
            : [];
          return;
        }
        try {
          const raw = localStorage.getItem(STORAGE_KEY);
          if (raw) { savedSlots = JSON.parse(raw); return; }
        } catch (e) {}
        savedSlots = [];
      }

      function saveSlotsToStorage() {
        if (window.PCFPRO && window.PCFPRO.managerReady) {
          window.PCFPRO.state.schemes = savedSlots.slice(0, 8);
          if (typeof window.PCFPRO.onStateChange === "function") window.PCFPRO.onStateChange();
          return;
        }
        try { localStorage.setItem(STORAGE_KEY, JSON.stringify(savedSlots)); } catch (e) {}
      }

      function renderSavedModal() {
        loadSlotsFromStorage();
        const list = doc.getElementById("saved-slots-list");
        list.innerHTML = "";
        if (selTacIdx >= TAC_SLOTS) selTacIdx = 0;
        for (let i = 0; i < TAC_SLOTS; i++) {
          const s = savedSlots[i] || null;
          const row = document.createElement("button");
          row.type = "button";
          row.className = "tslot" + (i === selTacIdx ? " active" : "") + (s ? "" : " is-empty");
          const num = document.createElement("span");
          num.className = "tslot-num";
          num.textContent = i + 1;
          const txt = document.createElement("span");
          txt.className = "tslot-txt";
          if (s) {
            const name = document.createElement("span");
            name.className = "tslot-name";
            name.textContent = s.name || "Táctica";
            const detail = document.createElement("span");
            detail.className = "tslot-meta";
            const steps = (s.playSteps || []).length;
            detail.textContent = [s.formation, s.date || "Grabada", steps ? `${steps} pasos` : null].filter(Boolean).join(" · ");
            txt.append(name, detail);
          } else {
            const free = document.createElement("span");
            free.className = "tslot-free";
            free.textContent = "HUECO LIBRE";
            txt.appendChild(free);
          }
          row.append(num, txt);
          row.addEventListener("click", () => {
            selTacIdx = i;
            renderSavedModal();
          });
          list.appendChild(row);
        }
        const sel = savedSlots[selTacIdx] || null;
        doc.getElementById("btn-load-slot").disabled = !sel;
        doc.getElementById("btn-del-slot").disabled = !sel;
        const saveBtn = doc.getElementById("btn-save-slot");
        saveBtn.disabled = !sel && savedSlots.length >= TAC_SLOTS;
        saveBtn.textContent = "Grabar aquí";
      }

      doc.getElementById("btn-open-saved").addEventListener("click", () => {
        renderSavedModal();
        openModal("modal-saved");
      });

      function commitSlotSave() {
        const sel = savedSlots[selTacIdx] || null;
        const name = doc.getElementById("inp-slot-name").value.trim() || `Táctica ${selTacIdx + 1}`;
        if (window.PCFPRO && window.PCFPRO.managerReady) window.PCFPRO.snapshot();
        const currentSlot = window.PCFPRO && window.PCFPRO.managerReady
          ? window.PCFPRO.state.slots[window.PCFPRO.state.activeSlot]
          : null;
        const boardSlot = window.PCFPRO && window.PCFPRO.managerReady
          ? window.PCFPRO.state.boardSlots[window.PCFPRO.state.activeSlot]
          : null;
        const slot = {
          id: "slot_" + Date.now(),
          name,
          date: new Date().toLocaleDateString("es-ES"),
          formation: currentSlot ? currentSlot.formation : selectedPredefId,
          pressureLineX: currentSlot ? currentSlot.pressureLineX : pressHeight / 100,
          attackLanes: currentSlot ? JSON.parse(JSON.stringify(currentSlot.attackLanes)) : attackLanes.slice(),
          attackPos: currentSlot ? JSON.parse(JSON.stringify(currentSlot.attackPos)) : [],
          defensePos: currentSlot ? JSON.parse(JSON.stringify(currentSlot.defensePos)) : [],
          arrows: currentSlot ? JSON.parse(JSON.stringify(currentSlot.arrows)) : [],
          boardSlot: boardSlot ? JSON.parse(JSON.stringify(boardSlot)) : null,
          playSteps: JSON.parse(JSON.stringify(playSteps)),
          trapZones: JSON.parse(JSON.stringify(trapZones))
        };
        if (sel) savedSlots[selTacIdx] = slot; else savedSlots.splice(Math.min(selTacIdx, savedSlots.length), 0, slot);
        saveSlotsToStorage();
        renderSavedModal();
      }

      doc.getElementById("btn-save-slot").addEventListener("click", () => {
        loadSlotsFromStorage();
        const sel = savedSlots[selTacIdx] || null;
        if (!sel && savedSlots.length >= TAC_SLOTS) {
          doc.getElementById("status-bar-txt").textContent = "Ya hay ocho huecos ocupados; elimina uno antes de grabar otro.";
          return;
        }
        if (sel) {
          askConfirm("Sobrescribir táctica",
            `¿Sobrescribir «${sel.name || "Táctica"}» en el hueco ${selTacIdx + 1}?`,
            "Sobrescribir", commitSlotSave);
          return;
        }
        commitSlotSave();
      });

      doc.getElementById("btn-load-slot").addEventListener("click", () => {
        const slot = savedSlots[selTacIdx];
        if (!slot) return;
        if (window.PCFPRO && window.PCFPRO.managerReady && Array.isArray(slot.attackPos) && slot.attackPos.length >= 11) {
          const idx = window.PCFPRO.state.activeSlot;
          window.PCFPRO.state.slots[idx] = {
            ...window.PCFPRO.state.slots[idx],
            formation: slot.formation || window.PCFPRO.state.slots[idx].formation,
            pressureLineX: slot.pressureLineX,
            attackLanes: JSON.parse(JSON.stringify(slot.attackLanes || [true, true, true])),
            attackPos: JSON.parse(JSON.stringify(slot.attackPos)),
            defensePos: JSON.parse(JSON.stringify(slot.defensePos || [])),
            arrows: JSON.parse(JSON.stringify(slot.arrows || []))
          };
          if (slot.boardSlot) window.PCFPRO.state.boardSlots[idx] = JSON.parse(JSON.stringify(slot.boardSlot));
          window.PCFPRO.applyManagerSeed();
          closeModal("modal-saved");
          return;
        }
        pushHistory();
        stopSim();
        slot.data.forEach((item, idx) => { if (squad[idx]) Object.assign(squad[idx], item); });
        playSteps = JSON.parse(JSON.stringify(slot.playSteps || []));
        trapZones = JSON.parse(JSON.stringify(slot.trapZones || []));
        updateKPIs();
        renderSquad();
        syncPlayerPanel();
        updateGuideText();
        renderPlaysList();
        renderPitch();
        closeModal("modal-saved");
      });

      doc.getElementById("btn-del-slot").addEventListener("click", () => {
        loadSlotsFromStorage();
        const sel = savedSlots[selTacIdx];
        if (!sel) return;
        askConfirm("Borrar táctica",
          `¿Borrar «${sel.name || "Táctica"}» del hueco ${selTacIdx + 1}? Esta acción no se puede deshacer.`,
          "Borrar", () => {
            savedSlots.splice(selTacIdx, 1);
            if (selTacIdx >= savedSlots.length) selTacIdx = Math.max(0, savedSlots.length - 1);
            saveSlotsToStorage();
            renderSavedModal();
          });
      });

      doc.querySelectorAll("#lane-grid .tog-pill").forEach(button => {
        button.addEventListener("click", () => {
          const lane = Number(button.dataset.lane);
          if (!Number.isInteger(lane) || lane < 0 || lane > 2) return;
          attackLanes[lane] = !attackLanes[lane];
          button.classList.toggle("active", attackLanes[lane]);
          const names = attackLanes.map((on, i) => on ? ["Izquierda", "Centro", "Derecha"][i] : null).filter(Boolean);
          doc.getElementById("v-lanes").textContent = names.length === 3 ? "Todas las zonas" : names.length ? names.join(" · ") : "Sin preferencia";
          renderPitch();
        });
      });

      if (hostEl && typeof ResizeObserver !== 'undefined') { hostObserver = new ResizeObserver(() => renderPitch()); hostObserver.observe(hostEl); }
      else window.addEventListener("resize", renderPitch, { signal: unbind.signal });

      // INIT
      updateKPIs();
      updatePressureUI();
      updateGuideText();
      renderSquad();
      syncPlayerPanel();
      renderPlaysList();
      renderPitch();

      const bounded = (value, min, max) => Math.max(min, Math.min(max, Number(value) || 0));
      const clone = value => JSON.parse(JSON.stringify(value));
      const demFromGroup = group => ({ GK: "POR", DF: "DEF", MF: "MED", FW: "DEL" }[group] || "MED");
      const roleForDem = dem => ({ POR: "POR", DEF: "MAR", MED: "ORG", DEL: "OBJ" }[dem] || "ORG");
      const pageSlotSnapshot = formation => ({
        formation,
        attackPos: starters().slice(0, 11).map(p => ({ x: bounded(getOffPos(p).x / 100, .03, .97), y: bounded(getOffPos(p).y / 100, .05, .95) })),
        defensePos: starters().slice(0, 11).map(p => ({ x: bounded(getDefPos(p).x / 100, .03, .97), y: bounded(getDefPos(p).y / 100, .05, .95) })),
        pressureLineX: bounded(pressHeight / 100, .24, .72),
        attackLanes: attackLanes.slice(0, 3),
        arrows: []
      });
      const managerState = {
        mode: "board",
        phase: pitchPhase,
        tool: activeTool,
        activeSlot: 0,
        assistant: null,
        selectedPlayerId,
        players: squad,
        slots: [
          pageSlotSnapshot("4-4-2"),
          pageSlotSnapshot("4-2-3-1"),
          pageSlotSnapshot("4-3-3")
        ],
        boardSlots: [],
        schemes: [],
        takers: {},
        homeName: "Equipo",
        homeShort: "EQUIPO",
        awayName: "Rival",
        awayShort: "RIVAL"
      };
      let managerReady = false;
      Object.defineProperty(managerState, "players", {
        enumerable: true,
        get: () => squad,
        set: players => {
          if (!Array.isArray(players)) return;
          const previous = new Map(squad.map(p => [Number(p.id), p]));
          squad = players.map((player, index) => {
            const old = previous.get(Number(player.id)) || {};
            const dem = demFromGroup(player.posGroup);
            const role = PRO_ROLES[player.role] ? player.role : roleForDem(dem);
            const med = bounded(player.baseOvr, 40, 99) || old.me || 65;
            const stats = player.stats || {};
            return {
              ...old,
              ...player,
              id: Number(player.id),
              num: Number(player.num) || index + 1,
              name: String(player.name || `#${player.num || index + 1}`),
              flag: String(player.flag || ""),
              photo: typeof player.photo === "string" ? player.photo : null,
              dem,
              role,
              roleName: PRO_ROLES[role].name,
              me: med,
              ve: bounded(stats.VEL, 1, 99) || med,
              re: bounded(stats.RES, 1, 99) || med,
              de: bounded(stats.DEF, 1, 99) || med,
              pa: bounded(stats.PAS, 1, 99) || med,
              rg: bounded(stats.REG, 1, 99) || med,
              rm: bounded(stats.REM, 1, 99) || med,
              ca: bounded(stats.REG, 1, 99) || med,
              en: bounded(player.energy, 1, 100) || 85,
              age: Number(player.age) > 0 ? bounded(player.age, 1, 60) : 0,
              mo: bounded(player.moral, 1, 100) || 85,
              calif: Math.round(med) / 10,
              bench: index >= 11,
              duty: old.duty || "Equilibrado",
              support: old.support || "Relevo Natural",
              offW: old.offW || (dem === "POR" ? 12 : 22),
              offH: old.offH || 24,
              defW: old.defW || (dem === "POR" ? 12 : 22),
              defH: old.defH || 24
            };
          });
          managerReady = true;
        }
      });

      const opponentPlayers = [];
      const formMap = Object.fromEntries(tacticsCatalog.map(item => [item.id, item.coords]));
      const pcFPro = {
        state: managerState,
        opponentPlayers,
        ROLES: PRO_ROLES,
        FORMATIONS: formMap,
        get managerReady() { return managerReady; },
        applyManagerSeed() {
          if (!managerReady || !Array.isArray(managerState.slots) || managerState.slots.length < 3) return false;
          const slotIndex = bounded(managerState.activeSlot, 0, 2);
          managerState.activeSlot = slotIndex;
          const slot = managerState.slots[slotIndex];
          const board = managerState.boardSlots[slotIndex] || {};
          const opponentName = managerState.awayName || "";
          analystChat = Array.isArray(board.analystChat)
            ? board.analystChat.filter(item => item
              && (item.role === "assistant" || item.role === "user")
              && typeof item.text === "string"
              && ADVISOR_BASIC_TOPICS.has(item.topic || "diagnostico")
              && !advisorMessageMentionsOpponent(item.text, opponentName)
              && !(item.role === "assistant" && (
                /^Aquí tienes (?:otra idea sencilla|\d+ ideas sencillas más)\.$/.test(item.text)
                || /^Te abro (?:una propuesta más|\d+ propuestas más) de .+ — elige la que mejor te encaje\.$/.test(item.text)
              ))).slice(-36)
            : [];
          board.analystChat = clone(analystChat);
          /* Estados de propuesta (T3): el mapa es la fuente de verdad.
             Migración legado pre-T3 (docs/TACTICA-ESTADOS.md §6): las ids
             del viejo analystSeen se importan como descartadas con
             sig null — bloqueo heredado permanente, porque no sabemos en
             qué contexto se decidieron y así se conserva exactamente el
             comportamiento que el usuario vivía. */
          analystCardState = {};
          if (board.analystCardState && typeof board.analystCardState === "object" && !Array.isArray(board.analystCardState)) {
            Object.entries(board.analystCardState).slice(-2000).forEach(([id, entry]) => {
              if (!entry || typeof entry.state !== "string") return;
              analystCardState[id] = {
                state: entry.state,
                seq: Number(entry.seq) || 0,
                ...(entry.sig && typeof entry.sig === "object" ? { sig: entry.sig } : {}),
                ...(typeof entry.reason === "string" ? { reason: entry.reason } : {}),
                ...(entry.legacy ? { legacy: true } : {})
              };
            });
          } else if (Array.isArray(board.analystSeen)) {
            board.analystSeen.filter(id => typeof id === "string").slice(-2000).forEach(id => {
              analystCardState[id] = { state: "descartada", sig: null, legacy: true, seq: 0 };
            });
          }
          analystStateSeq = Object.values(analystCardState).reduce((max, entry) => Math.max(max, Number(entry.seq) || 0), analystStateSeq);
          analystPending = board.analystPending && typeof board.analystPending === "object" && !Array.isArray(board.analystPending)
            ? clone(board.analystPending) : {};
          analystVisibleCount = {};
          analystPageOffset = {};
          analystPausedTopics = board.analystPausedTopics && typeof board.analystPausedTopics === "object"
            && !Array.isArray(board.analystPausedTopics)
            ? { esquemas: board.analystPausedTopics.esquemas === true } : {};
          analystSaved = Array.isArray(board.analystSaved)
            ? board.analystSaved.filter(item => item && typeof item.id === "string" && typeof item.title === "string"
              && typeof item.body === "string" && item.action && typeof item.action.kind === "string").slice(0, 24)
            : [];
          analystQuery = board.analystQuery && typeof board.analystQuery === "object" && !Array.isArray(board.analystQuery)
            ? clone(board.analystQuery) : {};
          analystSelected = null;
          analystSavedView = false;
          advisorPreview = null;
          ADVISOR_TOPICS.forEach(topic => {
            if (!Array.isArray(analystPending[topic.id])) analystPending[topic.id] = [];
            analystPending[topic.id] = analystPending[topic.id]
              .filter(item => item && typeof item.id === "string" && typeof item.title === "string"
                && typeof item.body === "string" && item.action && typeof item.action.kind === "string")
              .slice(0, 24);
          });
          analystTopic = ADVISOR_BASIC_TOPICS.has(board.analystTopic) ? board.analystTopic : "diagnostico";
          teamTempo = board.teamTempo == null ? 3 : bounded(board.teamTempo, 1, 4);
          teamWidth = board.teamWidth == null ? 2 : bounded(board.teamWidth, 1, 3);
          teamPressInt = board.teamPressInt == null ? 3 : bounded(board.teamPressInt, 1, 3);
          teamBuild = board.teamBuild == null ? 1 : bounded(board.teamBuild, 1, 3);
          teamMarking = board.teamMarking || "Zonal Mixto";
          teamBlock = board.teamBlock || "Medio Compacto";
          teamTransition = board.teamTransition || "Contra Directa";
          attackLanes = Array.isArray(slot.attackLanes) && slot.attackLanes.length === 3
            ? slot.attackLanes.map(Boolean) : [true, true, true];
          pressHeight = bounded(Math.round((Number(slot.pressureLineX) || .48) * 100), 24, 72);
          pitchPhase = managerState.phase || "attack";
          activeTool = managerState.tool || "move";
          const xi = starters();
          const prefs = Array.isArray(board.playerPrefs) ? board.playerPrefs : [];
          xi.slice(0, 11).forEach((player, index) => {
            const attack = slot.attackPos && slot.attackPos[index] || { x: .5, y: .5 };
            const defense = slot.defensePos && slot.defensePos[index] || attack;
            const pref = prefs[index] || {};
            const targetAttackY = bounded(attack.y * 100, 8, 92);
            const attackWidth = (teamWidth - 2) * (targetAttackY < 50 ? -4 : targetAttackY > 50 ? 4 : 0);
            const dutyOffset = pref.duty === "Subir al Ataque" ? 5 : pref.duty === "Quedarse Atrás" ? -5 : 0;
            const targetDefenseY = bounded(defense.y * 100, 8, 92);
            const defenseWidth = (teamWidth - 2) * (targetDefenseY < 50 ? -3 : targetDefenseY > 50 ? 3 : 0);
            const delta = pressHeight - 50;
            const factor = player.dem === "POR" ? .12 : player.dem === "DEF" ? .55 : player.dem === "MED" ? .68 : .78;
            player.duty = pref.duty || "Equilibrado";
            player.support = pref.support || "Relevo Natural";
            player.offW = pref.offW == null ? (player.dem === "POR" ? 12 : 22) : bounded(pref.offW, 10, 46);
            player.offH = pref.offH == null ? 24 : bounded(pref.offH, 12, 54);
            player.defW = pref.defW == null ? (player.dem === "POR" ? 12 : 22) : bounded(pref.defW, 10, 46);
            player.defH = pref.defH == null ? 24 : bounded(pref.defH, 12, 54);
            player.offX = bounded(attack.x * 100 - dutyOffset, 5, 94);
            player.offY = bounded(targetAttackY - attackWidth, 8, 92);
            player.y = targetAttackY;
            player.baseDefX = bounded(defense.x * 100 - delta * factor, 5, 90);
            player.defY = bounded(targetDefenseY - defenseWidth, 8, 92);
            player.roleName = PRO_ROLES[player.role] ? PRO_ROLES[player.role].name : player.role;
          });
          const bySlot = new Map(xi.slice(0, 11).map((player, index) => [index + 1, player]));
          playSteps = (slot.arrows || []).map(arrow => {
            if (!arrow) return null;
            const player = bySlot.get(arrow.playerId);
            if (!player) return null;
            if (arrow.type === "arrow_mark") {
              const oppIndex = Math.max(0, Math.min(10, (Number(arrow.targetOpponentId) || 101) - 101));
              const opp = OPP_COORDS[oppIndex] || OPP_COORDS[0];
              return { type: "mark", fromId: player.id, toId: null, oppIndex, ex: opp[0], ey: opp[1], elbowX: opp[0], elbowY: opp[1] };
            }
            if (!/^arrow_(run|cut|back)$/.test(arrow.type || "")) return null;
            const receiver = arrow.toPlayerId ? bySlot.get(arrow.toPlayerId) : null;
            return {
              type: arrow.type === "arrow_run" ? "run" : arrow.type === "arrow_back" ? "back" : "pass",
              fromId: player.id,
              toId: receiver ? receiver.id : null,
              ex: Number(arrow.toX) * 100,
              ey: Number(arrow.toY) * 100,
              elbowX: Number(arrow.toX) * 100,
              elbowY: Number(arrow.toY) * 100,
              shotX: arrow.shotX != null ? Number(arrow.shotX) * 100 : null,
              shotY: arrow.shotY != null ? Number(arrow.shotY) * 100 : null
            };
          }).filter(Boolean);
          if (Array.isArray(board.playSteps) && board.arrowsSig === JSON.stringify(slot.arrows || [])) {
            playSteps = clone(board.playSteps);
          }
          trapZones = clone(board.trapZones || []);
          const activeId = xi.some(player => player.id === managerState.selectedPlayerId)
            ? managerState.selectedPlayerId : (xi[0] && xi[0].id);
          selectedPlayerId = activeId;
          const storedPreset = tacticsCatalog.find(item => item.id === board.formationPreset);
          const storedShape = storedPreset && storedPreset.id.match(/^\d+(?:-\d+)+/)?.[0];
          const slotShape = String(slot.formation || "").match(/^\d+(?:-\d+)+/)?.[0];
          const catalogPreset = tacticsCatalog.find(item => item.id === slot.formation || item.name === slot.formation);
          const storedMatches = !!storedPreset && (slotShape
            ? storedShape === slotShape : catalogPreset?.id === storedPreset.id);
          const matchingPreset = storedMatches ? storedPreset : catalogPreset;
          if (storedPreset && !storedMatches) board.formationPreset = catalogPreset?.id || "";
          selectedPredefId = matchingPreset ? matchingPreset.id : String(slot.formation || selectedPredefId);
          managerState._formationDirty = false;
          const system = doc.getElementById("lbl-system-name");
          if (system) system.textContent = `Sistema: ${matchingPreset ? matchingPreset.name : slot.formation} · ${managerState.homeName || "Equipo"}`;
          doc.querySelectorAll("[data-manager-plan]").forEach(button => {
            const active = Number(button.dataset.managerPlan) === slotIndex;
            button.classList.toggle("is-on", active);
            button.setAttribute("aria-pressed", String(active));
          });
          doc.querySelectorAll("[data-phase]").forEach(button => button.classList.toggle("active", button.dataset.phase === pitchPhase));
          doc.getElementById("rng-pressure").value = pressHeight;
          doc.getElementById("s-tempo").value = teamTempo;
          doc.getElementById("s-width").value = teamWidth;
          doc.getElementById("s-press-int").value = teamPressInt;
          doc.getElementById("s-build").value = teamBuild;
          doc.querySelectorAll("#lane-grid [data-lane]").forEach(button => {
            button.classList.toggle("active", !!attackLanes[Number(button.dataset.lane)]);
          });
          doc.querySelectorAll("#mark-grid [data-mk]").forEach(button => button.classList.toggle("active", button.dataset.mk === teamMarking));
          doc.querySelectorAll("#block-grid [data-blk]").forEach(button => button.classList.toggle("active", button.dataset.blk === teamBlock));
          doc.querySelectorAll("#trans-grid [data-tr]").forEach(button => button.classList.toggle("active", button.dataset.tr === teamTransition));
          doc.getElementById("v-lanes").textContent = attackLanes.every(Boolean) ? "Todas las zonas" : attackLanes.map((on, i) => on ? ["Izquierda", "Centro", "Derecha"][i] : null).filter(Boolean).join(" · ") || "Sin preferencia";
          doc.getElementById("v-tempo").textContent = ["Muy bajo", "Bajo", "Alto", "Muy alto"][teamTempo - 1];
          doc.getElementById("v-width").textContent = ["Estrecha", "Equilibrada", "Ancha"][teamWidth - 1];
          doc.getElementById("v-press-int").textContent = ["Baja", "Tras Pérdida", "Muy alta"][teamPressInt - 1];
          doc.getElementById("v-build").textContent = ["Asociativa", "Mixta", "Directa"][teamBuild - 1];
          doc.getElementById("v-mark").textContent = teamMarking;
          doc.getElementById("v-block").textContent = teamBlock;
          doc.getElementById("v-trans").textContent = teamTransition;
          updatePressureUI();
          updateKPIs();
          renderSquad();
          renderAssistantCard();
          syncPlayerPanel();
          updateGuideText();
          renderPlaysList();
          renderPitch();
          renderAnalystContext();
          renderAnalystQuestion();
          renderAnalystOptions();
          renderAnalystTopics();
          renderAnalystAdvice();
          renderAnalystDetail();
          renderAnalystChat();
          return true;
        },
        snapshot() {
          if (!managerReady) return managerState;
          const index = bounded(managerState.activeSlot, 0, 2);
          const slot = managerState.slots[index];
          const xi = starters().slice(0, 11);
          const rolesById = new Map(xi.map(player => [Number(player.id), player.role]));
          (managerState.players || []).forEach(player => {
            const role = rolesById.get(Number(player.id));
            if (role && PRO_ROLES[role]) player.role = role;
          });
          if (managerState._formationDirty) slot.formation = selectedPredefId || slot.formation;
          slot.attackPos = xi.map(player => {
            const pos = getOffPos(player);
            return { x: bounded(pos.x / 100, .03, .97), y: bounded(pos.y / 100, .05, .95) };
          });
          slot.defensePos = xi.map(player => {
            const pos = getDefPos(player);
            return { x: bounded(pos.x / 100, .03, .97), y: bounded(pos.y / 100, .05, .95) };
          });
          slot.pressureLineX = bounded(pressHeight / 100, .24, .72);
          slot.attackLanes = attackLanes.slice(0, 3);
          /* Enriquecimiento de patrones (T1, docs/TACTICA-PATRONES.md §6):
             los pasos shot no tienen flecha propia, pero el motor lee el
             remate en el pase que habilita al rematador. Cada shot alimenta
             el ÚLTIMO pase anterior cuyo receptor es quien remata — así las
             secuencias del asesor llegan al motor como patrón completo. */
          const shotEnrich = new Map();
          const lastPassTo = new Map();
          playSteps.forEach(step => {
            if (step.type === "pass" && step.toId != null) lastPassTo.set(step.toId, step);
            else if (step.type === "shot" && step.fromId != null) {
              const feeder = lastPassTo.get(step.fromId);
              if (feeder && !shotEnrich.has(feeder)) shotEnrich.set(feeder, step);
            }
          });
          const arrows = [];
          playSteps.forEach(step => {
            const slotIndex = xi.findIndex(player => player.id === step.fromId);
            if (slotIndex < 0) return;
            if (step.type === "mark") {
              arrows.push({
                playerId: slotIndex + 1,
                type: "arrow_mark",
                targetOpponentId: 101 + Math.max(0, Math.min(10, Number(step.oppIndex) || 0))
              });
              return;
            }
            if (step.type !== "run" && step.type !== "pass" && step.type !== "back") return;
            const arrow = {
              playerId: slotIndex + 1,
              type: step.type === "run" ? "arrow_run" : step.type === "back" ? "arrow_back" : "arrow_cut",
              toX: bounded((Number(step.ex) || 0) / 100, .03, .97),
              toY: bounded((Number(step.ey) || 50) / 100, .05, .95)
            };
            const receiverIndex = step.toId == null ? -1 : xi.findIndex(player => player.id === step.toId);
            if (receiverIndex >= 0) arrow.toPlayerId = receiverIndex + 1;
            const feed = step.type === "pass" ? shotEnrich.get(step) : null;
            const shotSrc = step.type === "pass"
              ? (step.shotX != null ? step : (feed && feed.shotX != null ? feed : null))
              : null;
            if (shotSrc) {
              arrow.shotX = bounded((Number(shotSrc.shotX) || 96) / 100, .03, .97);
              arrow.shotY = bounded((Number(shotSrc.shotY) || 50) / 100, .05, .95);
            }
            arrows.push(arrow);
          });
          slot.arrows = arrows;
          managerState.phase = pitchPhase;
          managerState.tool = activeTool;
          managerState.selectedPlayerId = selectedPlayerId;
          managerState.boardSlots[index] = {
            formationPreset: selectedPredefId || board.formationPreset || "",
            teamTempo, teamWidth, teamPressInt, teamBuild, teamMarking, teamBlock, teamTransition,
            playerPrefs: xi.map(player => ({
              duty: player.duty, support: player.support,
              offW: player.offW, offH: player.offH, defW: player.defW, defH: player.defH
            })),
            arrowsSig: JSON.stringify(slot.arrows),
            playSteps: clone(playSteps),
            trapZones: clone(trapZones),
            analystChat: clone(analystChat.slice(-36)),
            /* T3: el mapa de estados viaja como fuente de verdad;
               analystSeen se sigue escribiendo derivado (las ids
               registradas) por compatibilidad con saves y harness. */
            analystCardState: clone(analystCardState),
            analystSeen: clone(Object.keys(analystCardState).slice(-2000)),
            analystPending: clone(analystPending),
            analystSaved: clone(analystSaved.slice(0, 24)),
            analystQuery: clone(analystQuery),
            analystPausedTopics: clone(analystPausedTopics),
            analystTopic
          };
          return managerState;
        },
        switchPlan(index, options = {}) {
          const next = bounded(index, 0, 2);
          if (next === managerState.activeSlot) return true;
          const visibleTopic = ADVISOR_BASIC_TOPICS.has(analystTopic) ? analystTopic : null;
          this.snapshot();
          managerState.activeSlot = next;
          this.applyManagerSeed();
          if (visibleTopic) switchAnalystTopic(visibleTopic);
          if (options.persist !== false) {
            if (typeof this.onTacticalCommit === "function") this.onTacticalCommit();
            else if (typeof this.onStateChange === "function") this.onStateChange();
          }
          return true;
        },
        /* Superficie de diagnóstico (Fase 4): la misma lista que alimenta
           la pestaña Diagnóstico del asesor, expuesta para verificación. */
        analystFindings() { return analystFindings(); },
        /* Medición de amplitud por especialidad (T2, harness): pool crudo
           del catálogo para el contexto vivo — tras la puerta de nivel
           efectivo, antes de chips y de anti-repetición. Solo lectura. */
        advisorAudit(topic) {
          const catalog = ADVISOR_TOPICS.some(item => item.id === topic) ? buildAdvisorCatalog(topic) : [];
          return {
            topic,
            area: ADVISOR_AREA_BY_TOPIC[topic] || null,
            covered: analystAreaCovered(topic),
            level: analystLevel(),
            effectiveLevel: analystEffectiveLevel(topic),
            batch: advisorBatchSize(topic),
            pool: catalog.length,
            ids: catalog.map(item => item.id),
            kinds: catalog.reduce((acc, item) => {
              const kind = item.action && item.action.kind || "none";
              acc[kind] = (acc[kind] || 0) + 1;
              return acc;
            }, {}),
            /* Cobertura del catálogo (T5, docs/TACTICA-COBERTURA.md):
               detalle por tarjeta para deduplicar por mecanismo real
               (spec §07.8 — nunca por renombrado), medir concentración
               de participantes (spec §07.10) y contar inviables.
               Solo lectura; lo consume tools/visual/audita-asesor.mjs. */
            detail: catalog.map(item => ({
              id: item.id,
              mech: advisorMechanismKey(item),
              parts: advisorScoreParticipants(item),
              viable: advisorPlayerViable(item),
              kind: item.action && item.action.kind || "none",
              level: item.level || 0
            })),
            /* Procedencia del contexto vivo en el momento de la medición
               (spec §07.3): lo que la auditoría registra por celda. */
            context: {
              formation: String((managerState.slots[managerState.activeSlot] || {}).formation || selectedPredefId || ""),
              formationPreset: String((managerState.boardSlots[managerState.activeSlot] || {}).formationPreset || ""),
              pressHeight,
              block: teamBlock,
              intensity: teamPressInt,
              width: teamWidth,
              rival: !!analystContextData().rivalStar
            },
            evidenceSample: catalog.filter(item => item.id.includes("energy:pace") || item.id.includes("energy:rest"))
              .slice(0, 4).map(item => ({ id: item.id, evidence: item.evidence }))
          };
        },
        /* Superficie de diagnóstico de estados (T3, harness): la cola
           admisible tras el bloqueo contextual, el mapa de estados vivo
           y la carpeta — solo lectura. */
        advisorUnseen(topic) {
          return ADVISOR_TOPICS.some(item => item.id === topic) ? unseenAdvisorCatalog(topic).map(item => item.id) : [];
        },
        advisorCardStates() {
          return clone(analystCardState);
        },
        advisorSavedIds() {
          return analystSaved.map(item => item.id);
        },
        advisorInvalidReason(id) {
          const card = analystSaved.find(item => item.id === id);
          return card ? advisorCardInvalidReason(card) : null;
        },
        /* Superficie de diagnóstico de puntuación (T4, harness): el
           desglose vivo completo — nueve criterios, total y viabilidad.
           Determinista (spec §07.13): mismo contexto, mismo resultado. */
        advisorScore(id) {
          let card = null;
          Object.keys(analystPending).some(topic => {
            card = (analystPending[topic] || []).find(item => item.id === id) || null;
            return !!card;
          });
          if (!card) card = analystSaved.find(item => item.id === id) || null;
          if (!card) {
            const first = String(id).split(":")[0];
            const topic = ADVISOR_TOPICS.some(item => item.id === first) ? first : "diagnostico";
            card = buildAdvisorCatalog(topic).find(item => item.id === id) || null;
          }
          return card ? clone(advisorScore(card, advisorTopicCounts(card.topic))) : null;
        },
        /* Sonda de unidad para el suelo de incompatibles: puntúa un
           objeto de tarjeta arbitrario contra el estado vivo. */
        advisorScoreCard(card) {
          return card && typeof card === "object"
            ? clone(advisorScore(card, advisorTopicCounts(card.topic))) : null;
        },
        advisorScoreSpec() {
          return clone({
            order: ADVISOR_SCORE_ORDER,
            weights: ADVISOR_SCORE_WEIGHTS,
            labels: ADVISOR_SCORE_LABELS
          });
        },
        /* Superficie de diagnóstico de alternativas (T6, harness): las
           filas comparables que el detalle muestra para la tarjeta —
           peldaños de la escalera real con su postura, acción concreta y
           comparación coste/riesgo — o null si la familia no tiene
           gradiente real en el motor. Determinista y de solo lectura. */
        advisorAlternatives(id) {
          let card = null;
          Object.keys(analystPending).some(topic => {
            card = (analystPending[topic] || []).find(item => item.id === id) || null;
            return !!card;
          });
          if (!card) card = analystSaved.find(item => item.id === id) || null;
          if (!card) {
            const first = String(id).split(":")[0];
            const topic = ADVISOR_TOPICS.some(item => item.id === first) ? first : "diagnostico";
            card = buildAdvisorCatalog(topic).find(item => item.id === id) || null;
          }
          const alts = card ? advisorAlternatives(card) : null;
          return alts ? clone(alts) : null;
        }
      };
      window.PCFPRO = pcFPro;
      /* En el shadow el target llega redirigido al host — el nodo real es
         composedPath()[0]; en standalone coincide con event.target. */
      const realTarget = event =>
        (event.composedPath && event.composedPath()[0]) || event.target;
      addDocListener("click", event => {
        const t = realTarget(event);
        if (t && t.closest && t.closest("button, input, select, .player-row, #pitch-field, .assistant-card")
          && !t.closest(".player-pin")
          && typeof window.PCFPRO.onSound === "function") window.PCFPRO.onSound();
      });
      addDocListener("mousedown", event => {
        const t = realTarget(event);
        if (t && t.closest && t.closest(".player-pin") && typeof window.PCFPRO.onSound === "function") window.PCFPRO.onSound();
      });
      doc.querySelectorAll("[data-manager-plan]").forEach(button => {
        button.addEventListener("click", () => pcFPro.switchPlan(Number(button.dataset.managerPlan)));
      });
    })();
  }
  return { mount };
})();
