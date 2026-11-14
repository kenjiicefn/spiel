import * as D from './draw.js';

const $ = id => document.getElementById(id);
const P = new URLSearchParams(location.search);
const DEBUG = P.has('debug');
const fmt = n => Math.round(n).toLocaleString('de-DE');
const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const stage = $('stage');
if (P.has('transparent')) document.body.classList.add('transparent');

// ---------- Skalierung auf Fenstergröße ----------
function fit() {
  const s = Math.min(innerWidth / 1080, innerHeight / 1920);
  stage.style.transform = `translate(${(innerWidth - 1080 * s) / 2}px,${(innerHeight - 1920 * s) / 2}px) scale(${s})`;
}
addEventListener('resize', fit); fit();

// ---------- Statische Szene ----------
const CX = 540, CY = 1120, SQ = 0.34, HS = 0.95;
$('defs').innerHTML = D.DEFS;
$('skyL').innerHTML = D.sky();
$('figure').innerHTML = D.president();
$('don').innerHTML = D.donSero();

// ---------- Dorf-Geometrie ----------
const RING0 = 720, RINGD = 300, SPACING = 300;
const ringCache = [];
function ringInfo(k) {
  while (ringCache.length <= k) {
    const i = ringCache.length, r = RING0 + i * RINGD, n = Math.floor(2 * Math.PI * r / SPACING);
    let step = Math.round(n * 0.382); while (gcd(step, n) !== 1) step++;
    ringCache.push({ r, n, step, start: (i ? ringCache[i - 1].start + ringCache[i - 1].n : 0) });
  }
  return ringCache[k];
}
const gcd = (a, b) => (b ? gcd(b, a % b) : a);
function slotPos(slot) {
  let k = 0;
  for (;;) {
    const R = ringInfo(k);
    if (slot < R.start + R.n) {
      const j = slot - R.start;
      const idx = (j * R.step) % R.n; // gleichmäßig verteilt füllen
      const a = (idx / R.n) * Math.PI * 2 + k * 0.41 + 0.2;
      return { wx: Math.cos(a) * R.r, wy: Math.sin(a) * R.r, ring: k };
    }
    k++;
  }
}
const GOAL_POS = { mauer: [-430, -250], markt: [430, -230], rathaus: [0, -60], freibad: [-440, 210], krankenhaus: [470, 190], fussball: [0, 420], flughafen: [0, -470] };
let LIKE_INFO = {};
const TREES = [[-900, -150], [930, -80], [-760, 380], [800, 420], [-300, -620], [320, -640]];

let camX = 0, camY = 0, spotCam = null; // spotCam = {x, y, z} während Spotlight
let zoom = 0.75, zoomTarget = 0.75, villageKey = '', items = [], maxR = RING0;
let night = false;
const pendingAnim = new Map(); // id -> 'pop' | 'up'  (wartet, bis das Haus im Zustand auftaucht)
const pendingAt = new Map();

function toScreen(wx, wy, z = zoom) {
  return { x: CX + (wx - camX) * z, y: CY + (wy - camY) * SQ * z, s: z * HS * (1 + (wy / 3000) * 0.25) };
}

function buildVillage(st) {
  const H = st.houses, gebaut = st.game.gebaut;
  const key = JSON.stringify([H.list.map(h => [h.id, buildOverride.get(h.id) ?? h.level, h.slot, h.label, h.top, h.name, h.style]), gebaut, night, H.weitere]);
  if (key === villageKey) return;
  villageKey = key;
  items = [];
  maxR = RING0 - 100;
  for (const h of H.list) {
    if (h.slot == null) continue;
    const p = slotPos(h.slot);
    maxR = Math.max(maxR, RINGD * p.ring + RING0);
    items.push({ kind: 'house', id: h.id, wx: p.wx, wy: p.wy, base: (buildOverride.get(h.id) ?? h.level) >= 8 ? 1.15 : 1, svg: D.house(buildOverride.get(h.id) ?? h.level, D.hash(h.id), night, h.style), h });
  }
  items.push({ kind: 'rathaus', id: '_rathaus', wx: 0, wy: -60, base: .95, svg: D.rathaus(gebaut.includes('rathaus')) });
  for (const id of gebaut) if (id !== 'rathaus' && GOAL_POS[id]) items.push({ kind: 'goal', id: 'goal-' + id, wx: GOAL_POS[id][0], wy: GOAL_POS[id][1], base: 1, svg: D.goalBuilding(id) });
  // Like-Gebäude: zweiter Ring direkt um den Platz
  const likeIds = gebaut.filter(id => !GOAL_POS[id]);
  likeIds.forEach((id, i) => { const a = -Math.PI / 2 + (i + .5) * (Math.PI * 2 / Math.max(6, likeIds.length)) + .3, r = 520; const z = (LIKE_INFO[id] || {}); items.push({ kind: 'goal', id: 'like-' + id, wx: Math.cos(a) * r, wy: Math.sin(a) * r, base: .85, svg: D.smallBuilding(z.name || id, z.icon || '🏠', i) }); });
  TREES.forEach(([x, y], i) => items.push({ kind: 'tree', id: 'tree' + i, wx: x * (maxR / 900), wy: y * (maxR / 900), base: 1.1, svg: D.tree(i % 2 ? '#3f8f5f' : '#4fa86f') }));
  [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b], i) => items.push({ kind: 'lamp', id: 'lamp' + i, wx: a * 330, wy: b * 300, base: .9, svg: D.lamp() }));
  items.sort((a, b) => a.wy - b.wy);
  $('village').innerHTML = items.map(it => {
    const anim = pendingAnim.get(it.id);
    return `<g class="h ${anim || ''}" data-id="${esc(it.id)}"><g class="inner">${it.svg}</g></g>`;
  }).join('') + `<rect class="nightShade" x="-100" y="0" width="1300" height="1920" fill="#0b0a2a" pointer-events="none"/>`;
  // Namensschilder
  const lbl = [];
  for (const it of items) {
    if (it.kind !== 'house' || !it.h.label) continue;
    const big = it.h.level >= 7, cls = `tagLbl${it.h.top ? ' top' : ''}${big ? ' big' : ''}${pendingAnim.has(it.id) ? ' fresh' : ''}`;
    const ic = st.game.stile?.[it.h.style]?.icon, name = (it.h.top ? '👑 ' : '') + (ic ? ic + ' ' : '') + it.h.name;
    const w = Math.min(320, measure(name, big ? 24 : 21) + 26);
    lbl.push(`<g class="${cls}" data-id="${esc(it.id)}"><rect x="${-w / 2}" y="-15" width="${w}" height="34" rx="12"/><text x="0" y="9" text-anchor="middle">${esc(name)}</text></g>`);
  }
  if (H.weitere > 0) lbl.push(`<g class="tagLbl" data-id="_more"><rect x="-210" y="-17" width="420" height="38" rx="14"/><text x="0" y="10" text-anchor="middle">und ${fmt(H.weitere)} weitere Einwohner</text></g>`);
  $('labels').innerHTML = lbl.join('');
  zoomTarget = Math.max(0.08, Math.min(0.9, 540 / (maxR + 40)));
  layout();
  if (site) hideItem(site.id, true);
  // Bau-Effekte
  let fxCount = 0; // bei vielen gleichzeitigen Häusern nur die ersten paar mit Effekt (flüssig bleiben)
  for (const [id, kind] of [...pendingAnim]) {
    const it = items.find(x => x.id === id);
    if (it) {
      if (fxCount++ < 6 && $('fxLayer').childElementCount < 120) { const p = toScreen(it.wx, it.wy); construction(p.x, p.y); confetti(p.x, p.y - 40, kind === 'pop' ? 22 : 16); }
      pendingAnim.delete(id);
    }
    else if (Date.now() - (pendingAt.get(id) || 0) > 5000) pendingAnim.delete(id);
  }
}

const mctx = document.createElement('canvas').getContext('2d');
function measure(t, size) { mctx.font = `700 ${size}px Poppins, 'Segoe UI', Arial`; return mctx.measureText(t).width; }

function layout() {
  const gEls = $('village').children;
  for (let i = 0; i < items.length; i++) {
    const it = items[i], p = toScreen(it.wx, it.wy), el = gEls[i];
    if (el) el.setAttribute('transform', `translate(${p.x.toFixed(1)},${p.y.toFixed(1)}) scale(${(p.s * it.base).toFixed(4)})`);
  }
  if (site) { const sg = $('siteG'); if (sg) { const p = toScreen(site.wx, site.wy); sg.setAttribute('transform', `translate(${p.x.toFixed(1)},${p.y.toFixed(1)}) scale(${(p.s * site.base).toFixed(4)})`); } }
  const byId = new Map(items.map(it => [it.id, it]));
  for (const el of $('labels').children) {
    const id = el.dataset.id;
    if (id === '_more') { el.setAttribute('transform', `translate(540,${CY + (maxR + 120) * SQ * zoom + 30})`); continue; }
    const it = byId.get(id);
    if (it) { const p = toScreen(it.wx, it.wy); el.setAttribute("transform", `translate(${Math.max(80, Math.min(1000, p.x)).toFixed(1)},${(p.y + 22).toFixed(1)})`); }
  }
  if (!$('plazaG')) $('groundL').innerHTML = D.ground() + `<g id="plazaG"><g transform="scale(1,${SQ})">${D.roads(0, 0, 9000)}</g>${D.plaza(0, 0, 400, 400 * SQ)}</g>`;
  $('plazaG').setAttribute('transform', `translate(${(CX - camX * zoom).toFixed(1)},${(CY - camY * SQ * zoom).toFixed(1)}) scale(${zoom.toFixed(4)})`);
}

// ---------- Zeltplatz (Zuschauer ohne Follow) ----------
let campKey = '';
function buildCamp(tents) {
  const key = tents.map(t => t.id).join(',');
  if (key === campKey) return;
  campKey = key;
  let s = '';
  tents.forEach((t, i) => {
    const x = 70 + i * 85 + (i % 2) * 10, y = 1560 + (i % 2) * 30;
    s += `<g transform="translate(${x},${y}) scale(.45)">${D.house(0, D.hash(t.id))}</g>`;
  });
  $('campL').innerHTML = s;
}

// ---------- Kamera / Mund / Tag-Nacht ----------
let analyser = null, audioCtx = null, audioEl = null, speakingUntil = 0, audioPlaying = false;
const buf = new Uint8Array(512);
function frame(t) {
  const tz = spotCam ? spotCam.z : zoomTarget, tx = spotCam ? spotCam.x : 0, ty = spotCam ? spotCam.y : 0;
  if (Math.abs(tz - zoom) > 0.0008 || Math.abs(tx - camX) > 0.5 || Math.abs(ty - camY) > 0.5) {
    const k = spotCam ? 0.07 : 0.04;
    zoom += (tz - zoom) * k; camX += (tx - camX) * k; camY += (ty - camY) * k; layout();
  }
  // Mund
  let open = 0;
  if (audioPlaying && analyser) {
    analyser.getByteTimeDomainData(buf);
    let sum = 0; for (let i = 0; i < buf.length; i++) { const v = (buf[i] - 128) / 128; sum += v * v; }
    open = Math.min(1, Math.sqrt(sum / buf.length) * 5);
  } else if (Date.now() < speakingUntil) {
    open = Math.abs(Math.sin(t / 70)) * 0.7 * (0.6 + 0.4 * Math.sin(t / 230));
  }
  const m = $('mouth'), sm = $('smile');
  if (m) { m.setAttribute('ry', (4 + open * 30).toFixed(1)); m.setAttribute('rx', (24 + open * 6).toFixed(1)); sm.style.opacity = open > 0.12 ? 0 : 1; m.style.opacity = open > 0.12 ? 1 : 0; }
  $('speaker').classList.toggle('talk', open > 0.05);
  kasseTick();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

function updateNight() {
  const forced = P.get('night');
  const n = forced != null ? forced !== '0' : (Math.floor(Date.now() / 60000) % 16) >= 11; // 11 Min Tag, 5 Min Nacht
  if (n !== night) { night = n; stage.classList.toggle('night', n); villageKey = ''; }
}

// ---------- Effekte ----------
function confetti(x, y, n = 30, spread = 1) {
  const cols = ['#ffd23f', '#2f9a4a', '#d63a3a', '#3a6df0', '#fff', '#ff8fb1'];
  for (let i = 0; i < n; i++) {
    const e = document.createElement('div');
    e.className = 'conf';
    e.style.left = x + 'px'; e.style.top = y + 'px'; e.style.background = cols[i % cols.length];
    $('fxLayer').appendChild(e);
    const a = Math.random() * Math.PI * 2, v = (180 + Math.random() * 320) * spread;
    e.animate([{ transform: 'translate(0,0) rotate(0)', opacity: 1 }, { transform: `translate(${Math.cos(a) * v}px,${Math.sin(a) * v * 0.7 + 260}px) rotate(${Math.random() * 720}deg)`, opacity: 0 }],
      { duration: 1400 + Math.random() * 900, easing: 'cubic-bezier(.2,.7,.4,1)' }).onfinish = () => e.remove();
  }
}
function construction(x, y) {
  for (let i = 0; i < 10; i++) {
    const e = document.createElement('div'); e.className = 'dust';
    const r = 20 + Math.random() * 30; e.style.width = e.style.height = r + 'px'; e.style.left = (x - r / 2) + 'px'; e.style.top = (y - r / 2) + 'px';
    $('fxLayer').appendChild(e);
    e.animate([{ transform: 'scale(.3)', opacity: .9 }, { transform: `translate(${(Math.random() - .5) * 160}px,${-Math.random() * 70}px) scale(1.6)`, opacity: 0 }], { duration: 1100 }).onfinish = () => e.remove();
  }
  const h = document.createElement('div'); h.className = 'hammer'; h.textContent = '🔨'; h.style.left = (x + 20) + 'px'; h.style.top = (y - 110) + 'px';
  $('fxLayer').appendChild(h); setTimeout(() => h.remove(), 1600);
}
function fireworks() { for (let i = 0; i < 5; i++) setTimeout(() => confetti(150 + Math.random() * 780, 650 + Math.random() * 300, 40, 1.2), i * 350); }

// ---------- Banner & Ticker ----------
const bannerQ = [];
let bannerBusy = false;
function banner(top, main, sub, cls = '', ms = 4500) { bannerQ.push({ top, main, sub, cls, ms }); if (bannerQ.length > 4) bannerQ.splice(1, 1); nextBanner(); }
function nextBanner() {
  if (bannerBusy || !bannerQ.length) return;
  bannerBusy = true;
  if (spotBusy) endSpot();
  const b = bannerQ.shift(), el = $('banner');
  el.className = b.cls; $('bTop').textContent = b.top; $('bMain').textContent = b.main; $('bSub').textContent = b.sub || '';
  const ml = Array.from(b.main).length; $('bMain').style.fontSize = (ml > 22 ? 52 : ml > 15 ? 64 : 84) + 'px';
  void el.offsetWidth; el.style.animation = 'none'; void el.offsetWidth; el.style.animation = '';
  setTimeout(() => { el.className = 'hidden'; bannerBusy = false; setTimeout(nextBanner, 250); }, b.ms);
}
const toastQ = [];
let toastBusy = false;
function toast(kind, icon, text, sub) { toastQ.push({ kind, icon, text, sub }); if (toastQ.length > 6) toastQ.shift(); nextToast(); }
function nextToast() {
  if (toastBusy || !toastQ.length) return;
  toastBusy = true;
  const t = toastQ.shift(), el = document.createElement('div');
  el.className = 'toast ' + t.kind;
  el.innerHTML = `<div class="ic">${t.icon}</div><div class="tx">${esc(t.text)}</div>${t.sub ? `<div class="sub">${esc(t.sub)}</div>` : ''}`;
  $('toasts').appendChild(el);
  const fast = toastQ.length > 2;
  if (fast) el.style.animationDelay = '0s, 1.2s';
  setTimeout(() => { toastBusy = false; nextToast(); }, fast ? 1300 : 2200);
  setTimeout(() => el.remove(), fast ? 1700 : 3900);
}

const ROMAN = ['0', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];
const REASON_TXT = { likes: ['durch Likes ❤', '❤'], vote: ['durchs Abstimmen 🗳', '🗳'], follow: ['durch Folgen', '＋'], teilen: ['durch Teilen 📣', '📣'] };

// ---------- Geld sichtbar machen ----------
function coinsFly(x, y, n = 6) {
  const kb = $('konto'); if (!kb) return;
  const tx = 540, ty = 700; // Mitte des Kontos (Stage-Koordinaten)
  for (let i = 0; i < n; i++) {
    const c = document.createElement('div'); c.className = 'coin'; c.textContent = '🪙';
    c.style.left = (x - 23 + (Math.random() - .5) * 120) + 'px'; c.style.top = (y - 23 + (Math.random() - .5) * 80) + 'px';
    $('fxLayer').appendChild(c);
    const dx = tx - parseFloat(c.style.left) - 23, dy = ty - parseFloat(c.style.top) - 23;
    c.animate([{ transform: 'translate(0,0) scale(1)', opacity: 1 }, { transform: `translate(${dx * .4}px,${dy * .4 - 120}px) scale(1.2)`, opacity: 1, offset: .45 }, { transform: `translate(${dx}px,${dy}px) scale(.5)`, opacity: .9 }],
      { duration: 900 + i * 70, delay: i * 60, easing: 'ease-in', fill: 'forwards' }).onfinish = () => { c.remove(); kb.classList.remove('glow'); void kb.offsetWidth; kb.classList.add('glow'); };
  }
}
function kassePlus(n) {
  const e = document.createElement('div'); e.className = 'kp'; e.textContent = `+${fmt(n)} €`;
  $('kassePlus').appendChild(e); setTimeout(() => e.remove(), 1700);
}

// ---------- Laufband ----------
let tickIdx = 0, tickAt = 0;
function ticker(g) {
  if (Date.now() - tickAt < (g.laufbandWechselSek || 8) * 1000) return;
  tickAt = Date.now();
  const v = { follow: fmt(g.geld?.follow ?? 0), like: fmt(g.geld?.like ?? 0), share: fmt(g.geld?.share ?? 0),
    restZiel: g.ziel ? fmt(Math.max(0, g.ziel.kosten - g.kasse)) : null, ziel: g.ziel ? `${g.ziel.icon} ${g.ziel.name}` : null,
    restLikes: g.likeZiel ? fmt(Math.max(0, g.likeZiel.likes - g.likeZiel.stand)) : null, likeZiel: g.likeZiel ? `${g.likeZiel.icon} ${g.likeZiel.name}` : null };
  const list = (g.laufband || []).filter(t => !/\{(\w+)\}/.test(t.replace(/\{(\w+)\}/g, (m, k) => (v[k] == null ? m : ''))));
  if (!list.length) return;
  const t = list[tickIdx++ % list.length].replace(/\{(\w+)\}/g, (m, k) => v[k]);
  const el = $('tText'); const icon = Array.from(t)[0];
  $('ticker').querySelector('.tIcon').textContent = /\p{Extended_Pictographic}/u.test(icon) ? icon : '💰';
  el.textContent = /\p{Extended_Pictographic}/u.test(icon) ? t.slice(icon.length).trim() : t;
  el.classList.remove('in'); void el.offsetWidth; el.classList.add('in');
}

// ---------- Hausbesichtigung: Kamera besucht ab und zu ein Haus ----------
let tourAt = Date.now() + (P.has('tourtest') ? 2500 : 15000), tourOn = false;
function tour(st) {
  const now = Date.now();
  if (tourOn && now > tourAt) { tourOn = false; $('tour').classList.add('hidden'); if (!spotBusy) spotCam = null; tourAt = now + 9000; return; }
  if (tourOn || now < tourAt || spotBusy || bannerBusy || st.show.phase !== 'pause') return;
  const list = (st.game.groessteHaeuser || []).concat(st.houses.list.filter(h => h.level >= 1).slice(-8));
  if (!list.length) { tourAt = now + 5000; return; }
  const h = list[Math.floor(Math.random() * list.length)];
  const full = st.houses.list.find(x => x.id === h.id); if (!full || full.slot == null) { tourAt = now + 3000; return; }
  const p = slotPos(full.slot);
  spotCam = { x: p.wx, y: p.wy + 200, z: Math.min(1.15, Math.max(zoomTarget * 1.6, .9)) };
  $('tourName').textContent = 'Hier wohnt @' + h.name;
  const lvlName = h.levelName || st.game.stufen?.[h.level]?.name || '';
  const sn = st.game.stile?.[full.style]?.name;
  $('tourSub').textContent = `Stufe ${ROMAN[h.level] || ''} · ${sn || lvlName}`;
  const el = $('tour'); el.classList.remove('hidden'); el.style.animation = 'none'; void el.offsetWidth; el.style.animation = '';
  tourOn = true; tourAt = now + 5500;
}

// ---------- "Wo ist mein Haus?": Kamera fliegt zum Haus des Zuschauers ----------
function locate(u, tries = 0) {
  if (spotBusy || bannerBusy) { if (tries < 45) setTimeout(() => locate(u, tries + 1), 800); return; }
  const full = lastState?.houses.list.find(h => h.id === u.id);
  if (!full || full.slot == null) return;
  const p = slotPos(full.slot);
  spotCam = { x: p.wx, y: p.wy + 200, z: Math.min(1.15, Math.max(zoomTarget * 1.6, .9)) };
  $('tourName').textContent = 'Hier wohnt @' + u.name;
  const sn = lastState?.game?.stile?.[full.style]?.name;
  $('tourSub').textContent = `Stufe ${ROMAN[full.level] || ''} · ${sn || lastState?.game?.stufen?.[full.level]?.name || ''}`;
  const el = $('tour'); el.classList.remove('hidden'); el.style.animation = 'none'; void el.offsetWidth; el.style.animation = '';
  tourOn = true; tourAt = Date.now() + 7000;
  for (const l of $('labels').children) l.classList.toggle('fresh', l.dataset.id === u.id);
}

// ---------- Spotlight: Kamera fliegt zum Haus, große Stufen-Anzeige ----------
const spotQ = new Map(); // userId -> letzter Spot (neuere ersetzen ältere)
let spotBusy = false, spotUntil = 0;
const STUFEN = () => lastState?.game?.stufen || [];
// Bau-Override: Solange ein Ausbau in der Warteschlange ist, zeigt das Dorf noch das ALTE Haus.
// Erst die Bau-Sequenz auf dem Grundstück zeigt den Wechsel alt → neu.
const buildOverride = new Map(); // userId -> alte Stufe
let site = null;                 // laufende Bau-Sequenz auf dem Grundstück
function queueSpot(f) {
  const prev = spotQ.get(f.user.id);
  if (prev) { f.plus += prev.plus; f.from = Math.min(prev.from ?? f.from ?? f.user.level, f.from ?? f.user.level); f.later = prev.later && f.later; spotQ.delete(f.user.id); }
  spotQ.set(f.user.id, f);
  if (f.from != null && f.user.level > f.from) { if (!buildOverride.has(f.user.id)) buildOverride.set(f.user.id, f.from); pendingAnim.delete(f.user.id); villageKey = ''; }
  if (spotQ.size > 5) { const old = spotQ.keys().next().value; spotQ.delete(old); buildOverride.delete(old); villageKey = ''; }
  nextSpot();
}
let spotTimer = 0;
const SPOT_MS = 7400;
const siteTimers = [];
let siteRaf = 0;
const later = (ms, fn) => siteTimers.push(setTimeout(fn, ms));

function dust(x, y) {
  for (let i = 0; i < 8; i++) {
    const e = document.createElement('div'); e.className = 'dust';
    const r = 26 + Math.random() * 34; e.style.width = e.style.height = r + 'px'; e.style.left = (x - r / 2) + 'px'; e.style.top = (y - r / 2) + 'px'; e.style.zIndex = 9;
    $('fxLayer').appendChild(e);
    e.animate([{ transform: 'scale(.3)', opacity: .9 }, { transform: `translate(${(Math.random() - .5) * 220}px,${-Math.random() * 90}px) scale(1.7)`, opacity: 0 }], { duration: 1000 }).onfinish = () => e.remove();
  }
}
/** Mitte und Unterkante des Baugrundstücks in Bühnen-Koordinaten (für Staub/Konfetti) */
function siteBox() {
  const el = document.querySelector('#siteG .sNew'); if (!el) return null;
  const b = el.getBoundingClientRect(), s = stage.getBoundingClientRect(), k = s.width / 1080;
  return { x: (b.left + b.width / 2 - s.left) / k, bottom: (b.bottom - s.top) / k, top: (b.top - s.top) / k, w: b.width / k };
}
function hideItem(id, on) {
  const i = items.findIndex(it => it.id === id), el = i >= 0 ? $('village').children[i] : null;
  if (el) el.style.opacity = on ? 0 : '';
}

/**
 * Bau-Sequenz direkt auf dem Grundstück im Dorf:
 * Kamera fliegt hin → Gerüst + Kran → altes Haus fällt zusammen → neues Haus wächst von unten nach oben (Hammer, Staub) → Gerüst weg → FERTIG
 */
function startSite(u, from) {
  const full = lastState?.houses?.list?.find(h => h.id === u.id);
  if (!full || full.slot == null) return false;
  const p = slotPos(full.slot), base = u.level >= 8 ? 1.15 : 1, seed = D.hash(u.id);
  site = { id: u.id, wx: p.wx, wy: p.wy, base };
  $('siteL').innerHTML = `<g id="siteG"><defs><clipPath id="siteClip"><rect id="siteClipR" x="-400" y="40" width="800" height="1"/></clipPath></defs>`
    + `<g class="sOld">${D.house(from, seed, night, u.style)}</g>`
    + `<g class="sNew" clip-path="url(#siteClip)">${D.house(u.level, seed, night, u.style)}</g>`
    + `<g class="sScaf" opacity="0"></g><g class="sTop"></g></g>`;
  const g = $('siteG'), bb = g.querySelector('.sNew').getBBox();
  hideItem(u.id, true);
  // Zoom so, dass das neue Haus etwa 260 Pixel hoch ist; Kamera mittig aufs Grundstück
  const hz = bb.height * base * HS * (1 + (p.wy / 3000) * 0.25);
  spotCam = { x: p.wx, y: p.wy, z: Math.max(0.45, Math.min(1.45, 260 / hz)) };
  // Gerüst aus der Größe des neuen Hauses
  const L = bb.x - 18, R = bb.x + bb.width + 18, T = bb.y - 24;
  let sc = `<g stroke="#7a5a2a" stroke-width="8" stroke-linecap="round" fill="none"><path d="M${L} 6 V${T} M${R} 6 V${T}"/>`;
  for (let y = -44; y > T; y -= 48) sc += `<path d="M${L} ${y} H${R}"/>`;
  sc += `<path d="M${L} 6 L${R} ${T} M${R} 6 L${L} ${T}" stroke-width="4" opacity=".7"/></g>`;
  sc += `<g transform="translate(${L - 8},-30)"><rect x="-70" y="-17" width="140" height="34" rx="8" fill="#ffd23f" stroke="#1c1a2e" stroke-width="5"/><text x="0" y="8" font-family="var(--fH)" font-size="22" text-anchor="middle" fill="#1c1a2e">BAUSTELLE</text></g>`;
  g.querySelector('.sScaf').innerHTML = sc;
  g.querySelector('.sTop').innerHTML = `<text class="sCrane" x="${R + 70}" y="10" font-size="130" text-anchor="middle" opacity="0">🏗️</text><text class="sHam" x="${R - 20}" y="${(bb.y + 0) / 2}" font-size="72" text-anchor="middle" opacity="0" style="transform-box:fill-box;transform-origin:80% 80%">🔨</text>`
    + `<g class="sDone" opacity="0" style="transform-box:fill-box;transform-origin:50% 50%"><rect x="-120" y="${bb.y / 2 - 30}" width="240" height="60" rx="14" fill="#2f9a4a" stroke="#1c1a2e" stroke-width="6"/><text x="0" y="${bb.y / 2 + 14}" font-family="var(--fH)" font-size="42" text-anchor="middle" fill="#fff">✔ FERTIG!</text></g>`;
  layout();
  const clip = $('siteClipR'), yTop = bb.y - 70;
  const setClip = y => { clip.setAttribute('y', y); clip.setAttribute('height', Math.max(1, 60 - y)); };
  setClip(40);
  const scaf = g.querySelector('.sScaf'), crane = g.querySelector('.sCrane'), ham = g.querySelector('.sHam'), old = g.querySelector('.sOld'), done = g.querySelector('.sDone'), nw = g.querySelector('.sNew');
  old.style.transformBox = 'fill-box'; old.style.transformOrigin = '50% 100%';
  nw.style.transformBox = 'fill-box'; nw.style.transformOrigin = '50% 100%';
  const burst = n => { const b = siteBox(); if (b && spotBusy) dust(b.x + (Math.random() - .5) * b.w * .6, b.bottom - 20); if (n > 1) later(260, () => burst(n - 1)); };
  // 1,4 s: Gerüst, Kran, Schild
  later(1400, () => {
    scaf.animate([{ opacity: 0, transform: 'translateY(-60px)' }, { opacity: 1, transform: 'none' }], { duration: 600, easing: 'ease-out', fill: 'forwards' });
    crane.animate([{ opacity: 0, transform: 'translateX(80px)' }, { opacity: 1, transform: 'none' }], { duration: 700, fill: 'forwards' });
    burst(1);
  });
  // 2,4 s: altes Haus fällt zusammen, neues wächst
  later(2400, () => {
    old.animate([{ opacity: 1, transform: 'scaleY(1)' }, { opacity: 0, transform: 'scaleY(.15)' }], { duration: 500, easing: 'ease-in', fill: 'forwards' });
    burst(2);
    ham.animate([{ opacity: 1 }, { opacity: 1 }], { duration: 3000, fill: 'forwards' });
    ham.animate([{ transform: 'rotate(-35deg)' }, { transform: 'rotate(25deg)' }], { duration: 260, iterations: 12, direction: 'alternate', easing: 'ease-in-out' });
    const t0 = performance.now(), RISE = 3200;
    const step = now => {
      const t = Math.min(1, (now - t0) / RISE), e = t * t * (3 - 2 * t);
      setClip(40 + (yTop - 40) * e);
      nw.style.transform = `translateX(${Math.sin(now / 45) * (1 - t) * 2.5}px)`; // Hämmern lässt das Haus leicht wackeln
      if (t < 1) siteRaf = requestAnimationFrame(step); else { setClip(yTop - 200); nw.style.transform = ''; }
    };
    siteRaf = requestAnimationFrame(step);
    for (const ms of [500, 1200, 1900, 2600]) later(ms, () => burst(1));
  });
  // 5,8 s: fertig – Gerüst weg, Stempel, Konfetti
  later(5800, () => {
    scaf.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 600, fill: 'forwards' });
    crane.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 600, fill: 'forwards' });
    ham.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300, fill: 'forwards' });
    done.animate([{ opacity: 0, transform: 'scale(.3)' }, { opacity: 1, transform: 'scale(1.15)', offset: .6 }, { opacity: 1, transform: 'scale(1)' }], { duration: 600, fill: 'forwards' });
    nw.animate([{ filter: 'drop-shadow(0 0 0 #ffe27a)' }, { filter: 'drop-shadow(0 0 26px #ffe27a)' }, { filter: 'drop-shadow(0 0 0 #ffe27a)' }], { duration: 1400 });
    $('spTitle').textContent = 'Fertig!';
    const b = siteBox(); if (b) confetti(b.x, b.top + 40, 40);
  });
  return true;
}
function endSite() {
  siteTimers.splice(0).forEach(clearTimeout); cancelAnimationFrame(siteRaf);
  if (site) hideItem(site.id, false);
  $('siteL').innerHTML = ''; site = null;
}
function endSpot() {
  clearTimeout(spotTimer); $('spot').classList.add('hidden'); spotCam = null; spotBusy = false;
  const id = site?.id ?? curSpotId;
  endSite();
  if (id != null && buildOverride.delete(id)) villageKey = ''; // jetzt zeigt das Dorf das neue Haus
}
let curSpotId = null;
function nextSpot() {
  if (spotBusy || !spotQ.size) return;
  if (bannerBusy) { setTimeout(nextSpot, 800); return; } // Banner hat Vorrang
  const phase = lastState?.show?.phase;
  if (phase && phase !== 'pause') { // während Abstimmung nur kleiner Hinweis, keine Kamerafahrt
    for (const [id, f] of [...spotQ]) {
      if (f.later) continue; // wird in der nächsten Pause groß gezeigt
      if (f.newLevel) toast('top', '🔨', `${f.user.name} baut aus: ${f.user.levelName}`, '');
      spotQ.delete(id); if (buildOverride.delete(id)) { villageKey = ''; pendingAnim.set(id, 'up'); pendingAt.set(id, Date.now()); }
    }
    return;
  }
  const [id, f] = spotQ.entries().next().value;
  // Neues Haus ist erst mit dem nächsten Zustand da: kurz warten, sonst gibt es nichts zu bauen
  if (f.user.level > (f.from ?? f.user.level) && !lastState?.houses?.list?.some(h => h.id === id) && (f.tries = (f.tries || 0) + 1) < 12) { setTimeout(nextSpot, 250); return; }
  spotQ.delete(id);
  spotBusy = true; curSpotId = id;
  const u = f.user, r = REASON_TXT[f.reason] || REASON_TXT.likes;
  const from = f.from ?? u.level, built = u.level > from, names = STUFEN();
  $('tour').classList.add('hidden');
  const nm = i => names[i]?.name || '';
  $('spTitle').textContent = built ? (from === 0 ? 'Neues Zuhause' : 'Haus wird ausgebaut') : 'Danke fürs Folgen!';
  $('spSub').textContent = built ? `${nm(from)} → ${nm(u.level)}` : `${u.levelName} · ${r[0]}`;
  $('spAv').textContent = Array.from(u.name)[0]?.toUpperCase() || '?';
  $('spName').textContent = '@' + u.name;
  $('spBadge').textContent = f.geld ? `+${fmt(f.geld)} € Kasse` : `${r[1]} +${fmt(f.plus)}`; $('spBadge').className = 'badge ' + f.reason;
  if (f.geld) { coinsFly(540, 700, Math.min(12, 3 + Math.round(f.geld / 20))); }
  $('spPts').textContent = `${fmt(u.points || 0)} Baupunkte`;
  $('spNext').textContent = u.next ? `noch ${fmt(u.next.rest)} bis ${u.next.name}` : 'höchste Stufe!';
  const el = $('spot'); el.classList.remove('hidden'); el.style.animation = 'none'; void el.offsetWidth; el.style.animation = '';
  let total = 3800;
  if (built && startSite(u, from)) total = SPOT_MS;
  else if (u.slot != null) { const p = slotPos(u.slot); spotCam = { x: p.wx, y: p.wy + 200, z: Math.min(1.15, Math.max(zoomTarget * 1.6, 0.9)) }; }
  else spotCam = null;
  for (const el2 of $('labels').children) el2.classList.toggle('fresh', el2.dataset.id === u.id);
  spotTimer = setTimeout(() => { endSpot(); setTimeout(nextSpot, 600); }, total);
}
const REASON = { hunger: 'Heinzistan ist verhungert!', chaos: 'Totales Chaos in Heinzistan!', don: 'Don Sero hat übernommen!', kasse: 'Die Staatskasse ist leer!' };
const lastSpotLevel = new Map();
function onFx(f) {
  switch (f.type) {
    case 'houseNew': pendingAnim.set(f.user.id, 'pop'); pendingAt.set(f.user.id, Date.now()); break;
    case 'locate': locate(f.user); break;
    case 'houseUp': pendingAnim.set(f.user.id, 'up'); pendingAt.set(f.user.id, Date.now()); break;
    case 'built': toast('top', '🔨', [f.neu ? `${fmt(f.neu)} neue${f.neu === 1 ? 's Haus' : ' Häuser'} gebaut` : '', f.ausgebaut ? `${fmt(f.ausgebaut)} ${f.ausgebaut === 1 ? 'Haus' : 'Häuser'} ausgebaut` : ''].filter(Boolean).join(' · '), ''); break;
    case 'spot': f.newLevel = lastSpotLevel.get(f.user.id) !== f.user.level; lastSpotLevel.set(f.user.id, f.user.level); queueSpot(f); break;
    case 'toast': toast(f.kind, { follow: '🏠', share: '📣', top: '👑' }[f.kind] || '⭐', f.text, f.sub); break;
    // Geschenk: nur ein Dankeschön – ohne Geschenk-Name, ohne Wert, ohne Gegenleistung (TikTok-Regeln)
    case 'thanks':
      if (f.gross) { banner('💚 DANKE 💚', f.user.name, f.was || '', 'blue', 3500); confetti(540, 760, 30); }
      else toast('dank', '💚', `Danke, ${f.user.name}!`, f.was || '');
      break;
    case 'hint': banner('💚 HEINZISTAN 💚', f.text, f.sub || '', 'blue', 5000); break; // nur wenn im Control Panel eingeschaltet
    case 'goal': banner(f.durchLikes ? '❤ DURCH EURE LIKES GEBAUT ❤' : '🎉 GEBAUT! 🎉', `${f.ziel.icon} ${f.ziel.name}`, 'Ganz Heinzistan feiert!', 'gold', 6000); fireworks(); break;
    case 'lucky': if (['ansage', 'abstimmung'].includes(lastState?.show?.phase)) { toast('top', '❤', f.text, `+${fmt(f.geld)} €`); confetti(540, 1150, 30); break; }
      banner('❤ LIKE-MEILENSTEIN ❤', `+${fmt(f.geld)} €`, f.text, 'blue', 5500); confetti(540, 760, 40); break;
    case 'gameover': banner('GAME OVER', REASON[f.reason] || 'Game Over', 'Eure Häuser bleiben stehen. Gleich geht\'s weiter!', 'red', 6500); if (f.reason === 'don') showDon(9000); break;
    case 'newround': banner('☀️ NEUER TAG ☀️', `TAG ${f.tag}`, 'Heinzistan baut weiter!', '', 4000); break;
  }
}

let donTimer = 0;
function showDon(ms = 7000) { $('don').classList.remove('hidden'); clearTimeout(donTimer); donTimer = setTimeout(() => $('don').classList.add('hidden'), ms); }

// ---------- Sprechen ----------
const KW_G = /(Heinzistan|Döner\w*|Haus|Häuser|Kasse|Einwohner\w*|Bürger\w*|Schloss|Upgrade|Ziel|Glück\w*|A|B)(?=[\s.,!?:;“"]|$)/g;
const KW_R = /(Don Sero|Verräter|Game Over|Heinzingen)/g;
function hl(text) { return esc(text).replace(KW_R, '<span class="kw" style="color:#d63a3a">$1</span>').replace(KW_G, '<span class="kw">$1</span>'); }

function ensureAudio() {
  if (audioEl) return;
  audioEl = new Audio();
  audioEl.preload = 'auto';
  try {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    const src = audioCtx.createMediaElementSource(audioEl);
    analyser = audioCtx.createAnalyser(); analyser.fftSize = 1024;
    src.connect(analyser); analyser.connect(audioCtx.destination);
  } catch { analyser = null; }
  audioEl.addEventListener('ended', () => { audioPlaying = false; endSpeech(600); });
  audioEl.addEventListener('error', () => { audioPlaying = false; });
}
let bubbleTimer = 0;
function endSpeech(ms) { clearTimeout(bubbleTimer); bubbleTimer = setTimeout(() => { $('bubble').classList.add('hidden'); }, ms); }

function say(msg) {
  clearTimeout(bubbleTimer); // Timer vom vorigen Satz darf die neue Blase nicht schließen
  const l = msg.line;
  const b = $('bubble');
  $('bubbleText').innerHTML = hl(l.text);
  const ln = Array.from(l.text).length; $('bubbleText').style.fontSize = (ln > 95 ? 28 : ln > 70 ? 31 : 34) + 'px';
  const names = msg.names || [];
  $('bubbleNames').innerHTML = names.slice(0, 3).map(n => `<span>${esc(n)}</span>`).join('') + (names.length > 3 ? `<span>+${names.length - 3}</span>` : '');
  b.classList.remove('hidden'); b.style.animation = 'none'; void b.offsetWidth; b.style.animation = '';
  const dur = (l.duration || 3) * 1000;
  speakingUntil = 0;
  if (/don|schutzgeld|spiess/.test(msg.reqCat || l.cat)) showDon(dur + 2500);
  if (l.file) {
    ensureAudio();
    if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume().catch(() => { });
    audioEl.src = l.file + '?v=' + OVERLAY_VERSION;
    audioEl.volume = Math.max(0, Math.min(1, Number(P.get('vol') ?? lastState?.lautstaerke ?? 1)));
    audioEl.play().then(() => { audioPlaying = true; }).catch(() => { audioPlaying = false; speakingUntil = Date.now() + dur; $('sound').classList.remove('hidden'); });
    endSpeech(dur + 4000); // Sicherheit, falls "ended" nicht kommt
  } else {
    speakingUntil = Date.now() + dur; // ohne MP3: Mund bewegt sich trotzdem
    endSpeech(dur + 600);
  }
  setTimeout(() => { if (audioCtx && audioCtx.state !== 'running' && l.file) $('sound').classList.remove('hidden'); }, 800);
}
$('sound').onclick = () => { ensureAudio(); audioCtx?.resume(); $('sound').classList.add('hidden'); };

// ---------- HUD ----------
let lastKasse = null, lastEw = null;
let kasseShown = null, kasseTarget = 0;
function kasseTick() {
  if (kasseShown == null) return;
  if (kasseShown !== kasseTarget) {
    const d = kasseTarget - kasseShown; kasseShown += Math.abs(d) < 3 ? d : Math.round(d * 0.12) || Math.sign(d);
    const k = fmt(kasseShown) + ' €', ke = $('kasse');
    ke.textContent = k; ke.style.fontSize = (k.length > 12 ? 70 : k.length > 10 ? 84 : k.length > 8 ? 96 : 108) + 'px';
  } else if (!$('kasse').textContent.includes(fmt(kasseShown))) { const k = fmt(kasseShown) + ' €'; $('kasse').textContent = k; }
}
function hud(st) {
  const g = st.game;
  $('tag').textContent = 'TAG ' + g.tag;
  const k = fmt(g.kasse) + ' €', ew = fmt(g.einwohner);
  const ke = $('kasse'); kasseTarget = g.kasse; if (kasseShown == null) kasseShown = g.kasse;
  if (lastKasse != null && g.kasse > lastKasse) kassePlus(g.kasse - lastKasse);
  const ee = $('ew'); ee.textContent = ew; ee.style.fontSize = (ew.length > 9 ? 30 : 40) + 'px';

  if (lastEw != null && g.einwohner > lastEw) { ee.classList.add('bump'); setTimeout(() => ee.classList.remove('bump'), 250); }
  lastKasse = g.kasse; lastEw = g.einwohner;
  if (g.ziel) {
    $('goalIcon').textContent = g.ziel.icon; $('goalName').textContent = g.ziel.name;
    $('goalFill').style.width = Math.min(100, (g.kasse / g.ziel.kosten) * 100) + '%';
    $('goalNum').textContent = `${fmt(g.kasse)} / ${fmt(g.ziel.kosten)} €`;
  } else { $('goalIcon').textContent = '🎉'; $('goalName').textContent = 'Alles gebaut!'; $('goalFill').style.width = '100%'; $('goalNum').textContent = fmt(g.kasse) + ' €'; }
  if (g.likeZiel) {
    $('lgIcon').textContent = g.likeZiel.icon; $('lgName').textContent = g.likeZiel.name;
    $('lgFill').style.width = Math.min(100, g.likeZiel.stand / g.likeZiel.likes * 100) + '%';
    $('lgNum').textContent = `${fmt(g.likeZiel.stand)} / ${fmt(g.likeZiel.likes)} ❤`;
  } else { $('lgIcon').textContent = '❤'; $('lgName').textContent = 'Alles gebaut!'; $('lgFill').style.width = '100%'; $('lgNum').textContent = fmt(g.likes) + ' ❤'; }
  if (g.likeInfo) LIKE_INFO = g.likeInfo;
  const M = [['hunger', '🥙', 'HUNGER'], ['chaos', '🌪️', 'CHAOS'], ['don', '🎩', 'DON SERO']];
  if (!$('meters').children.length) $('meters').innerHTML = M.map(([k, i, l]) => `<div class="meter" id="m-${k}"><div class="fill"></div><div class="t"><span>${i}</span><span>${l}</span><span class="p"></span></div></div>`).join('');
  for (const [k] of M) {
    const v = Math.round(g.meters[k]), el = $('m-' + k);
    const col = v >= 80 ? '#d63a3a' : v >= 55 ? '#e9a722' : '#2f9a4a';
    el.querySelector('.fill').style.width = v + '%'; el.querySelector('.fill').style.background = col;
    el.querySelector('.p').textContent = v + ' %';
    el.classList.toggle('warn', v >= 80);
  }
}

// ---------- Konto (Mitte) ----------
let kKey = '', kSums = {};
function konto(g) {
  const key = JSON.stringify([g.quellen, (g.konto || []).map(k => [k.text, k.betrag])]);
  if (key === kKey) return;
  kKey = key;
  $('kSrc').innerHTML = (g.quellen || []).map(q => `<div class="ks${kSums[q.key] != null && q.summe > kSums[q.key] ? ' up' : ''}"><span class="ki">${q.icon}</span><span class="kl">${esc(q.label)}</span><span class="kv">+${fmt(q.summe)} €</span></div>`).join('');
  kSums = Object.fromEntries((g.quellen || []).map(q => [q.key, q.summe]));
  $('kLog').innerHTML = (g.konto || []).slice(0, 2).map(k => `<div class="kr"><span class="kt">${esc(k.text)}</span><span class="kb ${k.betrag >= 0 ? 'plus' : 'minus'}">${k.betrag ? (k.betrag > 0 ? '+' : '–') + fmt(Math.abs(k.betrag)) + ' €' : ''}</span></div>`).join('') || '<div class="kr empty">Noch keine Buchungen</div>';
}

// ---------- Abstimmung (unten) ----------
let vKey = '';
function timerSvg(rest, total) {
  const c = 2 * Math.PI * 40, f = total ? rest / total : 0;
  return `<svg viewBox="0 0 96 96"><circle cx="48" cy="48" r="40" fill="#fff" stroke="#1c1a2e" stroke-width="6"/><circle cx="48" cy="48" r="40" fill="none" stroke="${rest <= 10 ? '#d63a3a' : '#2f9a4a'}" stroke-width="10" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - f)}" style="transition:stroke-dashoffset 1s linear"/></svg><span>${rest}</span>`;
}
const TAGS = { pause: '🗳 NÄCHSTE ABSTIMMUNG', ansage: 'NEUE FRAGE', abstimmung: 'ABSTIMMUNG', ergebnis: 'ERGEBNIS' };
function voteBar(st) {
  const sh = st.show, bar = $('voteBar'), d = sh.decision;
  if (sh.phase === 'pause' && sh.auto === false) { bar.className = 'hidden'; vKey = ''; return; }
  const key = sh.phase === 'pause' ? 'pause' : sh.phase + '-' + (d?.id || '');
  if (key !== vKey) {
    vKey = key;
    bar.className = sh.phase; bar.style.animation = 'none'; void bar.offsetWidth; bar.style.animation = '';
    $('vTag').textContent = TAGS[sh.phase] || '';
    $('vQ').textContent = d ? d.frage : 'Gleich kommt die nächste Frage – dann einfach A oder B in den Chat schreiben';
    $('vOpts').innerHTML = d ? d.optionen.map(o => `<div class="vo ${o.key}"><div class="k">${o.key}</div><div class="vb"><i class="f"></i><span class="l">${esc(o.label)}</span><span class="n"></span></div></div>`).join('') : '';
  }
  const counts = sh.counts || [], total = counts.reduce((a, b) => a + b, 0), pcts = percents(counts, total);
  if (d) $('vOpts').querySelectorAll('.vo').forEach((o, i) => {
    const pct = pcts[i] || 0;
    if (sh.phase !== 'ansage') { o.querySelector('.f').style.width = pct + '%'; o.querySelector('.n').textContent = `${pct} %`; }
    if (sh.phase === 'ergebnis' && sh.result) { o.classList.toggle('win', i === sh.result.idx); o.classList.toggle('lose', i !== sh.result.idx); }
  });
  const tm = $('vTm'); tm.className = 'timer' + (sh.restSek <= 10 ? ' low' : ''); tm.innerHTML = timerSvg(sh.restSek, sh.dauerSek);
  let foot = '';
  if (sh.phase === 'ansage') foot = `<span class="write">SCHREIB A ODER B</span><span class="feed">Gleich geht's los …</span>`;
  else if (sh.phase === 'abstimmung') foot = `<span class="write">SCHREIB A ODER B</span><span class="vc">${fmt(total)} Stimmen</span><span class="feed">${(st.letzteStimmen || []).slice(-3).map(v => `${esc(v.name)} → ${v.key}`).join(' · ')}</span>`;
  else if (sh.phase === 'ergebnis' && sh.result) { const r = sh.result; foot = `<span class="stamp2 ${r.success ? 'ok' : 'no'}">${r.success ? 'GESCHAFFT ✔' : 'SCHIEFGEGANGEN ✘'}</span><span class="rt">${esc(r.text || '')}</span>${r.amount ? `<span class="mon ${r.amount > 0 ? 'plus' : 'minus'}">${r.amount > 0 ? '+' : '–'}${fmt(Math.abs(r.amount))} €</span>` : ''}`; }
  if ($('vFoot').dataset.h !== foot) { $('vFoot').innerHTML = foot; $('vFoot').dataset.h = foot; }
}

/** Prozente, die zusammen genau 100 ergeben (größter Rest) */
function percents(counts, total) {
  if (!total) return counts.map(() => 0);
  const raw = counts.map(c => c / total * 100), fl = raw.map(Math.floor);
  let rest = 100 - fl.reduce((a, b) => a + b, 0);
  raw.map((r, i) => [r - fl[i], i]).sort((a, b) => b[0] - a[0]).forEach(([, i]) => { if (rest > 0) { fl[i]++; rest--; } });
  return fl;
}

// ---------- Debug ----------
function debug(st) {
  if (!DEBUG) return;
  const d = $('debug'); d.classList.remove('hidden');
  const ev = Object.entries(st.debug.events).map(([k, v]) => `${k}:${v}`).join('  ') || '–';
  d.textContent = `HEINZISTAN DEBUG  Overlay v${OVERLAY_VERSION} / Server v${st.version}  Modus: ${st.mode}
Verbindung: ${st.conn.state} – ${st.conn.text}
Ereignisse: ${ev}
Zuschauer: ${st.debug.viewers}   Stimmen gezählt: ${st.debug.chatVotes}
Letzte Nachricht: ${st.debug.lastChat ? st.debug.lastChat.user + ': ' + st.debug.lastChat.text : '–'}
Phase: ${st.show.phase} (${st.show.restSek}s)  Stimmen: ${JSON.stringify(st.show.counts)}  gemerkt: ${st.show.gemerkt}
Häuser: ${st.houses.gesamt}  Sätze: ${st.debug.lines} (mit Ton: ${st.debug.linesWithAudio})  Audio: ${audioCtx ? audioCtx.state : 'noch nicht gestartet'}`;
}

// ---------- Verbindung ----------
let ws, lastState = null;
function connect() {
  ws = new WebSocket(`ws://${location.host}/ws`);
  ws.onopen = () => $('connBar').classList.add('hidden');
  ws.onclose = () => { $('connBar').classList.remove('hidden'); $('connBar').textContent = 'Keine Verbindung zum Programm – läuft START-LIVE.bat? Versuche es erneut …'; setTimeout(connect, 2000); };
  ws.onmessage = ev => {
    const m = JSON.parse(ev.data);
    if (m.type === 'state') {
      lastState = m;
      $('oldBar').classList.toggle('hidden', m.version === OVERLAY_VERSION);
      updateNight(); hud(m); buildVillage(m); buildCamp(m.tents); konto(m.game); voteBar(m); ticker(m.game); tour(m); debug(m);
      $('konto').classList.toggle('away', spotBusy || tourOn || bannerBusy);
      if (m.show.phase === 'pause' && spotQ.size) nextSpot();
    } else if (m.type === 'fx') { for (const f of m.fx) onFx(f); }
    else if (m.type === 'say') say(m);
  };
}
connect();
// ---------- Knopf fürs Control Panel ----------
// Erscheint nur, wenn die Maus bewegt wird – im Stream (OBS / LIVE Studio) ist er also nie zu sehen.
{
  const btn = $('panelBtn'), drawer = $('panelDrawer');
  if (window.obsstudio || P.has('nopanel')) { btn.remove(); drawer.remove(); }
  else {
    let hideT = 0;
    // Nur ECHTE Bewegung zählt: Browser schicken auch ohne Maus künstliche Bewegungen an derselben Stelle
    let lx = null, ly = null;
    addEventListener('mousemove', ev => {
      if (lx === null) { lx = ev.clientX; ly = ev.clientY; return; }
      if (ev.clientX === lx && ev.clientY === ly) return;
      lx = ev.clientX; ly = ev.clientY;
      document.body.classList.add('mouse'); clearTimeout(hideT); hideT = setTimeout(() => document.body.classList.remove('mouse'), 3000); });
    btn.onclick = () => {
      const open = document.body.classList.toggle('panelOpen');
      if (open && !drawer.firstElementChild) drawer.innerHTML = '<iframe src="panel.html" title="Control Panel"></iframe>';
      btn.textContent = open ? '✕ Schließen' : '⚙ Steuerung';
    };
  }
}
window.__hz = { banner, toast, confetti, fireworks, showDon }; // für Tests/Screenshots
