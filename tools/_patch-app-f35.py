# -*- coding: utf-8 -*-
# F3.5 — app.js: la lectura del potencial visible en mercado y filial, y
# las dos características nuevas del ojeador juvenil en ATTR_ES.
import io, sys
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf8')

src = io.open('public/js/app.js', encoding='utf8').read()

# 1) mercado: la línea secundaria suma la lectura de potencial donde existe
ancla = """            const sm = L.scoutMed(tr);
            return `<div class="item${tr.scout ? ' item--scouted' : ''}"${tr.scout ? ` data-scout="${tr.scout}"` : ''}><span class="tag pos-${tr.pos}">${t(POS_SHORT[tr.pos])}</span>
              <div class="item__main"><div class="item__title">${esc(tr.name)} <span class="item__media">${t('Media {n}', { n: (sm.exact ? '' : '≈') + sm.med })}</span></div>
              <div class="item__sub">${esc(tr.club)}${tr.league ? ` · ${esc(tr.league)}` : ''}${tr.age != null ? ` · ${tr.age} ${esc(t('años'))}` : ''}${tr.scout === 'inferior' ? ` · ${esc(t('Cantera'))}` : ''}${tr.note && tr.note.trim() ? ` · ${esc(t(tr.note))}` : ''}${tr.scout ? ` · <b class="item__scouttag">${esc(t('informe de ojeadores'))}</b>` : ''}</div></div>"""
nuevo = """            const sm = L.scoutMed(tr);
            const pr = L.potReadEntry ? L.potReadEntry(tr) : null;
            const potTxt = pr ? ` · ${esc(t('Potencial {n}', { n: (pr.exact ? '' : '≈') + pr.pot }))}` : '';
            return `<div class="item${tr.scout ? ' item--scouted' : ''}"${tr.scout ? ` data-scout="${tr.scout}"` : ''}><span class="tag pos-${tr.pos}">${t(POS_SHORT[tr.pos])}</span>
              <div class="item__main"><div class="item__title">${esc(tr.name)} <span class="item__media">${t('Media {n}', { n: (sm.exact ? '' : '≈') + sm.med })}</span></div>
              <div class="item__sub">${esc(tr.club)}${tr.league ? ` · ${esc(tr.league)}` : ''}${tr.age != null ? ` · ${tr.age} ${esc(t('años'))}` : ''}${tr.scout === 'inferior' ? ` · ${esc(t('Cantera'))}` : ''}${potTxt}${tr.note && tr.note.trim() ? ` · ${esc(t(tr.note))}` : ''}${tr.scout ? ` · <b class="item__scouttag">${esc(t('informe de ojeadores'))}</b>` : ''}</div></div>"""
if ancla not in src:
    print('no se encuentra el ancla del mercado'); sys.exit(1)
src = src.replace(ancla, nuevo, 1)

# 2) filial: la perla suma la lectura numérica junto a las estrellas cuando
#    el especialista de filial vive — las estrellas gratis no se tocan
ancla2 = """      const rows = youth.map(y => {
        const [label, stars] = tierOf(y.potential);
        return `<div class="item"><span class="tag pos-${y.pos}">${t(POS_SHORT[y.pos])}</span>
          <div class="item__main"><div class="item__title">${esc(y.name)} <span class="item__media">${t('{n} años', { n: y.age })}</span></div>
          <div class="item__sub">${y.club ? `${esc(y.club)} · ` : ''}${t(label)}<span class="stars stars--inline">${'★'.repeat(stars)}<span>${'★'.repeat(5 - stars)}</span></span></div></div>"""
nuevo2 = """      const rows = youth.map(y => {
        const [label, stars] = tierOf(y.potential);
        const pr = L.potReadYouth ? L.potReadYouth(y) : null;
        const potTxt = pr ? ` · ${esc(t('Potencial {n}', { n: (pr.exact ? '' : '≈') + pr.pot }))}` : '';
        return `<div class="item"><span class="tag pos-${y.pos}">${t(POS_SHORT[y.pos])}</span>
          <div class="item__main"><div class="item__title">${esc(y.name)} <span class="item__media">${t('{n} años', { n: y.age })}</span></div>
          <div class="item__sub">${y.club ? `${esc(y.club)} · ` : ''}${t(label)}<span class="stars stars--inline">${'★'.repeat(stars)}<span>${'★'.repeat(5 - stars)}</span></span>${potTxt}</div></div>"""
if ancla2 not in src:
    print('no se encuentra el ancla del filial'); sys.exit(1)
src = src.replace(ancla2, nuevo2, 1)

# 3) ATTR_ES: las dos características nuevas del juvenil
ancla3 = """        /* hornada F3.4: scouting internacional (investigacion/evaluacion ya mapeadas) */
        conocimiento_int: 'Conocimiento internacional', oportunidades: 'Oportunidades' };"""
nuevo3 = """        /* hornada F3.4: scouting internacional (investigacion/evaluacion ya mapeadas) */
        conocimiento_int: 'Conocimiento internacional', oportunidades: 'Oportunidades',
        /* hornada F3.5: scouting juvenil (deteccion/evaluacion_potencial ya mapeados) */
        habilidades: 'Habilidades', proyeccion: 'Proyección' };"""
if ancla3 not in src:
    print('no se encuentra el ancla ATTR_ES'); sys.exit(1)
src = src.replace(ancla3, nuevo3, 1)

io.open('public/js/app.js', 'w', encoding='utf8', newline='').write(src)
print('app.js: lectura visible en mercado y filial + ATTR_ES')
