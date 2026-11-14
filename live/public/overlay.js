const CLIENT_VER = '1.14.0';
'use strict';
// Overlay-Client: zeigt den Spielzustand, spielt die Max-/Mama-Sätze ab (Mund bewegt sich zur Lautstärke).
const $ = id => document.getElementById(id);
const stage = $('stage');
if (/[?&]debug/.test(location.search)) document.body.classList.add('debug');   // ?debug zeigt Verbindungs-/Chat-Diagnose
function fit() { const s = Math.min(innerWidth / 1080, innerHeight / 1920); stage.style.transform = `scale(${s})`; }
addEventListener('resize', fit); fit();

// Alle Betraege sind Spielgeld und tragen die Einheit "Spiel-€" (nie nur "€")
const num = n => Math.round(n).toLocaleString('de-DE');
const fmt = n => num(n) + ' Spiel-€';
let st = null, lastKonto = null;
const ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws');
ws.onmessage = ev => {
  const m = JSON.parse(ev.data);
  if (m.type === 'state') { st = m.state; render(); }
  else if (m.type === 'say') say(m);
  else if (m.type === 'thanks') thanks(m);
  else if (m.type === 'buy') { buyFx(m.goal); if (window.FX) FX.sfx('goal'); }
  else if (m.type === 'dankfx' && window.FX) FX.dank(m);
};
ws.onclose = () => setTimeout(() => location.reload(), 3000);

function render() {
  const s = st;
  $('round').textContent = 'Runde ' + s.round;
  $('record').textContent = fmt(s.record);
  renderTexts(s);
  let wb = document.getElementById('warnold');
  if (s.ver !== CLIENT_VER) {                 // Programm im schwarzen Fenster ist aelter/anders als diese Seite
    if (!wb) { wb = document.createElement('div'); wb.id = 'warnold'; wb.style.cssText = 'position:absolute;left:0;right:0;top:0;z-index:99;background:#d11;color:#fff;font:800 34px sans-serif;padding:18px;text-align:center'; document.getElementById('stage').appendChild(wb); }
    wb.textContent = 'ALTES PROGRAMM LÄUFT NOCH! Alle schwarzen Fenster schließen, dann START-LIVE.bat neu starten.';
  } else if (wb) wb.remove();
  const cn = $('conn'), dot = $('dot');
  if (cn) cn.textContent = (s.conn === 'live' ? 'v' + CLIENT_VER + ' TikTok: ' + s.evTotal + ' Ereignisse · Chat: ' + s.evChat + ' (gezählt ' + s.chatCount + ')' : s.conn === 'sim' ? 'v' + CLIENT_VER + ' TEST (Simulation)' : 'v' + CLIENT_VER + ' verbinde mit TikTok …');
  if (dot) { dot.className = 'dot ' + (s.conn === 'live' ? 'live' : s.conn === 'sim' ? 'sim' : 'wait'); dot.title = cn ? cn.textContent : ''; }
  if (lastKonto !== null && Math.round(s.konto) !== Math.round(lastKonto)) { $('konto').classList.remove('pulse'); void $('konto').offsetWidth; $('konto').classList.add('pulse'); }
  lastKonto = s.konto;
  { const t = num(s.konto); $('konto').innerHTML = esc(t) + '<small class="unit">Spiel-€</small>'; const L = t.length; $('konto').style.fontSize = (L <= 4 ? 104 : L <= 6 ? 88 : L <= 8 ? 72 : 58) + 'px'; }
  $('rwcard').classList.toggle('hot', s.rauswurf >= 70); $('rw').textContent = s.rauswurf + ' %'; $('rwbar').style.width = s.rauswurf + '%';
  $('goalname').textContent = s.goal.name;
  { const gl = s.goals || [], pos = Math.max(0, gl.findIndex(g => g.id === s.goalId)) + 1; $('goalno').textContent = `ZIEL ${pos} / ${gl.length}`; }
  $('goalicon').innerHTML = iconSvg(s.goal.icon, 40);
  renderMiete(s); renderRules(s);
  $('mood').textContent = s.moodLabel || '–';
  { const t = num(Math.min(s.konto, s.goal.cost)) + ' / ' + num(s.goal.cost) + ' Spiel-€'; $('goalval').textContent = t; $('goalval').style.fontSize = (t.length <= 20 ? 28 : t.length <= 25 ? 24 : 20) + 'px'; }
  $('goalbar').style.width = Math.min(100, (s.konto / s.goal.cost) * 100) + '%';
  renderShelf(s); renderHelp(s);
  if (window.FX) FX.render(s);
  const into = s.likes % s.likeEvent.every;
  $('likebar').style.width = (into / s.likeEvent.every * 100) + '%';
  $('liketext').textContent = `❤ ${num(into)} / ${num(s.likeEvent.every)} · alle ${num(s.likeEvent.every)} Likes: Like-Meilenstein`;
  // Entscheidung
  const d = s.decision, secs = Math.max(0, Math.ceil((s.phaseEndsAt - Date.now()) / 1000));
  if (d) {
    const wish = d.kind === 'wish';
    $('dno').textContent = wish ? 'WUNSCHLISTE' : 'ENTSCHEIDUNG #' + d.no;
    $('dtitle').textContent = d.title;
    $('nameA').textContent = d.a.label; $('nameB').textContent = d.b.label;
    $('fxA').textContent = wish ? wfx(d.a) : fx(d.a); $('fxB').textContent = wish ? wfx(d.b) : fx(d.b);
    $('icoA').innerHTML = wish ? iconSvg(d.a.icon, 84) : ''; $('icoB').innerHTML = wish ? iconSvg(d.b.icon, 84) : '';
    $('decision').className = 'vote' + (wish ? ' wish' : '');
    $('cntA').textContent = d.votesA; $('cntB').textContent = d.votesB;
    $('timer').textContent = (s.phase === 'vote' || s.phase === 'announce') ? secs + 's' : '';
    const r = d.result;
    $('optA').className = 'opt a' + (r ? (r.pick === 'A' ? ' win' : ' lose') : '');
    $('optB').className = 'opt b' + (r ? (r.pick === 'B' ? ' win' : ' lose') : '');
    $('status').textContent = r && r.wish ? `Ihr habt ${r.pick} gewählt (${r.votesA}:${r.votesB}) · Max spart jetzt auf: ${r.goal}`
      : r
      ? `Ihr habt ${r.pick} gewählt (${r.votesA}:${r.votesB}) · ${r.win ? 'Treffer' : 'Fehlschlag'}: ${r.money >= 0 ? '+' : ''}${r.money} Spiel-€ · Rauswurf ${r.rw >= 0 ? '+' : ''}${r.rw} %`
      : (wish ? 'Schreib A oder B: Was soll Max kaufen?' : 'Schreib A oder B in den Chat!');
  } else {
    $('decision').className = 'vote'; $('icoA').innerHTML = ''; $('icoB').innerHTML = '';
    $('dno').textContent = s.phase === 'gameover' ? 'RAUSGEWORFEN!' : 'NÄCHSTE ENTSCHEIDUNG';
    $('dtitle').textContent = s.phase === 'gameover' ? 'Der Koffer steht draußen. Neue Runde startet.' : 'Gleich geht\'s weiter …';
    $('timer').textContent = ''; $('cntA').textContent = '0'; $('cntB').textContent = '0';
    $('nameA').textContent = ''; $('nameB').textContent = ''; $('fxA').textContent = ''; $('fxB').textContent = '';
    $('optA').className = 'opt a'; $('optB').className = 'opt b';
    $('status').textContent = 'Gleich geht\'s weiter · schreib A oder B, wenn es losgeht';
  }
  const vh = (s.voters || []).map(v => `<div class="${v.choice}">${esc(v.name)}: ${v.choice}</div>`).join('');
  const lc = s.lastChat ? `<div class="lc">Zuletzt im Chat: ${esc(s.lastChat.name)} ${s.lastChat.vote ? '→ Stimme ' + s.lastChat.vote : '→ keine Stimme'}</div>` : '';
  $('voters').innerHTML = vh + lc;
  $('donors').innerHTML = (s.topHelpers || []).map((x, i) => `<span class="fchip ${i === 0 ? 'gold' : ''}">${['🥇', '🥈', '🥉'][i] || ''} @${esc(x.name)} <b>${x.pts}</b></span>`).join('') || '<span class="fchip dim">Noch niemand · mach gern mit</span>';
  if (s.honor) $('donors').innerHTML += `<span class="fchip honor">🏆 ${esc(s.honor.name)} <b>${s.honor.wins} ${s.honor.wins === 1 ? 'Sieg' : 'Siege'}</b></span>`;
  $('feed').innerHTML = [...(s.feed || [])].slice(-3).reverse().map(f => `<div class="row2"><span class="n">${esc(f.label)}</span><span class="v ${f.amount < 0 ? 'neg' : ''}">${f.amount >= 0 ? '+' : ''}${num(f.amount)}</span></div>`).join('') || '<div class="row2 dim"><span class="n">noch keine Buchungen</span></div>';
}
const wfx = o => `kostet ${fmt(o.cost)}${o.rauswurfDelta ? ' · Rauswurf ' + (o.rauswurfDelta > 0 ? '+' : '') + o.rauswurfDelta + ' %' : ''}`;
// Entscheidungen: kein Prozentwert fuer die Zuschauer, nur ein Risiko-Wort (Abstimmen kostet nichts)
const risk = c => (c >= 90 ? 'sicher' : c >= 65 ? 'geringes Risiko' : c >= 45 ? 'mittleres Risiko' : 'hohes Risiko');
const fx = o => [o.gain ? '+' + o.gain + ' Spiel-€' : '', o.loss ? '−' + o.loss + ' Spiel-€' : ''].filter(Boolean).join(' / ') + `${o.gain || o.loss ? ' · ' : ''}${risk(o.chance)} · Rauswurf ${o.rauswurf >= 0 ? '+' : ''}${o.rauswurf} %`;
const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
setInterval(() => { if (st) render(); }, 500);

// ---------- Wunschleiste (Chips in 2 Zeilen, Seiten zum Blättern) ----------
const PAGE = 20, PAGE_MS = 9000;
let shelfKey = '', knownBought = null, popIds = new Set();
const priceShort = c => { const f = (v, u) => (Math.round(v * 100) / 100).toLocaleString('de-DE') + u; return c >= 1e6 ? f(c / 1e6, ' Mio') : c >= 1e3 ? f(c / 1e3, 'k') : String(c); };
function renderShelf(s) {
  const gl = s.goals || [];
  const bought = new Set(gl.filter(g => g.bought).map(g => g.id));
  if (knownBought) for (const id of bought) if (!knownBought.has(id)) popIds.add(id);
  knownBought = bought;
  const d = s.decision, wish = d && d.kind === 'wish' && !d.result;
  const n = gl.length, pages = Math.max(1, Math.ceil(n / PAGE)), pageOf = id => Math.floor(Math.max(0, gl.findIndex(g => g.id === id)) / PAGE);
  // Seite waehlen: Abstimmung = Seite der Kandidaten, Kauf = Seite des Kaufs, sonst reihum (Start bei der Seite mit dem naechsten Ziel)
  let page = (pageOf(s.goalId) + Math.floor(Date.now() / PAGE_MS)) % pages;
  if (wish) { const pa = pageOf(d.a.goalId), pb = pageOf(d.b.goalId); page = pa === pb ? pa : (Math.floor(Date.now() / 4000) % 2 ? pb : pa); }
  else if (popIds.size) page = pageOf([...popIds][0]);
  if (typeof window.__page === 'number') page = window.__page;   // nur fuer Screenshots
  const key = JSON.stringify([gl.map(g => [g.id, g.icon, g.bought, g.cost]), s.goalId, wish ? [d.a.goalId, d.b.goalId] : 0, [...popIds], page]);
  const real = gl.filter(g => !g.final);
  $('rcount').textContent = `${real.filter(g => g.bought).length} von ${real.length} gekauft`;
  $('rpage').textContent = pages > 1 ? Array.from({ length: pages }, (_, i) => (i === page ? '●' : '○')).join(' ') : '';
  if (key === shelfKey) return;
  shelfKey = key;
  $('shelf').innerHTML = gl.slice(page * PAGE, page * PAGE + PAGE).map(g => {
    const next = g.id === s.goalId && !g.final, cand = wish && (g.id === d.a.goalId || g.id === d.b.goalId);
    const cls = ['chip', g.bought ? 'bought' : 'open', next ? 'next' : '', g.final ? 'final' : '', popIds.has(g.id) ? 'pop' : '', wish && g.id === d.a.goalId ? 'cand ca' : '', wish && g.id === d.b.goalId ? 'cand cb' : ''].join(' ');
    const lab = g.bought || cand || next ? g.name : priceShort(g.cost);
    return `<div class="${cls}" title="${esc(g.name)}">${g.bought ? '<u class="ck">✓</u>' : ''}${iconSvg(g.icon, 42)}<span class="cl ${lab.length > 11 ? 'xs' : lab.length > 8 ? 'sm' : ''}">${esc(lab)}</span></div>`;
  }).join('');
  if (popIds.size) setTimeout(() => { popIds.clear(); shelfKey = ''; }, 1200);
}

// ---------- Miete (echter Fortschritt zum Wunschobjekt "Miete bezahlen") ----------
function renderMiete(s) {
  const g = (s.goals || []).find(x => x.id === 'miete'), el = $('miete');
  if (!g) { el.textContent = 'MIETE: –'; return; }
  el.innerHTML = g.bought ? 'MIETE: <b class="okk">BEZAHLT ✓</b>' : `MIETE ${num(g.cost)}: noch <b>${num(Math.max(0, g.cost - s.konto))} Spiel-€</b>`;
}

// ---------- Regel-Leiste: Werte aus config.json (kommen im Zustand als s.rules), wechselt im Takt LIKE / FOLGEN / TEILEN ----------
const RULE_MS = 4500;
let ruleIdx = -1;
const nf = v => (Math.round(v * 100) / 100).toLocaleString('de-DE');
function renderRules(s) {
  const r = s.rules; if (!r) return;
  const rush = s.rush && s.rush.state === 'run' ? s.rush.mult : 1, ev = r.mult || 1;
  const rows = [
    { k: r.likePer > 1 ? r.likePer + ' LIKES' : 'LIKE', v: r.likeEuro * rush * ev, ic: 'herz' },
    { k: 'FOLGEN', v: r.follow * ev, ic: 'folgen' },
    { k: 'TEILEN', v: r.share * ev, ic: 'teilen' }
  ];
  const idx = rush > 1 ? 0 : (typeof window.__rule === 'number' ? window.__rule : Math.floor(Date.now() / RULE_MS) % 3);   // __rule nur fuer Screenshots
  const x = rows[idx];
  const key = idx + '|' + x.k + '|' + x.v + '|' + rush + '|' + ev;
  if (key === ruleIdx) return;
  const first = ruleIdx === -1;
  ruleIdx = key;
  $('rk').textContent = x.k; $('rv').textContent = '+' + nf(x.v);
  $('rstar').innerHTML = iconSvg('stern', 64);
  $('rulebar').classList.toggle('rush', rush > 1); $('rulebar').classList.toggle('bonus2', ev > 1 && rush <= 1);
  const t = $('rtxt'); if (!first) { t.classList.remove('in'); void t.offsetWidth; t.classList.add('in'); }
  $('rulebar').dataset.rule = ['like', 'follow', 'share'][idx];
}

// ---------- Mitmach-Feld: nur EIN Feld, drei Zustaende ----------
// "So kannst du mitmachen" (selten, nur wenn der Chat aktiv ist, freundlich: Liken, Folgen, Teilen, Chatten, Abstimmen),
// sonst das Tagesziel (Chat-Nachrichten), bei der Bonus-Minute der Bonus-Hinweis, bei Challenge/Mini-Spiel die Leiste aus fx.js.
let slideKey = '';
const fill = (t, o) => String(t || '').replace(/\{(\w+)\}/g, (m, k) => (o && o[k] !== undefined ? o[k] : m));
function renderHelp(s) {
  const h = s.help || {}, d = s.daily, ev = s.event, txt = s.texts || {}, act = !!(s.challenge || s.mini || s.rush);
  const showBonus = !!ev && !act, showHelp = !!(h.enabled && h.show) && !act && !showBonus, showDaily = !!d && !act && !showHelp && !showBonus;
  $('help').classList.toggle('off', !showHelp); $('daily').classList.toggle('off', !showDaily); $('bonus').classList.toggle('off', !showBonus);
  if (showHelp) {
    const sl = h.slides || [], key = JSON.stringify(sl);
    if (key !== slideKey) {
      slideKey = key;
      $('slides').innerHTML = sl.map(x => `<div class="slide">${iconSvg(x.icon, 60)}<div class="tx"><span>${esc(x.t)}</span><small>${esc(x.s)}</small></div></div>`).join('');
      $('hdots').innerHTML = sl.map(() => '<i></i>').join('');
    }
    const idx = sl.length ? Math.floor(Math.max(0, Date.now() - (h.endsAt - (h.showMs || 24000))) / (h.slideMs || 6000)) % sl.length : 0;
    const els = $('slides').children, dots = $('hdots').children;
    for (let i = 0; i < els.length; i++) els[i].classList.toggle('on', i === idx);
    for (let i = 0; i < dots.length; i++) dots[i].classList.toggle('on', i === idx);
  }
  if (showDaily) {
    const pct = Math.min(1, d.count / Math.max(1, d.target)), t = txt.daily || {};
    $('dtag').textContent = d.done ? 'GESCHAFFT!' : (t.title || 'TAGESZIEL · MITMACHEN');
    $('dbari').style.width = (d.done ? 100 : pct * 100) + '%';
    $('dbart').textContent = d.done ? (t.done || '') : `${num(d.count)} / ${num(d.target)} ${t.unit || 'Chat-Nachrichten'}`;
    $('daily').classList.toggle('done', !!d.done);
  }
  if (showBonus) { $('bonust').textContent = fill(txt.bonus, { mult: ev.mult }); $('bonusleft').textContent = 'noch ' + Math.max(0, Math.ceil((ev.endsAt - Date.now()) / 1000)) + ' s'; }
}

// Texte aus texts.json: Kassenbon-Stempel, Fan-Wand-Titel und die rotierende Hinweisleiste (Spielgeld, kein echtes Geld, KI-Stimme)
let noticeIdx = -1, bonTxt = '';
function renderTexts(s) {
  const t = s.texts || {};
  if (t.bon && bonTxt !== t.bon) { bonTxt = t.bon; const p = t.bon.split(' · '); $('bonstamp').innerHTML = `<span>${esc(p[0])}</span>${p[1] ? `<small>${esc(p.slice(1).join(' · '))}</small>` : ''}`; }
  if (t.fan && t.fan.title && $('fantitle').textContent !== t.fan.title) $('fantitle').textContent = t.fan.title;
  const list = t.ticker || [];
  if (list.length) {
    const i = Math.floor(Date.now() / ((t.tickerSec || 7) * 1000)) % list.length;
    if (i !== noticeIdx) { noticeIdx = i; const el = $('noticet'); el.classList.remove('in'); void el.offsetWidth; el.textContent = list[i]; el.classList.add('in'); }
  }
}

// ---------- Danke-Streifen (statt der Like-Leiste): Dank, Folgen, Teilen, Willkommen, Like-Marken. Nur Namen, nie Chat-Text ----------
const thxQ = []; let thxBusy = false;
function thanks(t) {
  if (window.FX) FX.thx(t);
  thxQ.push(t); while (thxQ.length > 4) thxQ.shift();
  if (!thxBusy) nextThx();
}
function nextThx() {
  const t = thxQ.shift(), el = $('thx');
  if (!t) { thxBusy = false; el.className = 'thx'; return; }
  thxBusy = true;
  const icon = t.kind === 'follow' ? 'folgen' : t.kind === 'share' ? 'teilen' : t.kind === 'welcome' ? 'folgen' : 'herz';
  const line = t.kind === 'dank' ? `DANKE @${esc(t.name)} ♥` : t.kind === 'welcome' ? `HALLO @${esc(t.name)} · ${esc(t.text)}` : t.kind === 'likes' ? esc(t.text) : `DANKE @${esc(t.name)} · ${esc(t.text)}`;
  el.className = 'thx on ' + t.kind;
  el.innerHTML = `${iconSvg(icon, 36)}<span class="t">${line}</span>${t.amount > 0 ? `<span class="amt">+${fmt(t.amount)}</span>` : ''}`;
  setTimeout(nextThx, 3200);
}

// ---------- Kauf-Animation ----------
function buyFx(g) {
  if (!g) return;
  const el = $('buyfx');
  const colors = ['#ffd25a', '#ff4d3d', '#6df0b5', '#8fd2ff', '#ff7ac8'];
  let conf = ''; for (let i = 0; i < 30; i++) conf += `<i class="conf" style="left:${Math.random() * 100}%;background:${colors[i % 5]};animation-delay:${(Math.random() * 1.2).toFixed(2)}s"></i>`;
  el.innerHTML = `<div class="card"><span class="big">GEKAUFT!</span><span class="ico">${iconSvg(g.icon, 130)}</span><div class="nm">${esc(g.name)}</div><div class="pr">${fmt(g.cost)}${g.rauswurfDelta ? ' · Rauswurf ' + (g.rauswurfDelta > 0 ? '+' : '') + g.rauswurfDelta + ' %' : ''}</div></div>${conf}`;
  el.classList.add('on');
  clearTimeout(buyFx.t); buyFx.t = setTimeout(() => { el.classList.remove('on'); el.innerHTML = ''; }, 4300);
}

// ---------- Steuer-Panel: nur im Browserfenster mit Platz neben der Buehne (oder ?panel=1), nie in OBS ----------
(function () {
  const q = /[?&]panel=(\d)/.exec(location.search), force = q ? q[1] : null;
  let drawer = null;
  function want() {
    if (force === '0') return false;
    if (force === '1') return true;
    const scale = Math.min(innerWidth / 1080, innerHeight / 1920);
    return innerWidth - 1080 * scale >= 330;
  }
  function sync() {
    const w = want();
    if (w && !drawer) {
      drawer = document.createElement('div'); drawer.id = 'pdrawer';
      drawer.innerHTML = '<button id="ptab" title="Steuerung ein-/ausklappen">STEUERUNG</button><iframe src="panel.html?embed=1"></iframe>';
      document.body.appendChild(drawer);
      $('ptab').onclick = () => drawer.classList.toggle('open');
      if (force !== '1') drawer.classList.add('open');
    } else if (!w && drawer) { drawer.remove(); drawer = null; }
  }
  addEventListener('resize', sync); sync();
})();

// ---------- Sprechen ----------
let actx, current = null, mouthTimer = null;
const maxImg = $('max');
function setMood(mood, open) { maxImg.src = `sprites/max_${mood}_${open ? 'open' : 'closed'}.png`; }
function say(m) {
  const mama = m.who === 'mama';
  $('who').textContent = mama ? 'MAMA · KI-STIMME' : 'MAX · KI-STIMME';
  $('said').textContent = m.text;
  $('bubble').className = 'bubble' + (mama ? ' mamab' : '');
  $('mama').className = 'mama' + (mama ? ' on' : '');
  const mood = mama ? 'shock' : (m.mood || 'idle');
  const a = new Audio(m.url);
  if (current) { try { current.pause(); } catch (e) { } }
  current = a;
  let analyser = null, buf = null;
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)();
    const src = actx.createMediaElementSource(a); analyser = actx.createAnalyser(); analyser.fftSize = 512; buf = new Uint8Array(analyser.fftSize);
    src.connect(analyser); analyser.connect(actx.destination);
  } catch (e) { analyser = null; }
  clearInterval(mouthTimer);
  let t = 0;
  mouthTimer = setInterval(() => {
    t++;
    let open;
    if (analyser) { analyser.getByteTimeDomainData(buf); let mx = 0; for (const v of buf) mx = Math.max(mx, Math.abs(v - 128)); open = mx > 14; }
    else open = t % 2 === 0;
    if (!mama) setMood(mood, open);
  }, 110);
  a.onended = () => { clearInterval(mouthTimer); if (!mama) setMood('idle', false); $('mama').className = 'mama'; };
  a.play().catch(() => { $('unlock').style.display = 'block'; });
}
addEventListener('click', () => { $('unlock').style.display = 'none'; if (actx && actx.state === 'suspended') actx.resume(); });
