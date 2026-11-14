// SVG-Zeichenbausteine im Heinzistan-Look (nach referenz_code: engine.js / scenes_land4.js)
export const INK = '#1c1a2e';
export const GRN = '#2f7a3a';
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
export const rect = (x, y, w, h, fill, r = 0, sw = 6, stroke = INK, extra = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" ${extra}/>`;
export const circ = (x, y, r, fill, sw = 6, stroke = INK, extra = '') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" ${extra}/>`;
export const g = (inner, tr = '', extra = '') => `<g ${tr ? `transform="${tr}"` : ''} ${extra}>${inner}</g>`;
export function rnd(seed) { let s = seed * 9301 + 49297; return () => { s = (s * 9301 + 49297) % 233280; return s / 233280; }; }
export const hash = str => { let h = 2166136261; for (const c of String(str)) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };

export const DEFS = `<defs>
<filter id="b8" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="8"/></filter>
<filter id="b20" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="20"/></filter>
<filter id="b45" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="45"/></filter>
<linearGradient id="skyDay" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4f55a8"/><stop offset=".6" stop-color="#c48fd0"/><stop offset="1" stop-color="#ffc592"/></linearGradient>
<linearGradient id="skyNight" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#141433"/><stop offset=".6" stop-color="#23204a"/><stop offset="1" stop-color="#3b2f63"/></linearGradient>
<radialGradient id="vig" cx="50%" cy="50%" r="75%"><stop offset="55%" stop-color="#000" stop-opacity="0"/><stop offset="100%" stop-color="#000" stop-opacity=".5"/></radialGradient>
<radialGradient id="plaza" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#b3abcc"/><stop offset="1" stop-color="#8f88ad"/></radialGradient>
<pattern id="cob" width="44" height="26" patternUnits="userSpaceOnUse"><path d="M0 13h44M22 0v13M0 0v0M11 13v13M33 13v13" stroke="${INK}" stroke-opacity=".18" stroke-width="2"/></pattern>
<linearGradient id="grassG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5f9e55"/><stop offset="1" stop-color="#3f7a3d"/></linearGradient>
</defs>`;

// ---------- Himmel ----------
export function sky() {
  let s = `<rect id="skyD" x="0" y="0" width="1080" height="1920" fill="url(#skyDay)"/><rect id="skyN" x="0" y="0" width="1080" height="1920" fill="url(#skyNight)" opacity="0"/>`;
  const r = rnd(5); let st = '';
  for (let i = 0; i < 50; i++) st += `<circle class="star" style="animation-delay:${(r() * 3).toFixed(2)}s" cx="${(r() * 1080).toFixed(0)}" cy="${(260 + r() * 520).toFixed(0)}" r="${(1.5 + r() * 2.5).toFixed(1)}" fill="#fff"/>`;
  s += `<g id="stars" opacity="0">${st}</g>`;
  // Sonne
  let ry = '';
  for (let i = 0; i < 12; i++) ry += `<path d="M0 -110 L-16 -230 L16 -230Z" fill="#ffd77a" opacity=".55" transform="rotate(${i * 30})"/>`;
  s += `<g id="sun" transform="translate(860,560)"><g class="spin">${ry}</g><circle r="150" fill="#ffe9a8" opacity=".35" filter="url(#b45)"/><circle r="84" fill="#ffd23f" stroke="${INK}" stroke-width="6"/><circle cx="-22" cy="-24" r="30" fill="#fff" opacity=".35"/></g>`;
  s += `<g id="moon" transform="translate(860,560)" opacity="0"><circle r="70" fill="#f4f1d0" stroke="${INK}" stroke-width="6"/><circle cx="-28" cy="-20" r="64" fill="#141433" opacity=".35"/></g>`;
  // Wolken
  [[200, 640, 1, 60], [640, 760, .7, 90], [930, 860, .8, 75]].forEach(([x, y, sc, dur], i) => {
    s += `<g class="cloud" style="animation-duration:${dur}s;animation-delay:-${i * 20}s"><g transform="translate(${x},${y}) scale(${sc})"><ellipse rx="150" ry="34" fill="#fff" opacity=".55"/><ellipse cx="-60" cy="-22" rx="80" ry="34" fill="#fff" opacity=".55"/><ellipse cx="50" cy="-28" rx="90" ry="40" fill="#fff" opacity=".55"/></g></g>`;
  });
  // Vögel
  [[300, 560], [380, 600], [600, 500]].forEach(([x, y], i) => s += `<path class="bird" style="animation-delay:${i * .3}s" d="M${x - 18} ${y} Q${x - 8} ${y - 10} ${x} ${y} Q${x + 8} ${y - 10} ${x + 18} ${y}" stroke="${INK}" stroke-width="5" fill="none" stroke-linecap="round"/>`);
  // Hügel hinten
  s += `<path d="M-50 930 Q200 790 460 880 Q700 770 1130 910 L1130 1010 L-50 1010Z" fill="#5f7d6e"/>`;
  return s;
}

// ---------- Boden / Dorfplatz ----------
export function ground(cx, cy) {
  let s = `<rect x="-50" y="880" width="1200" height="1100" fill="url(#grassG)"/>`;
  // Grashalme
  const r = rnd(11);
  for (let i = 0; i < 90; i++) { const x = r() * 1080, y = 900 + r() * 1000; s += `<path d="M${x} ${y} l-6 -14 M${x} ${y} l0 -18 M${x} ${y} l6 -14" stroke="#2f5f2c" stroke-width="3" opacity=".35"/>`; }
  return s;
}

export function plaza(cx, cy, rx, ry) {
  let s = `<ellipse cx="${cx}" cy="${cy + 10}" rx="${rx + 14}" ry="${ry + 10}" fill="#000" opacity=".18"/>`;
  s += `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="url(#plaza)" stroke="${INK}" stroke-width="6"/>`;
  s += `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="url(#cob)"/>`;
  // Straßen in 4 Richtungen
  return s;
}

export function roads(cx, cy, len) {
  let s = '';
  for (const a of [-90, 0, 90, 180, -45, 45, 135, -135]) {
    const rad = a * Math.PI / 180, w = (a % 90 === 0) ? 54 : 34;
    const x2 = cx + Math.cos(rad) * len, y2 = cy + Math.sin(rad) * len * .5;
    s += `<line x1="${cx}" y1="${cy}" x2="${x2}" y2="${y2}" stroke="#7d7598" stroke-width="${w}" stroke-linecap="round"/><line x1="${cx}" y1="${cy}" x2="${x2}" y2="${y2}" stroke="url(#cob)" stroke-width="${w}"/>`;
  }
  return s;
}

// ---------- Rathaus ----------
export function rathaus(umbau = false) {
  const roof = umbau ? '#d4a017' : '#2f9a4a', roofD = umbau ? '#9a7410' : '#1e6a33';
  let s = `<ellipse cx="0" cy="8" rx="260" ry="30" fill="#000" opacity=".25" filter="url(#b8)"/>`;
  s += rect(-230, -300, 460, 300, '#fbf3e2', 6, 7, '#6b4a33');
  s += `<path d="M-270 -280 L0 -500 L270 -280Z" fill="${roof}" stroke="${INK}" stroke-width="7" stroke-linejoin="round"/><path d="M-250 -282 L0 -486" stroke="#fff" stroke-width="7" opacity=".25"/><path d="M-200 -320 H200 M-150 -365 H150 M-100 -410 H100" stroke="#000" stroke-width="5" opacity=".15"/>`;
  s += rect(-28, -620, 56, 140, '#efe6da', 3, 6) + `<path d="M-40 -620 L0 -700 L40 -620Z" fill="${roofD}" stroke="${INK}" stroke-width="6"/>` + circ(0, -575, 18, '#ffd23f', 5);
  s += circ(0, -370, 34, '#ffe27a', 6) + `<path d="M0 -400 V-340 M-30 -370 H30" stroke="#6b4a33" stroke-width="5"/>`;
  for (const x of [-190, -110, 50, 130]) s += rect(x, -250, 60, 80, '#ffe27a', 6, 6, '#6b4a33') + `<path d="M${x + 30} -250 v80 M${x} -210 h60" stroke="#6b4a33" stroke-width="5"/>`;
  s += `<path d="M-50 0 V-110 Q0 -160 50 -110 V0Z" fill="#8a5a3b" stroke="${INK}" stroke-width="6"/>` + circ(30, -55, 6, '#ffd23f', 2);
  s += rect(-150, -140, 300, 0, 'none', 0, 0);
  // Schild
  s += g(rect(-120, -40, 240, 64, GRN, 12, 6) + `<rect x="-112" y="-32" width="224" height="18" rx="6" fill="#fff" opacity=".2"/><text x="0" y="8" font-family="var(--fH)" font-size="40" fill="#fff" text-anchor="middle">RATHAUS</text>`, 'translate(0,-160) rotate(-2)');
  // Flagge
  s += `<line x1="200" y1="-300" x2="200" y2="-470" stroke="${INK}" stroke-width="7"/><g class="flag"><path d="M200 -470 h90 v56 h-90z" fill="#fff" stroke="${INK}" stroke-width="5"/><path d="M200 -470 h90 v18 h-90z" fill="${GRN}"/><path d="M200 -432 h90 v18 h-90z" fill="${GRN}"/></g>`;
  return s;
}

// ---------- Häuser (Stufen 0–5) ----------
const ROOFS = [['#c94b4b', '#8f2f33'], ['#3a8fb8', '#235a78'], ['#7a6fa8', '#4b4378'], ['#e0a040', '#a86a1e'], ['#2f9a4a', '#1e6a33'], ['#e84393', '#a3215f']];
const WALLS = ['#fbf3e2', '#f6e3c8', '#e9f1f7', '#fdeee4'];
const win = (x, y, w, h, lit) => (lit ? `<rect x="${x - 6}" y="${y - 6}" width="${w + 12}" height="${h + 12}" fill="#ffe27a" opacity=".25" filter="url(#b8)"/>` : '') + rect(x, y, w, h, lit ? '#ffe27a' : '#9fc6e6', 5, 5, '#6b4a33') + `<path d="M${x + w / 2} ${y} v${h} M${x} ${y + h / 2} h${w}" stroke="#6b4a33" stroke-width="5"/>`;
const door = (x, w, h, col = '#8a5a3b') => `<path d="M${x - w / 2} 0 V${-h + w / 2} Q${x} ${-h - w / 4} ${x + w / 2} ${-h + w / 2} V0Z" fill="${col}" stroke="${INK}" stroke-width="5"/>` + circ(x + w / 4, -h / 2, 4, '#ffd23f', 2);
const roofTri = (w, y0, h, c1, c2, id) => `<path d="M${-w} ${y0} L0 ${y0 - h} L${w} ${y0}Z" fill="${c1}" stroke="${INK}" stroke-width="6" stroke-linejoin="round"/><path d="M${-w + 18} ${y0 - 4} L0 ${y0 - h + 12}" stroke="#fff" stroke-width="5" opacity=".25"/><path d="M${-w * .6} ${y0 - h * .35} H${w * .6}" stroke="#000" stroke-width="4" opacity=".15"/>`;
const chimney = (x, y, lvl) => rect(x, y, 30, 60, '#a0564a', 3, 5) + `<g class="smoke"><circle cx="${x + 15}" cy="${y - 14}" r="10" fill="#fff" opacity=".5"/><circle cx="${x + 22}" cy="${y - 40}" r="14" fill="#fff" opacity=".35"/></g>`;
const bushes = (w) => circ(-w, -8, 22, '#3f8f5f', 5) + circ(w, -8, 22, '#3f8f5f', 5) + circ(-w + 6, -14, 5, '#e84a5f', 0) + circ(w - 6, -12, 5, '#ffd23f', 0);

// Stufe (0–9) → Grundform (0–5) + Zusätze
const LEVEL_DRAW = [[0], [1], [1, 'big'], [2], [2, 'brick'], [3], [3, 'timber'], [4], [4, 'manor'], [5]];

// ---------- Haus-Stile (Chat: "ich will ein Militärhaus") ----------
// pal = Farben von Wand und Dach; label = Schild auf dem Dach; flag = Fähnchen auf der Spitze
const STYLE_DEF = {
  militaer:  { pal: { wall: '#707f4a', roof: ['#434f2c', '#323c20'] }, label: 'KASERNE', flag: ['#5b6b36', '⭐'], base: 'sandsack' },
  bauernhof: { pal: { wall: '#b8412f', roof: ['#7b4b2a', '#5d381f'] }, label: 'BAUERNHOF', flag: ['#e9c75a', '🐓'], base: 'heu' },
  doener:    { pal: { wall: '#f6eedd', roof: ['#d63a3a', '#a82a2a'] }, label: 'DÖNER', flag: ['#d63a3a', '🥙'], band: 'markise' },
  burg:      { pal: { wall: '#b9b4a8', roof: ['#7a6fa8', '#5d5388'] }, label: 'BURG', flag: ['#d63a3a', '🛡️'], band: 'zinnen' },
  pirat:     { pal: { wall: '#6b4a33', roof: ['#2b2433', '#1b1622'] }, label: 'PIRATEN', flag: ['#1b1622', '☠️'], base: 'anker' },
  eis:       { pal: { wall: '#e8f5ff', roof: ['#9fd3f2', '#74b9e0'] }, label: 'IGLU', flag: ['#74b9e0', '❄️'], band: 'schnee', base: 'schneemann' },
};
// halbe Breite, Oberkante der Wand, Dachspitze je Grundform
const DIMS = { 1: [70, -90, -160], 2: [90, -130, -222], 3: [100, -220, -322], 4: [160, -170, -310], 5: [220, -300, -470] };

function decorate(style, base, scale = 1) {
  const D = STYLE_DEF[style];
  const [w0, top0, apex0] = DIMS[base] || DIMS[2];
  const w = w0 * scale, top = top0 * scale, apex = apex0 * scale;
  let s = '';
  if (D.band === 'zinnen') for (let x = -w; x < w - 10; x += 36) s += `<rect x="${x + 2}" y="${top - 18}" width="22" height="20" fill="#b9b4a8" stroke="${INK}" stroke-width="4"/>`;
  if (D.band === 'markise') for (let i = 0, x = -w - 6; x < w + 6; i++, x += (2 * w + 12) / 8) s += `<path d="M${x} ${top + 4} h${(2 * w + 12) / 8} v26 q-${(2 * w + 12) / 16} 12 -${(2 * w + 12) / 8} 0z" fill="${i % 2 ? '#fff' : '#d63a3a'}" stroke="${INK}" stroke-width="4"/>`;
  if (D.band === 'schnee') s += `<ellipse cx="0" cy="${top - 6}" rx="${w + 12}" ry="16" fill="#fff" stroke="${INK}" stroke-width="4"/><ellipse cx="${-w * .4}" cy="${top + 8}" rx="14" ry="10" fill="#fff"/><ellipse cx="${w * .5}" cy="${top + 10}" rx="18" ry="11" fill="#fff"/>`;
  if (D.base === 'sandsack') for (const sx of [-1, 1]) for (let k = 0; k < 2; k++) s += `<ellipse cx="${sx * (w + 22 - k * 16)}" cy="${-12 - k * 18}" rx="22" ry="12" fill="#d9c58a" stroke="${INK}" stroke-width="4"/>`;
  if (D.base === 'heu') s += `<circle cx="${-w - 28}" cy="-26" r="26" fill="#e9c75a" stroke="${INK}" stroke-width="5"/><path d="M${-w - 46} -26 h36 M${-w - 28} -44 v36" stroke="#a8862a" stroke-width="3"/><text x="${w + 26}" y="-4" font-size="46" text-anchor="middle">🐄</text>`;
  if (D.base === 'anker') s += `<text x="${w + 24}" y="-6" font-size="46" text-anchor="middle">⚓</text><text x="${-w - 24}" y="-6" font-size="40" text-anchor="middle">💣</text>`;
  if (D.base === 'schneemann') s += `<text x="${w + 26}" y="-4" font-size="52" text-anchor="middle">⛄</text>`;
  // Schild auf dem Dach
  const sy = top - (top - apex) * 0.38, sw = Math.max(54, Math.min(w * 1.25, 150)), fs = D.label.length > 7 ? 15 : 18;
  s += `<rect x="${-sw / 2}" y="${sy - 14}" width="${sw}" height="26" rx="7" fill="#fff" stroke="${INK}" stroke-width="4"/><text x="0" y="${sy + 5}" font-family="var(--fH)" font-size="${fs}" fill="${INK}" text-anchor="middle">${D.label}</text>`;
  // Fähnchen auf der Spitze
  s += `<path d="M0 ${apex} v-56" stroke="${INK}" stroke-width="5"/><path d="M0 ${apex - 56} h46 l-12 15 l12 15 h-46z" fill="${D.flag[0]}" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/><text x="20" y="${apex - 36}" font-size="20" text-anchor="middle">${D.flag[1]}</text>`;
  return s;
}

/** Haus zeichnen; (0,0) = Mitte unten. Stufen 0–9: Zelt … Schloss. style: z. B. 'militaer' (nur ab Stufe 1) */
export function house(level, seed = 1, lit = false, style = 'standard') {
  const [base, extra] = LEVEL_DRAW[Math.max(0, Math.min(9, level))];
  const sd = base >= 1 ? STYLE_DEF[style] : null;
  let s = houseBase(base, seed, lit, extra, sd?.pal);
  if (extra === 'big') s = `<g transform="scale(1.25)">${s}</g>` + (sd ? decorate(style, base, 1.25) : '') + circ(-110, -8, 16, '#3f8f5f', 4) + `<path d="M60 0 v-30 M80 0 v-30 M100 0 v-30 M50 -20 h60" stroke="#8c5428" stroke-width="5"/>`;
  else if (sd) s += decorate(style, base);
  if (extra === 'manor') s = g(rect(-60, -130, 120, 130, '#fbf3e2', 4, 6, '#6b4a33') + `<path d="M-72 -124 L0 -180 L72 -124Z" fill="#7a6fa8" stroke="${INK}" stroke-width="6"/>` + win(-30, -100, 60, 50, lit), 'translate(-215,0) scale(.8)') +
    g(rect(-60, -130, 120, 130, '#fbf3e2', 4, 6, '#6b4a33') + `<path d="M-72 -124 L0 -180 L72 -124Z" fill="#7a6fa8" stroke="${INK}" stroke-width="6"/>` + win(-30, -100, 60, 50, lit), 'translate(215,0) scale(.8)') + s +
    circ(-120, -175, 10, '#ffd23f', 4) + circ(120, -175, 10, '#ffd23f', 4);
  return s;
}

function houseBase(level, seed, lit, extra, pal = null) {
  const [c1, c2] = pal?.roof || ROOFS[seed % ROOFS.length];
  const wall = pal?.wall || (extra === 'brick' ? '#c8644a' : WALLS[(seed >> 3) % WALLS.length]);
  let s = `<ellipse cx="0" cy="4" rx="${[60, 80, 110, 130, 170, 230][level]}" ry="14" fill="#000" opacity=".25"/>`;
  switch (level) {
    case 0: // Zelt
      s += `<path d="M-70 0 L0 -110 L70 0Z" fill="${c1}" stroke="${INK}" stroke-width="6" stroke-linejoin="round"/><path d="M0 -110 L-14 0 L14 0Z" fill="${c2}" stroke="${INK}" stroke-width="4"/><path d="M0 -110 L0 -130" stroke="${INK}" stroke-width="5"/><path d="M0 -130 l22 7 l-22 7z" fill="#fff" stroke="${INK}" stroke-width="3"/>`;
      break;
    case 1: // Hütte
      s += rect(-70, -90, 140, 90, pal?.wall || '#b8763e', 4, 6) + [-60, -36, -12].map(y => `<path d="M-70 ${y} H70" stroke="#8c5428" stroke-width="4"/>`).join('');
      s += `<path d="M-92 -84 L0 -160 L92 -84Z" fill="${pal?.roof?.[0] || '#8c6a3a'}" stroke="${INK}" stroke-width="6" stroke-linejoin="round"/><path d="M-80 -92 L0 -150" stroke="#e9cf8a" stroke-width="6" opacity=".6"/>`;
      s += door(-30, 34, 60, '#6b3f1f') + win(14, -70, 38, 34, lit);
      break;
    case 2: // Haus
      s += rect(-90, -130, 180, 130, wall, 4, 6, '#6b4a33') + roofTri(112, -122, 100, c1, c2);
      if (extra === 'brick') for (let y = -110; y < 0; y += 22) s += `<path d="M-88 ${y} H88" stroke="#8f3f2c" stroke-width="3" opacity=".6"/>` + [0, 1, 2, 3].map(k => `<path d="M${-70 + k * 46 + (y / 22 % 2 ? 23 : 0)} ${y} v-22" stroke="#8f3f2c" stroke-width="3" opacity=".5"/>`).join('');
      s += chimney(40, -220, 2) + door(0, 40, 72) + win(-76, -110, 42, 42, lit) + win(34, -110, 42, 42, lit) + bushes(105);
      break;
    case 3: // Stadthaus (2 Stockwerke)
      s += rect(-100, -220, 200, 220, wall, 4, 6, '#6b4a33') + `<path d="M-100 -112 H100" stroke="#6b4a33" stroke-width="7"/>` + roofTri(124, -212, 110, c1, c2);
      if (extra === 'timber') s += `<path d="M-100 -220 L-30 -112 M100 -220 L30 -112 M-100 -112 L-30 0 M100 -112 L30 0 M-30 -220 V0 M30 -220 V0" stroke="#5a3a22" stroke-width="9" fill="none"/>`;
      s += chimney(48, -320, 3) + door(0, 44, 80) + win(-82, -94, 42, 44, lit) + win(40, -94, 42, 44, lit) + win(-82, -196, 42, 44, lit) + win(-21, -196, 42, 44, lit) + win(40, -196, 42, 44, lit);
      s += rect(-60, -110, 120, 12, '#8a5a3b', 3, 4) + bushes(118);
      break;
    case 4: // Villa
      s += rect(-160, -170, 320, 170, wall, 6, 6, '#6b4a33') + rect(-70, -260, 140, 100, wall, 4, 6, '#6b4a33');
      s += `<path d="M-185 -164 L-60 -240 L60 -240 L185 -164Z" fill="${c1}" stroke="${INK}" stroke-width="6" stroke-linejoin="round"/>` + roofTri(92, -252, 90, c1, c2);
      for (const x of [-120, -40, 40]) s += `<rect x="${x + 22}" y="-120" width="14" height="120" fill="#fff" stroke="${INK}" stroke-width="4"/>`;
      s += door(0, 50, 92, '#6b3f1f') + win(-140, -150, 50, 48, lit) + win(90, -150, 50, 48, lit) + win(-25, -236, 50, 44, lit);
      s += rect(-180, -6, 360, 10, '#d9cfb8', 2, 3) + bushes(185) + `<rect x="${-16}" y="-310" width="32" height="40" fill="#ffd23f" stroke="${INK}" stroke-width="4"/>`;
      break;
    case 5: { // Schloss
      const st = '#d8d2c6';
      s += rect(-150, -220, 300, 220, st, 4, 6) + rect(-220, -300, 90, 300, st, 4, 6) + rect(130, -300, 90, 300, st, 4, 6);
      for (const x of [-220, 130]) { s += `<path d="M${x - 10} -296 L${x + 45} -380 L${x + 100} -296Z" fill="${c1}" stroke="${INK}" stroke-width="6" stroke-linejoin="round"/>`; s += win(x + 25, -250, 40, 50, true); }
      for (let i = 0; i < 6; i++) s += rect(-150 + i * 52, -246, 36, 30, st, 2, 5);
      s += rect(-40, -330, 80, 120, st, 4, 6) + `<path d="M-52 -326 L0 -410 L52 -326Z" fill="${c1}" stroke="${INK}" stroke-width="6"/>` + `<line x1="0" y1="-410" x2="0" y2="-470" stroke="${INK}" stroke-width="5"/><path d="M0 -470 h44 v26 h-44z" fill="#ffd23f" stroke="${INK}" stroke-width="4"/>`;
      s += `<path d="M-46 0 V-90 Q0 -140 46 -90 V0Z" fill="#6b3f1f" stroke="${INK}" stroke-width="6"/>` + win(-120, -170, 46, 52, true) + win(74, -170, 46, 52, true);
      s += `<text x="0" y="-210" font-size="54" text-anchor="middle">👑</text>`;
      break;
    }
  }
  return s;
}

// ---------- Gebaute Ziele ----------
export function goalBuilding(id) {
  const sign = (t, col) => g(rect(-110, -30, 220, 56, col, 10, 5) + `<text x="0" y="12" font-family="var(--fH)" font-size="32" fill="#fff" text-anchor="middle">${esc(t)}</text>`, 'translate(0,24)');
  switch (id) {
    case 'mauer': { let s = ''; for (let i = 0; i < 7; i++) for (let j = 0; j < 3; j++) s += rect(-210 + i * 60 + (j % 2) * 30, -30 - j * 30, 60, 30, '#b5654a', 2, 4); return s + sign('MAUER', '#b5654a'); }
    case 'markt': return [-120, 0, 120].map((x, i) => g(rect(-50, -70, 100, 70, '#fbf3e2', 4, 5) + [0, 1, 2, 3].map(k => `<path d="M${-50 + k * 25} -90 h25 v20 q-12 10 -25 0z" fill="${k % 2 ? '#fff' : ['#d63a3a', '#3a6df0', '#ffd23f'][i]}" stroke="${INK}" stroke-width="3"/>`).join('') + `<text x="0" y="-20" font-size="34" text-anchor="middle">${['🍎', '🥖', '🧀'][i]}</text>`, `translate(${x},0)`)).join('') + sign('MARKT', '#d63a3a');
    case 'freibad': return `<ellipse cx="0" cy="-30" rx="200" ry="50" fill="#5fc8f0" stroke="${INK}" stroke-width="6"/><ellipse cx="-40" cy="-40" rx="90" ry="14" fill="#fff" opacity=".4"/>` + rect(150, -150, 10, 120, '#fff', 2, 4) + rect(150, -150, 60, 10, '#fff', 2, 4) + sign('FREIBAD', '#3a6df0');
    case 'krankenhaus': return rect(-140, -200, 280, 200, '#fff', 6, 6) + rect(-30, -180, 60, 60, '#d63a3a', 4, 0) + `<path d="M0 -175 v50 M-25 -150 h50" stroke="#fff" stroke-width="14"/>` + [-110, 60].map(x => win(x, -100, 50, 50, true)).join('') + sign('KRANKENHAUS', '#d63a3a');
    case 'fussball': return rect(-200, -90, 400, 90, '#4fa86f', 6, 6) + `<path d="M0 -90 v90 M-200 -45 h0" stroke="#fff" stroke-width="5"/><circle cx="0" cy="-45" r="22" fill="none" stroke="#fff" stroke-width="5"/>` + rect(-200, -66, 20, 42, 'none', 0, 5, '#fff') + rect(180, -66, 20, 42, 'none', 0, 5, '#fff') + sign('FUSSBALL', GRN);
    case 'flughafen': return rect(-200, -40, 400, 40, '#5a5f73', 4, 5) + `<path d="M-180 -20 h360" stroke="#fff" stroke-width="5" stroke-dasharray="26 18"/><text x="40" y="-60" font-size="100" text-anchor="middle">✈️</text>` + rect(-180, -150, 60, 110, '#e9f1f7', 4, 5) + sign('FLUGHAFEN', '#3a6df0');
    default: return '';
  }
}

/** Kleines Gebäude für Like-Ziele (Hühnerstall, Spielplatz …) */
export function smallBuilding(name, icon, seed = 3) {
  const [c1, c2] = ROOFS[seed % ROOFS.length];
  return `<ellipse cx="0" cy="4" rx="150" ry="16" fill="#000" opacity=".25"/>` + rect(-110, -120, 220, 120, '#fdeee4', 6, 6, '#6b4a33') +
    `<path d="M-135 -114 L0 -200 L135 -114Z" fill="${c1}" stroke="${INK}" stroke-width="6" stroke-linejoin="round"/>` +
    `<text x="0" y="-30" font-size="70" text-anchor="middle">${icon}</text>` +
    g(rect(-120, -28, 240, 52, '#e84393', 10, 5) + `<text x="0" y="10" font-family="var(--fH)" font-size="${name.length > 10 ? 26 : 32}" fill="#fff" text-anchor="middle">${esc(name.toUpperCase())}</text>`, 'translate(0,26)');
}

// ---------- Figuren (nach person() aus engine.js, vereinfacht) ----------
/** Präsident: Anzug + grün-weiße Schärpe. Mund hat id="mouth" zur Animation. feet at (0,0), ~560 hoch */
export function president() {
  const skin = '#f1c29a', suit = '#2b3550';
  let s = '';
  s += rect(-52, -190, 44, 170, '#1f2538', 10, 7) + rect(8, -190, 44, 170, '#1f2538', 10, 7);
  s += rect(-66, -38, 62, 38, '#3b2a1e', 14, 7) + rect(4, -38, 62, 38, '#3b2a1e', 14, 7);
  // Arme
  s += `<g class="armL">${g(rect(-20, 0, 40, 150, suit, 18, 7) + circ(0, 160, 22, skin, 7), 'translate(-86,-370) rotate(10)')}</g>`;
  s += `<g class="armR">${g(rect(-20, 0, 40, 150, suit, 18, 7) + circ(0, 160, 22, skin, 7), 'translate(86,-370) rotate(-10)')}</g>`;
  s += rect(-82, -385, 164, 215, suit, 34, 7);
  s += `<path d="M-30 -385 L0 -330 L30 -385Z" fill="#fff" stroke="${INK}" stroke-width="5"/><path d="M0 -372 L-12 -350 L0 -280 L12 -350Z" fill="#d63a3a" stroke="${INK}" stroke-width="4"/>`;
  // Schärpe
  s += `<path d="M-78 -380 L-46 -385 L80 -210 L80 -180 Z" fill="${GRN}" stroke="${INK}" stroke-width="5"/><path d="M-60 -382 L-50 -383 L80 -200 L80 -194Z" fill="#fff"/>`;
  s += circ(52, -232, 18, '#ffd23f', 5);
  // Kopf
  const hy = -480;
  s += circ(-98, hy + 8, 18, skin, 6) + circ(98, hy + 8, 18, skin, 6) + circ(0, hy, 100, skin, 7);
  s += `<path d="M-100 ${hy - 5} Q-104 ${hy - 108} 0 ${hy - 104} Q104 ${hy - 108} 100 ${hy - 5} Q80 ${hy - 55} 0 ${hy - 60} Q-80 ${hy - 55} -100 ${hy - 5}Z" fill="#5a3a22" stroke="${INK}" stroke-width="6"/>`;
  // Augen
  s += `<g class="eyes"><ellipse cx="-38" cy="${hy + 10}" rx="22" ry="26" fill="#fff" stroke="${INK}" stroke-width="5"/><ellipse cx="38" cy="${hy + 10}" rx="22" ry="26" fill="#fff" stroke="${INK}" stroke-width="5"/><circle cx="-36" cy="${hy + 14}" r="12" fill="${INK}"/><circle cx="40" cy="${hy + 14}" r="12" fill="${INK}"/></g>`;
  s += `<path d="M-62 ${hy - 34} l36 -8 M62 ${hy - 34} l-36 -8" stroke="${INK}" stroke-width="7" stroke-linecap="round"/>`;
  s += `<ellipse cx="-62" cy="${hy + 40}" rx="14" ry="8" fill="#ff8f8f" opacity=".5"/><ellipse cx="62" cy="${hy + 40}" rx="14" ry="8" fill="#ff8f8f" opacity=".5"/>`;
  // Mund (wird per JS geöffnet)
  s += `<g transform="translate(0,${hy + 58})"><ellipse id="mouth" cx="0" cy="0" rx="26" ry="5" fill="#5a1d24" stroke="${INK}" stroke-width="6"/><path id="smile" d="M-26 -2 q26 18 52 0" stroke="${INK}" stroke-width="6" fill="none" stroke-linecap="round"/></g>`;
  return s;
}

/** Don Sero (Hut, Anzug, Rose) – für Ereignisse */
export function donSero() {
  const skin = '#f1c29a', suit = '#1b1b24';
  let s = rect(-52, -190, 44, 170, suit, 10, 7) + rect(8, -190, 44, 170, suit, 10, 7) + rect(-66, -38, 62, 38, '#111', 14, 7) + rect(4, -38, 62, 38, '#111', 14, 7);
  s += g(rect(-20, 0, 40, 150, suit, 18, 7) + circ(0, 160, 22, skin, 7), 'translate(-86,-370) rotate(12)') + g(rect(-20, 0, 40, 150, suit, 18, 7) + circ(0, 160, 22, skin, 7), 'translate(86,-370) rotate(-12)');
  s += rect(-82, -385, 164, 215, suit, 34, 7) + `<path d="M0 -392 L-16 -372 L0 -290 L16 -372Z" fill="#d63a3a" stroke="${INK}" stroke-width="4"/><text x="52" y="-330" font-size="40">🌹</text>`;
  const hy = -480;
  s += circ(0, hy, 100, skin, 7) + `<path d="M-70 ${hy + 40} Q0 ${hy + 120} 70 ${hy + 40}" fill="none" stroke="#5a4a3a" stroke-width="22" stroke-dasharray="3 6" opacity=".55"/>`;
  s += `<ellipse cx="-38" cy="${hy + 10}" rx="22" ry="20" fill="#fff" stroke="${INK}" stroke-width="5"/><ellipse cx="38" cy="${hy + 10}" rx="22" ry="20" fill="#fff" stroke="${INK}" stroke-width="5"/><circle cx="-30" cy="${hy + 14}" r="11" fill="${INK}"/><circle cx="46" cy="${hy + 14}" r="11" fill="${INK}"/>`;
  s += `<path d="M-62 ${hy - 30} l40 14 M62 ${hy - 30} l-40 14" stroke="${INK}" stroke-width="7" stroke-linecap="round"/><path d="M-30 ${hy + 54} q30 20 60 0" stroke="${INK}" stroke-width="7" fill="none" stroke-linecap="round"/>`;
  s += `<ellipse cx="0" cy="-585" rx="130" ry="26" fill="#1b1b24" stroke="${INK}" stroke-width="6"/><path d="M-84 -590 Q-80 -680 0 -676 Q80 -680 84 -590Z" fill="#1b1b24" stroke="${INK}" stroke-width="6"/><path d="M-84 -606 H84" stroke="#d63a3a" stroke-width="14"/>`;
  return s;
}

export function lamp() { return `<circle class="lampGlow" cx="0" cy="-250" r="80" fill="#ffe27a" opacity="0" filter="url(#b20)"/>` + rect(-6, -240, 12, 240, '#2b2f3a', 3, 4) + rect(-22, -280, 44, 44, '#ffe27a', 6, 5) + `<path d="M-30 -280 L0 -306 L30 -280Z" fill="#2b2f3a" stroke="${INK}" stroke-width="4"/>`; }
export function tree(col = '#3f8f5f') { return `<ellipse cx="0" cy="4" rx="70" ry="12" fill="#000" opacity=".2"/><rect x="-14" y="-60" width="28" height="64" fill="#6b4a2b" stroke="${INK}" stroke-width="5"/>` + circ(0, -110, 70, col, 6) + circ(-40, -80, 44, col, 6) + circ(42, -84, 46, col, 6) + circ(-14, -130, 22, '#fff', 0, INK, 'opacity=".15"'); }
export { esc };
