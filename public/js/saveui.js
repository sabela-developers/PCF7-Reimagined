/* =========================================================================
   PC FÚTBOL 7 · REMAKE — PARTIDAS GRABADAS (multihueco estilo PCF)
   Diálogo compartido de grabar/cargar partida: 8 huecos numerados con su
   ficha (nombre, club, temporada, jornada, fecha) sobre el modelo de slots
   de league.js (listSlots / saveSlot / loadSlot / deleteSlot). Lo usan el
   botón «Grabar liga» del despacho, «Grabar y salir» del aviso de abandono
   y «Cargar liga» de la pantalla de personalización. Los huecos escritos
   por otra carrera se listan marcados como OTRA CARRERA y no se cargan —
   la misma regla anti-contaminación de careerId que league.js.
   ========================================================================= */
window.PCF = window.PCF || {};

PCF.saveui = (() => {
  let api = null, root = null, mode = 'grabar', sel = 0, hov = null, pending = null, onDone = null, nameDraft = '';

  const DISK = `<svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true"><path fill="currentColor" d="M3 3h14l4 4v14H3V3zm2 2v14h14V8.4L16.6 6H15v6H8V6H5zm5 1v4h4V6h-4zm-3 9h10v4H7v-4z"/></svg>`;
  const FOLDER = `<svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true"><path fill="currentColor" d="M3 5h6l2 3h10v11H3V5zm2 2v10h14v-7h-9.4L7.6 7H5z"/></svg>`;

  const tt = (k, p) => api && api.t ? api.t(k, p) : k;
  const ee = s => api && api.esc ? api.esc(s) : String(s == null ? '' : s);

  function slots() { return api.L.listSlots ? api.L.listSlots() : []; }
  const managerOf = s => s.manager || (s.own && PCF.DATA && PCF.DATA.userManager) || '';
  const levelOf = s => s.mode === 'promanager' ? 'ProManager' : s.mode === 'manager' ? tt('Manager') : '';

  /* Fila del molde PCF5: dos celdas — LIGA (navy, nombre de la partida)
     y JUGADOR (acero, nombre del mánager). La extranjera lleva la marca
     OTRA CARRERA en su celda de jugador y queda desactivada. */
  function slotRow(s, isLegacy) {
    const off = !s.empty && !s.own;
    const cls = ['saveui__slot', isLegacy ? 'saveui__slot--legacy' : '',
      s.empty ? 'is-empty' : '', off ? 'is-foreign' : '', sel === s.n ? 'is-sel' : ''].join(' ');
    const liga = isLegacy ? tt('Partida anterior')
      : s.empty ? `<span class="saveui__empty">${tt('Hueco libre')}</span>`
      : ee(s.name || `${tt('Partida')} ${s.n}`);
    const jug = off ? `<em class="saveui__foreign">${tt('Otra carrera')}</em>`
      : s.empty ? '·' : ee(managerOf(s) || '·');
    return `<button type="button" class="${cls}" data-sv="${s.n}" ${off || s.empty && mode !== 'grabar' ? 'disabled' : ''}>
      <span class="saveui__liga">${liga}</span>
      <span class="saveui__jug">${jug}</span>
    </button>`;
  }

  /* Caja inferior del diálogo PCF5 (spec INS09): al pasar el cursor —
     y si no, sobre el hueco elegido — muestra nombre, manager, nivel y
     fecha de la partida. Solo reescribe .saveui__dinfo para no perder
     el foco del input de nombre. */
  function detHtml(list, legacy) {
    const n = hov != null ? hov : sel;
    const leg = mode !== 'grabar' && n === 0 && legacy;
    const s = leg ? { n: 0, name: tt('Partida anterior'), empty: false, own: legacy.own,
      club: legacy.club, season: legacy.season, jornada: legacy.jornada, date: '', manager: legacy.manager || '', mode: legacy.mode || '' }
      : list.find(x => x.n === n);
    if (!s) return `<div class="saveui__dline">${tt('Elige una partida de la lista')}</div>`;
    if (s.empty) return `<div class="saveui__dline">${tt('Hueco libre')}</div><div class="saveui__dline">·</div><div class="saveui__dline">·</div>`;
    const l1 = [s.club, s.season, s.jornada != null ? tt('Jornada {n}', { n: s.jornada + 1 }) : null].filter(Boolean).join(' · ');
    const l2 = [managerOf(s), levelOf(s)].filter(Boolean).join(' · ');
    const l3 = s.date ? `${tt('Fecha')}: ${s.date}` : '·';
    return [l1 || '·', l2 || '·', l3].map(l => `<div class="saveui__dline">${ee(l)}</div>`).join('');
  }
  function renderDet(list, legacy) {
    const box = root && root.querySelector('.saveui__dinfo');
    if (box) box.innerHTML = detHtml(list, legacy);
  }

  function render() {
    if (!root) return;
    const list = slots();
    const grabar = mode === 'grabar';
    const legacy = !grabar && api.L.legacySave ? api.L.legacySave() : null;
    const legacyRow = legacy ? slotRow({ n: 0, empty: false, own: legacy.own }, true) : '';
    const rows = list.map(s => slotRow(s, false)).join('');
    const selSlot = list.find(s => s.n === sel) || null;
    const selLegacy = !grabar && sel === 0 && legacy && legacy.own;
    const canSave = grabar && selSlot && (selSlot.empty || selSlot.own);
    const canLoad = !grabar && (selLegacy || (selSlot && !selSlot.empty && selSlot.own));
    const canDel = (selSlot && !selSlot.empty && selSlot.own) || selLegacy;
    root.innerHTML = `
      <div class="saveui__card" role="dialog" aria-modal="true" aria-label="${ee(tt(grabar ? 'Grabar liga' : 'Cargar liga'))}">
        <header class="saveui__hdr">
          <strong>${tt(grabar ? 'Grabar liga' : 'Cargar liga')}</strong>
          <button type="button" class="saveui__x" data-sv="close" aria-label="${ee(tt('Cerrar'))}">✕</button>
        </header>
        <div class="saveui__cols"><span>${tt('Liga')}</span><span>${tt('Jugador')}</span></div>
        <div class="saveui__list" role="listbox">${legacyRow}${rows}</div>
        <div class="saveui__lower">
          <div class="saveui__det">
            ${grabar ? `<label class="saveui__namerow"><span>${tt('Nombre')}</span>
              <input class="saveui__nameinp" id="saveui-name" maxlength="40" value="${ee(nameDraft)}" placeholder="${ee(tt('Nombre de la partida…'))}" /></label>` : ''}
            <div class="saveui__dinfo">${detHtml(list, legacy)}</div>
            <div class="saveui__mini">
              <button type="button" class="btn" data-sv="switch">${tt(grabar ? 'Cargar liga' : 'Grabar liga')}</button>
              <button type="button" class="btn" data-sv="del" ${canDel ? '' : 'disabled'}>${tt('Borrar')}</button>
            </div>
          </div>
          <div class="saveui__btns">
            ${grabar
              ? `<button type="button" class="btn saveui__go" data-sv="go-save" ${canSave ? '' : 'disabled'}>${DISK}${tt('Grabar')}</button>`
              : `<button type="button" class="btn saveui__go" data-sv="go-load" ${canLoad ? '' : 'disabled'}>${FOLDER}${tt('Cargar')}</button>`}
            <button type="button" class="btn saveui__cancel" data-sv="close">${tt('Cancelar')}</button>
          </div>
        </div>
      </div>
      ${pending ? confirmModal(list) : ''}`;
    const inp = root.querySelector('#saveui-name');
    if (inp) {
      inp.addEventListener('input', () => { nameDraft = inp.value; });
      inp.addEventListener('keydown', e => { if (e.key === 'Enter') doSave(); e.stopPropagation(); });
    }
    const yes = root.querySelector('.saveui__myes');
    if (yes) yes.focus();
  }

  /* Mini-modal de confirmation empilé au-dessus du dialogue: remplace
     l'ancien « armer puis re-cliquer » par une vraie question bloquante. */
  function confirmModal(list) {
    const isDel = pending.kind === 'del';
    const n = pending.n;
    const name = n === 0
      ? tt('Partida anterior')
      : ((list.find(s => s.n === n) || {}).name || `Partida ${n}`);
    const q = isDel
      ? tt('¿Borrar la partida «{name}» del hueco {n}?', { name, n })
      : tt('¿Sobrescribir la partida «{name}» del hueco {n}?', { name, n });
    const sub = isDel
      ? tt('Esta acción no se puede deshacer.')
      : tt('La partida actual se sustituirá por el estado de tu liga.');
    return `<div class="saveui__modal" role="alertdialog" aria-modal="true">
      <div class="saveui__mcard">
        <p class="saveui__mq">${ee(q)}</p>
        <p class="saveui__ms">${ee(sub)}</p>
        <div class="saveui__mbtns">
          <button type="button" class="btn btn--ghost" data-sv="mno">${tt('Cancelar')}</button>
          <button type="button" class="btn saveui__myes${isDel ? ' saveui__myes--danger' : ''}" data-sv="myes">${tt(isDel ? 'Borrar' : 'Sobrescribir')}</button>
        </div>
      </div>
    </div>`;
  }

  function defaultName() {
    const s = api.L.state;
    const club = api.L.team ? (api.L.team(api.L.U) || {}).name : '';
    const j = s && Number.isFinite(s.ev) ? s.ev + 1 : 1;
    return (club || 'PARTIDA') + ' J' + j;
  }

  function close(result) {
    if (!root) return;
    root.remove();
    root = null;
    document.removeEventListener('keydown', onKey, true);
    const cb = onDone; onDone = null;
    if (cb) cb(result);
  }

  function onKey(e) {
    if (e.key !== 'Escape') return;
    e.stopPropagation(); api.Sound.click();
    if (pending) { pending = null; render(); return; }
    close({ action: 'cancel' });
  }

  function doSave() {
    const s = slots().find(x => x.n === sel);
    if (!s || (!s.empty && !s.own)) return;
    if (!s.empty) { pending = { kind: 'ovr', n: sel }; render(); return; }
    commitSave();
  }
  function commitSave() {
    const s = slots().find(x => x.n === sel);
    if (!s) return;
    const name = (root.querySelector('#saveui-name') || {}).value || s.name || '';
    if (!api.L.saveSlot(sel, name)) { toastFail(); pending = null; render(); return; }
    api.Sound.save();
    close({ action: 'saved', n: sel, name: String(name).trim() || `Partida ${sel}` });
  }
  function doLoad() {
    if (sel === 0) {
      if (!api.L.load()) { toastFail(); return; }
      api.Sound.save();
      close({ action: 'loaded', n: 0, name: tt('Partida anterior') });
      return;
    }
    const s = slots().find(x => x.n === sel);
    if (!s || s.empty || !s.own) return;
    if (!api.L.loadSlot(sel)) { toastFail(); return; }
    api.Sound.save();
    close({ action: 'loaded', n: sel, name: s.name || `Partida ${sel}` });
  }
  function doDel(n) {
    pending = { kind: 'del', n: n == null ? sel : n };
    render();
  }
  function commitDel(n) {
    if (n === 0) api.L.deleteLegacy(); else api.L.deleteSlot(n);
    if (sel === n) sel = slots().find(x => !x.empty && x.own)?.n || slots().find(x => x.empty)?.n || 0;
  }
  function toastFail() {
    const el = root && (root.querySelector('.saveui__nameinp') || root.querySelector('.saveui__card'));
    if (el) { el.classList.remove('is-err'); void el.offsetWidth; el.classList.add('is-err'); }
  }

  function act(cmd) {
    if (cmd === 'mno') { api.Sound.click(); pending = null; render(); return; }
    if (cmd === 'myes') {
      if (!pending) return;
      const p = pending; pending = null;
      api.Sound.click();
      if (p.kind === 'del') { commitDel(p.n); render(); } else commitSave();
      return;
    }
    if (pending) return; // le modal bloque le dialogue en dessous
    if (cmd === 'close') { api.Sound.click(); close({ action: 'cancel' }); return; }
    if (cmd === 'switch') { api.Sound.click(); mode = mode === 'grabar' ? 'cargar' : 'grabar'; hov = null; render(); return; }
    if (cmd === 'del') { api.Sound.click(); doDel(sel); return; }
    if (cmd === 'go-save') { doSave(); return; }
    if (cmd === 'go-load') { doLoad(); return; }
    const n = Number(cmd);
    if (n === 0 && mode === 'cargar') { api.Sound.click(); sel = 0; hov = null; render(); return; }
    if (n >= 1 && n <= api.L.SLOT_COUNT) {
      const s = slots().find(x => x.n === n);
      if (!s) return;
      api.Sound.click();
      sel = n;
      hov = null;
      render();
    }
  }

  function open(opts) {
    opts = opts || {};
    if (root) close({ action: 'cancel' });
    mode = opts.mode === 'cargar' ? 'cargar' : 'grabar';
    onDone = typeof opts.onDone === 'function' ? opts.onDone : null;
    pending = null;
    hov = null;
    nameDraft = defaultName();
    const list = slots();
    /* Selección inicial: primer hueco libre para grabar; para cargar, la
       partida viva de esta carrera (pcf7-current) y si no la primera
       propia — la fila «Partida anterior» queda como último recurso. */
    if (mode === 'grabar') {
      sel = (list.find(s => s.empty) || list.find(s => s.own) || {}).n || 0;
    } else {
      const cur = api.L.currentSlot ? api.L.currentSlot() : 0;
      const curS = list.find(s => s.n === cur && !s.empty && s.own);
      sel = (curS || list.find(s => !s.empty && s.own) || {}).n || 0;
    }
    root = document.createElement('div');
    root.className = 'saveui';
    root.innerHTML = '';
    const legacyNow = () => mode === 'cargar' && api.L.legacySave ? api.L.legacySave() : null;
    root.addEventListener('click', e => {
      if (pending && e.target.classList && e.target.classList.contains('saveui__modal')) { act('mno'); return; }
      const el = e.target.closest('[data-sv]');
      if (el) act(el.dataset.sv);
    });
    /* La caja inferior del original enseñaba la ficha de la partida al
       PASAR EL CURSOR (INS09): el hover fija hov y solo se reescribe
       .saveui__dinfo — el input de nombre conserva el foco. */
    root.addEventListener('mouseover', e => {
      const b = e.target && e.target.closest ? e.target.closest('.saveui__slot') : null;
      if (!b || b.disabled) return;
      const n = Number(b.dataset.sv);
      if (n !== hov) { hov = Number.isFinite(n) ? n : null; renderDet(slots(), legacyNow()); }
    });
    root.addEventListener('mouseout', e => {
      const from = e.target && e.target.closest ? e.target.closest('.saveui__slot') : null;
      if (!from || hov == null) return;
      const to = e.relatedTarget && e.relatedTarget.closest ? e.relatedTarget.closest('.saveui__slot') : null;
      if (to === from) return;
      hov = null; renderDet(slots(), legacyNow());
    });
    root.addEventListener('click', e => { if (e.target === root) { api.Sound.click(); close({ action: 'cancel' }); } });
    document.body.appendChild(root);
    document.addEventListener('keydown', onKey, true);
    render();
  }

  function mount(a) { api = a; }
  return { mount, open, get visible() { return !!root; } };
})();
