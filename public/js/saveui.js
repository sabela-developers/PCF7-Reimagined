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
  let api = null, root = null, mode = 'grabar', sel = 0, pending = null, onDone = null, nameDraft = '';

  const DISK = `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="currentColor" d="M3 3h14l4 4v14H3V3zm2 2v14h14V8.4L16.6 6H15v6H8V6H5zm5 1v4h4V6h-4zm-3 9h10v4H7v-4z"/></svg>`;
  const TRASH = `<svg viewBox="0 0 24 24" width="13" height="13" aria-hidden="true"><path fill="currentColor" d="M9 3h6l1 2h4v2H4V5h4l1-2zM6 9h12l-1 12H7L6 9zm4 2v7h1.5v-7H10zm3 0v7H14.5v-7H13z"/></svg>`;

  const tt = (k, p) => api && api.t ? api.t(k, p) : k;
  const ee = s => api && api.esc ? api.esc(s) : String(s == null ? '' : s);

  function slots() { return api.L.listSlots ? api.L.listSlots() : []; }

  function slotLine(s) {
    if (s.empty) return `<span class="saveui__empty">${tt('HUECO LIBRE')}</span>`;
    const meta = [s.club, s.season, s.jornada != null ? tt('Jornada {n}', { n: s.jornada + 1 }) : null, s.date]
      .filter(Boolean).join(' · ');
    return `<span class="saveui__name">${ee(s.name || 'Partida')}</span><span class="saveui__meta">${ee(meta)}</span>`;
  }

  function render() {
    if (!root) return;
    const list = slots();
    const grabar = mode === 'grabar';
    const legacy = !grabar && api.L.legacySave ? api.L.legacySave() : null;
    const legacyRow = legacy ? `<button type="button" class="saveui__slot saveui__slot--legacy${sel === 0 ? ' is-sel' : ''}${legacy.own ? '' : ' is-foreign'}" data-sv="0" ${legacy.own ? '' : 'disabled'}>
        <span class="saveui__num">↩</span>
        <span class="saveui__txt"><span class="saveui__name">${tt('Partida anterior')}</span><span class="saveui__meta">${ee([legacy.club, legacy.season, legacy.jornada != null ? tt('Jornada {n}', { n: legacy.jornada + 1 }) : null].filter(Boolean).join(' · '))}</span>${legacy.own ? '' : `<em class="saveui__foreign">${tt('OTRA CARRERA')}</em>`}</span>
      </button>` : '';
    const rows = list.map(s => {
      const off = !s.empty && !s.own;
      const cls = ['saveui__slot', s.empty ? 'is-empty' : '', off ? 'is-foreign' : '', sel === s.n ? 'is-sel' : ''].join(' ');
      return `<button type="button" class="${cls}" data-sv="${s.n}" ${off || s.empty && !grabar ? 'disabled' : ''}>
        <span class="saveui__num">${s.n}</span>
        <span class="saveui__txt">${slotLine(s)}${off ? `<em class="saveui__foreign">${tt('OTRA CARRERA')}</em>` : ''}</span>
        ${!s.empty && s.own ? `<span class="saveui__del" data-svdel="${s.n}" role="button" title="${ee(tt('Borrar esta partida'))}">${TRASH}</span>` : ''}
      </button>`;
    }).join('');
    const selSlot = list.find(s => s.n === sel) || null;
    const selLegacy = !grabar && sel === 0 && legacy && legacy.own;
    const canSave = grabar && selSlot && (selSlot.empty || selSlot.own);
    const canLoad = !grabar && (selLegacy || (selSlot && !selSlot.empty && selSlot.own));
    const canDel = (selSlot && !selSlot.empty && selSlot.own) || selLegacy;
    root.innerHTML = `
      <div class="saveui__card" role="dialog" aria-modal="true" aria-label="${ee(tt(grabar ? 'Grabar partida' : 'Cargar partida'))}">
        <header class="saveui__hdr">
          <span class="saveui__ic">${DISK}</span>
          <strong>${tt(grabar ? 'GRABAR PARTIDA' : 'CARGAR PARTIDA')}</strong>
          <button type="button" class="saveui__x" data-sv="close" aria-label="${ee(tt('Cerrar'))}">✕</button>
        </header>
        ${grabar ? `<label class="saveui__namerow"><span>${tt('Nombre')}</span>
          <input class="saveui__nameinp" id="saveui-name" maxlength="40" value="${ee(nameDraft)}" placeholder="${ee(tt('Nombre de la partida…'))}" /></label>` : ''}
        <div class="saveui__list" role="listbox">${legacyRow}${rows}</div>
        <footer class="saveui__foot">
          <button type="button" class="btn btn--ghost" data-sv="switch">${tt(grabar ? 'Cargar partida' : 'Grabar partida')}</button>
          <span class="saveui__sp"></span>
          ${!grabar ? `<button type="button" class="btn btn--ghost" data-sv="del" ${canDel ? '' : 'disabled'}>${tt('Borrar')}</button>` : ''}
          ${grabar
            ? `<button type="button" class="btn btn--go" data-sv="go-save" ${canSave ? '' : 'disabled'}>${tt('Grabar')}</button>`
            : `<button type="button" class="btn btn--go" data-sv="go-load" ${canLoad ? '' : 'disabled'}>${tt('Cargar')}</button>`}
        </footer>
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
    if (cmd === 'switch') { api.Sound.click(); mode = mode === 'grabar' ? 'cargar' : 'grabar'; render(); return; }
    if (cmd === 'del') { api.Sound.click(); doDel(sel); return; }
    if (cmd === 'go-save') { doSave(); return; }
    if (cmd === 'go-load') { doLoad(); return; }
    const del = /^del:(\d+)$/.exec(cmd);
    if (del) { api.Sound.click(); doDel(Number(del[1])); return; }
    const n = Number(cmd);
    if (n === 0 && mode === 'cargar') { api.Sound.click(); sel = 0; render(); return; }
    if (n >= 1 && n <= api.L.SLOT_COUNT) {
      const s = slots().find(x => x.n === n);
      if (!s) return;
      api.Sound.click();
      sel = n;
      render();
    }
  }

  function open(opts) {
    opts = opts || {};
    if (root) close({ action: 'cancel' });
    mode = opts.mode === 'cargar' ? 'cargar' : 'grabar';
    onDone = typeof opts.onDone === 'function' ? opts.onDone : null;
    pending = null;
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
    root.addEventListener('click', e => {
      const del = e.target.closest('[data-svdel]');
      if (del) { e.stopPropagation(); act('del:' + del.dataset.svdel); return; }
      if (pending && e.target.classList && e.target.classList.contains('saveui__modal')) { act('mno'); return; }
      const el = e.target.closest('[data-sv]');
      if (el) act(el.dataset.sv);
    });
    root.addEventListener('click', e => { if (e.target === root) { api.Sound.click(); close({ action: 'cancel' }); } });
    document.body.appendChild(root);
    document.addEventListener('keydown', onKey, true);
    render();
  }

  function mount(a) { api = a; }
  return { mount, open, get visible() { return !!root; } };
})();
