/* Banderas SVG compactas para la tabla táctica; sin códigos de país como fallback. */
(function (root) {
  'use strict';

  const stripes = (colors, vertical) => `<svg viewBox="0 0 24 16" preserveAspectRatio="none">${
    colors.map((color, i) => vertical
      ? `<rect x="${i * 24 / colors.length}" width="${24 / colors.length + .1}" height="16" fill="${color}"/>`
      : `<rect y="${i * 16 / colors.length}" width="24" height="${16 / colors.length + .1}" fill="${color}"/>`
    ).join('')
  }</svg>`;
  const flags = {
    ESP: stripes(['#c60b1e', '#ffc400', '#c60b1e']),
    FRA: stripes(['#0055a4', '#fff', '#ef4135'], true),
    BEL: stripes(['#000', '#fae042', '#ed2939'], true),
    HOL: stripes(['#ae1c28', '#fff', '#21468b']),
    ALE: stripes(['#000', '#dd0000', '#ffce00']),
    UCR: stripes(['#0057b7', '#ffd700']),
    POR: stripes(['#006600', '#ff0000', '#ff0000'], true),
    URU: stripes(['#fff', '#4aa3df', '#fff', '#4aa3df', '#fff']),
    BRA: '<svg viewBox="0 0 24 16"><rect width="24" height="16" fill="#009c3b"/><path d="M12 2l9 6-9 6-9-6z" fill="#ffdf00"/><circle cx="12" cy="8" r="3.3" fill="#002776"/></svg>',
    ING: '<svg viewBox="0 0 24 16"><rect width="24" height="16" fill="#fff"/><rect x="10" width="4" height="16" fill="#cf142b"/><rect y="6" width="24" height="4" fill="#cf142b"/></svg>',
    TUR: '<svg viewBox="0 0 24 16"><rect width="24" height="16" fill="#e30a17"/><circle cx="10" cy="8" r="3.8" fill="#fff"/><circle cx="11.2" cy="8" r="3" fill="#e30a17"/></svg>',
    MAR: '<svg viewBox="0 0 24 16"><rect width="24" height="16" fill="#c1272d"/><circle cx="12" cy="8.3" r="3.6" fill="none" stroke="#006233" stroke-width="1.1"/></svg>',
    ARG: stripes(['#75aadb', '#fff', '#75aadb']),
    COL: stripes(['#fcd116', '#003893', '#ce1126']),
    CHI: stripes(['#fff', '#0039a6', '#d52b1e']),
    PER: stripes(['#d91023', '#fff', '#d91023'], true),
    ECU: stripes(['#ffdd00', '#034ea2', '#ed1c24']),
    VEN: stripes(['#ffcc00', '#00247d', '#cf142b']),
    PAR: stripes(['#d52b1e', '#fff', '#0038a8']),
    BOL: stripes(['#d52b1e', '#f9e300', '#007934']),
    MEX: stripes(['#006847', '#fff', '#ce1126'], true),
    USA: stripes(['#b22234', '#fff', '#b22234', '#fff', '#b22234', '#fff', '#b22234']),
    NGA: stripes(['#008751', '#fff', '#008751'], true),
    CMR: stripes(['#007a5e', '#ce1126', '#fcd116'], true),
    SEN: stripes(['#00853f', '#fdef42', '#e31b23'], true),
    GHA: stripes(['#ce1126', '#fcd116', '#006b3f']),
    CIV: stripes(['#f77f00', '#fff', '#009e60'], true),
    ALG: stripes(['#006233', '#fff'], true),
    TUN: stripes(['#e70013', '#fff', '#e70013']),
    EGY: stripes(['#ce1126', '#fff', '#000']),
    RSA: stripes(['#e03c31', '#fff', '#007749']),
    SWE: stripes(['#006aa7', '#006aa7', '#006aa7']),
    NOR: stripes(['#ba0c2f', '#fff', '#00205b']),
    DEN: stripes(['#c60c30', '#fff', '#c60c30']),
    FIN: stripes(['#fff', '#002f6c', '#fff']),
    ISL: stripes(['#02529c', '#fff', '#dc1e35']),
    POL: stripes(['#fff', '#dc143c']),
    CZE: stripes(['#fff', '#d7141a']),
    SVK: stripes(['#fff', '#0b4ea2', '#ee1c25']),
    HUN: stripes(['#ce2939', '#fff', '#477050']),
    ROM: stripes(['#002b7f', '#fcd116', '#ce1126'], true),
    BUL: stripes(['#fff', '#00966e', '#d62612']),
    GRE: stripes(['#0d5eaf', '#fff', '#0d5eaf']),
    CRO: stripes(['#ff0000', '#fff', '#171796']),
    SRB: stripes(['#c6363c', '#0c4076', '#fff']),
    SLO: stripes(['#fff', '#005da4', '#ed1c24']),
    BIH: stripes(['#002395', '#ffd100', '#002395']),
    AUT: stripes(['#ef3340', '#fff', '#ef3340']),
    SUI: stripes(['#ff0000', '#fff', '#ff0000']),
    IRL: stripes(['#169b62', '#fff', '#ff883e'], true),
    RUS: stripes(['#fff', '#0039a6', '#d52b1e']),
    JPN: stripes(['#fff', '#bc022d', '#fff']),
    KOR: stripes(['#fff', '#cd2e3a', '#fff']),
    CHN: stripes(['#de2910', '#ffde00', '#de2910']),
    AUS: stripes(['#00008b', '#fff', '#00008b']),
    IRN: stripes(['#239f40', '#fff', '#da0000']),
    KSA: stripes(['#006c35', '#fff', '#006c35']),
    ISR: stripes(['#fff', '#0038b8', '#fff']),
    ITA: stripes(['#009246', '#fff', '#ce2b37'], true),
    IDN: stripes(['#ef3340', '#fff']),
    DOM: stripes(['#fff', '#002d62', '#ce1126']),
    CPV: stripes(['#003893', '#fff', '#cf2027']),
    GEO: stripes(['#fff', '#ff0000', '#fff']),
    ARM: stripes(['#d90012', '#0033a0', '#f2a800']),
    AZE: stripes(['#00b5e2', '#ef3340', '#509e2f']),
    KAZ: stripes(['#00afca', '#ffd100', '#00afca']),
    UZB: stripes(['#1eb53a', '#0099b5', '#ce1126']),
    MLI: stripes(['#14b53a', '#fcd116', '#ce1126'], true),
    GUI: stripes(['#ce1126', '#fcd116', '#009460'], true),
    COD: stripes(['#007fff', '#f7d618', '#ce1021']),
    ANG: stripes(['#cc092f', '#000', '#cc092f']),
    ZAM: stripes(['#198a00', '#ef7d00', '#000']),
    ZIM: stripes(['#319208', '#ffd200', '#de2010']),
    EST: stripes(['#0072ce', '#000', '#fff']),
    LAT: stripes(['#9e3039', '#fff', '#9e3039']),
    LIT: stripes(['#fdb913', '#006a44', '#c1272d']),
    MKD: stripes(['#d20000', '#ffe600', '#d20000']),
    ALB: stripes(['#e41e20', '#000', '#e41e20']),
    MNE: stripes(['#c40308', '#d3ae3b', '#c40308']),
    MDA: stripes(['#003da5', '#ffd100', '#c1272d']),
    LUX: stripes(['#ed2939', '#fff', '#00a1de']),
    MLT: stripes(['#fff', '#cf142b'], true),
    CRC: stripes(['#002b7f', '#fff', '#ce1126']),
    PAN: stripes(['#fff', '#d21034', '#005293']),
    JAM: stripes(['#000', '#fed100', '#009b3a']),
    CAN: stripes(['#ff0000', '#fff', '#ff0000'], true),
    HON: stripes(['#0073cf', '#fff', '#0073cf']),
    SCG: stripes(['#003893', '#fff', '#de0000'])
  };
  const aliases = {
    ENG: 'ING', GBR: 'ING', UK: 'ING', DEU: 'ALE', GER: 'ALE', NED: 'HOL', NLD: 'HOL', NET: 'HOL',
    DNK: 'DEN', HRV: 'CRO', CHE: 'SUI', ROU: 'ROM', GRC: 'GRE', UKR: 'UCR', URY: 'URU', YUG: 'SCG',
    FRY: 'SCG', TCH: 'CZE', SVN: 'SLO', DZA: 'ALG', GLP: 'FRA',
    ES: 'ESP', FR: 'FRA', BE: 'BEL', NL: 'HOL', DE: 'ALE', UA: 'UCR', PT: 'POR', UY: 'URU',
    BR: 'BRA', GB: 'ING', IT: 'ITA', AR: 'ARG', CO: 'COL', CL: 'CHI', PE: 'PER', EC: 'ECU',
    VE: 'VEN', PY: 'PAR', BO: 'BOL', MX: 'MEX', US: 'USA', NG: 'NGA', CM: 'CMR', SN: 'SEN',
    GH: 'GHA', CI: 'CIV', DZ: 'ALG', TN: 'TUN', EG: 'EGY', ZA: 'RSA', SE: 'SWE', NO: 'NOR',
    DK: 'DEN', FI: 'FIN', IS: 'ISL', PL: 'POL', CZ: 'CZE', SK: 'SVK', HU: 'HUN', RO: 'ROM',
    BG: 'BUL', GR: 'GRE', HR: 'CRO', RS: 'SRB', SI: 'SLO', BA: 'BIH', AT: 'AUT', CH: 'SUI',
    IE: 'IRL', RU: 'RUS', JP: 'JPN', KR: 'KOR', CN: 'CHN', AU: 'AUS', IR: 'IRN', SA: 'KSA',
    IL: 'ISR', ID: 'IDN', DO: 'DOM', CV: 'CPV', GE: 'GEO', AM: 'ARM', AZ: 'AZE', KZ: 'KAZ',
    UZ: 'UZB', ML: 'MLI', GN: 'GUI', CD: 'COD', AO: 'ANG', ZM: 'ZAM', ZW: 'ZIM', EE: 'EST',
    LV: 'LAT', LT: 'LIT', MK: 'MKD', AL: 'ALB', ME: 'MNE', MD: 'MDA', LU: 'LUX', MT: 'MLT',
    CR: 'CRC', PA: 'PAN', JM: 'JAM', CA: 'CAN', HN: 'HON',
    SPAIN: 'ESP', ESPANA: 'ESP', BRASIL: 'BRA', BELGIUM: 'BEL', BELGICA: 'BEL', FRANCE: 'FRA',
    FRANCIA: 'FRA', GERMANY: 'ALE', ALEMANIA: 'ALE', ENGLAND: 'ING', INGLATERRA: 'ING',
    NETHERLANDS: 'HOL', HOLANDA: 'HOL', PORTUGAL: 'POR', TURQUIA: 'TUR', UCRANIA: 'UCR',
    MOROCCO: 'MAR', MARRUECOS: 'MAR', CAMERUN: 'CMR', ARGELIA: 'ALG', ITALIA: 'ITA',
    CROACIA: 'CRO', GRECIA: 'GRE', IRLANDA: 'IRL', ESCOCIA: 'SCO', GALES: 'WAL',
    SUIZA: 'SUI', POLONIA: 'POL', NORUEGA: 'NOR', SUECIA: 'SWE', DINAMARCA: 'DEN',
    FINLANDIA: 'FIN', ISLANDIA: 'ISL', RUMANIA: 'ROM', BULGARIA: 'BUL', AUSTRIA: 'AUT'
  };
  const normalize = value => String(value || '').normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  const neutral = '<svg viewBox="0 0 24 16"><rect width="24" height="16" fill="#334155"/><rect x="1" y="1" width="22" height="14" fill="none" stroke="#64748b" stroke-width="1" stroke-dasharray="3 2"/></svg>';
  const resolve = value => {
    const raw = String(value || '').trim();
    const parts = raw.split(/[\s,/|]+/).map(normalize).filter(Boolean);
    parts.push(normalize(raw));
    for (const part of parts) {
      const code = aliases[part] || (flags[part] ? part : '');
      if (code && flags[code]) return { code, known: true };
    }
    return { code: '', known: false };
  };
  const escape = value => String(value).replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[char]);
  const html = value => {
    const result = resolve(value);
    const title = String(value || '').trim() || 'nacionalidad sin evidencia';
    return `<span class="flag${result.known ? '' : ' flag--unknown'}" title="${escape(title)}">${flags[result.code] || neutral}</span>`;
  };

  root.PCFFlagIcons = Object.freeze({ html, resolve });
})(window);
