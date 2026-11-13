const CLIENT_VER = '1.12.0';
'use strict';
// Overlay-Client: zeigt den Spielzustand, spielt die Max-/Mama-Sätze ab (Mund bewegt sich zur Lautstärke).
const $ = id => document.getElementById(id);
const stage = $('stage');
if (/[?&]debug/.test(location.search)) document.body.classList.add('debug');   // ?debug zeigt Verbindungs-/Chat-Diagnose
function fit() { const s = Math.min(innerWidth / 1080, innerHeight / 1920); stage.style.transform = `scale(${s})`; }
addEventListener('resize', fit); fit();

const fmt = n => Math.round(n).toLocaleString('de-DE') + ' €';
let st = null, lastKonto = null;
const ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws');
ws.onmessage = ev => {
  const m = JSON.parse(ev.data);
  if (m.type === 'state') { st = m.state; render(); }
  else if (m.type === 'say') say(m);
  else if (m.type === 'thanks') thanks(m);
  else if (m.type === 'buy') buyFx(m.goal);
  else if (m.type === 'giftfx' && window.FX) FX.gift(m);
};
ws.onclose = () => setTimeout(() => location.reload(), 3000);

function render() {
  const s = st;
  $('round').textContent = 'Runde ' + s.round;
  $('record').textContent = fmt(s.record);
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
  $('konto').textContent = fmt(s.konto);
  { const L = $('konto').textContent.length; $('konto').style.fontSize = (L <= 7 ? 112 : L <= 9 ? 92 : L <= 11 ? 76 : 62) + 'px'; }
  $('rw').textContent = s.rauswurf + ' %'; $('rwbar').style.width = s.rauswurf + '%';
  $('goalname').textContent = s.goal.name;
  $('goalicon').innerHTML = iconSvg(s.goal.icon, 44);
  $('mood').textContent = s.moodLabel || '–';
  $('goalval').textContent = fmt(Math.min(s.konto, s.goal.cost)) + ' / ' + fmt(s.goal.cost);
  $('goalbar').style.width = Math.min(100, (s.konto / s.goal.cost) * 100) + '%';
  renderShelf(s); renderHelp(s);
  if (window.FX) FX.render(s);
  const into = s.likes % s.likeEvent.every;
  $('likebar').style.width = (into / s.likeEvent.every * 100) + '%';
  $('liketext').textContent = `❤ ${into} / ${s.likeEvent.every} Likes = Glücks-Event`;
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
      ? `Ihr habt ${r.pick} gewählt (${r.votesA}:${r.votesB}) · ${r.win ? 'Treffer' : 'Fehlschlag'}: ${r.money >= 0 ? '+' : ''}${r.money} € · Rauswurf ${r.rw >= 0 ? '+' : ''}${r.rw} %`
      : (wish ? 'Schreib A oder B: Was soll Max kaufen?' : 'Schreib A oder B in den Chat!');
  } else {
    $('decision').className = 'vote'; $('icoA').innerHTML = ''; $('icoB').innerHTML = '';
    $('dno').textContent = s.phase === 'gameover' ? 'RAUSGEWORFEN!' : 'NÄCHSTE ENTSCHEIDUNG';
    $('dtitle').textContent = s.phase === 'gameover' ? 'Der Koffer steht draußen. Neue Runde startet.' : 'Gleich geht\'s weiter …';
    $('timer').textContent = ''; $('cntA').textContent = '0'; $('cntB').textContent = '0';
    $('nameA').textContent = ''; $('nameB').textContent = ''; $('fxA').textContent = ''; $('fxB').textContent = '';
    $('optA').className = 'opt a'; $('optB').className = 'opt b';
    $('status').textContent = 'Spenden und Follower füllen das Live-Konto.';
  }
  const vh = (s.voters || []).map(v => `<div class="${v.choice}">${esc(v.name)}: ${v.choice}</div>`).join('');
  const lc = s.lastChat ? `<div class="lc">Zuletzt im Chat: ${esc(s.lastChat.name)}: „${esc(s.lastChat.text)}“ ${s.lastChat.vote ? '→ Stimme ' + s.lastChat.vote : '→ keine Stimme'}</div>` : '';
  $('voters').innerHTML = vh + lc;
  $('donors').innerHTML = (s.topDonors || []).map((x, i) => `<div class="row2"><span class="n ${i === 0 ? 'gold' : ''}">${['🥇', '🥈', '🥉'][i] || ''} @${esc(x.name)}</span><span class="v">${fmt(x.total)}</span></div>`).join('') || '<div class="row2"><span class="n">Noch niemand</span></div>'
  if (s.honor) $('donors').innerHTML += `<div class="row2 honor"><span class="n">🏆 ${esc(s.honor.name)}</span><span class="v">${s.honor.wins} ${s.honor.wins === 1 ? 'Sieg' : 'Siege'}</span></div>`;
  $('feed').innerHTML = [...(s.feed || [])].reverse().map(f => `<div class="row2"><span class="n">${esc(f.label)}</span><span class="v ${f.amount < 0 ? 'neg' : ''}">${f.amount >= 0 ? '+' : ''}${fmt(f.amount)}</span></div>`).join('');
}
const wfx = o => `kostet ${fmt(o.cost)}${o.rauswurfDelta ? ' · Rauswurf ' + (o.rauswurfDelta > 0 ? '+' : '') + o.rauswurfDelta + ' %' : ''}`;
const fx = o => [o.gain ? '+' + o.gain + ' €' : '', o.loss ? '−' + o.loss + ' €' : ''].filter(Boolean).join(' / ') + `${o.gain || o.loss ? ' · ' : ''}${o.chance}% Chance · Rauswurf ${o.rauswurf >= 0 ? '+' : ''}${o.rauswurf} %`;
const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
setInterval(() => { if (st) render(); }, 500);

// ---------- Regal / Wunschliste ----------
let shelfKey = '', knownBought = null, popIds = new Set();
function renderShelf(s) {
  const gl = s.goals || [];
  const bought = new Set(gl.filter(g => g.bought).map(g => g.id));
  if (knownBought) for (const id of bought) if (!knownBought.has(id)) popIds.add(id);
  knownBought = bought;
  const d = s.decision, wish = d && d.kind === 'wish' && !d.result;
  const key = JSON.stringify([gl.map(g => [g.id, g.icon, g.bought]), s.goalId, wish ? [d.a.goalId, d.b.goalId] : 0, [...popIds]]);
  $('rcount').textContent = `${gl.filter(g => g.bought && !g.final).length} von ${gl.filter(g => !g.final).length} gekauft`;
  if (key === shelfKey) return;
  shelfKey = key;
  const n = gl.length, rows = n <= 22 ? 2 : 3, per = Math.ceil(n / rows);
  const size = Math.max(22, Math.min(50, Math.floor(970 / per) - 8, rows === 3 ? 34 : 50));
  $('shelf').innerHTML = gl.map(g => {
    const cls = ['slot', g.bought ? 'bought' : 'open', g.id === s.goalId && !g.final ? 'next' : '', g.final ? 'final' : '', popIds.has(g.id) ? 'pop' : '',
      wish && g.id === d.a.goalId ? 'cand ca' : '', wish && g.id === d.b.goalId ? 'cand cb' : ''].join(' ');
    return `<div class="${cls}" style="width:${Math.floor(970 / per)}px;height:${size + 4}px" title="${esc(g.name)}">${iconSvg(g.icon, size)}</div>`;
  }).join('');
  if (popIds.size) setTimeout(() => { popIds.clear(); shelfKey = ''; }, 1200);
}

// ---------- "So hilfst du" (Werte kommen aus der config.json) ----------
let slideIdx = 0, slideKey = '', lastSlideAt = 0;
const eur = n => (Math.round(n * 100) / 100).toLocaleString('de-DE') + ' €';
function helpSlides(h) {
  const like = h.likePer > 1 ? `${h.likePer} LIKES = <b>+${eur(h.likeEuro)}</b>` : `LIKE = <b>+${eur(h.like)}</b>`;
  return [
    ['herz', like, 'einfach aufs Herz tippen'],
    ['folgen', `FOLGEN = <b>+${eur(h.follow)}</b>`, ''],
    ['teilen', `TEILEN = <b>+${eur(h.share)}</b>`, ''],
    ['rose', `ROSE = <b>+${eur(h.rose)}</b>`, ''],
    ['geschenk', `GESCHENK = <b>GELD</b>`, `1 💎 = ${eur(h.diamond)}`]
  ];
}
function renderHelp(s) {
  const h = s.help, box = $('help');
  box.classList.toggle('off', !h || !h.enabled);
  if (!h || !h.enabled) return;
  const slides = helpSlides(h);
  const evOn = !!s.event;
  const key = JSON.stringify([slides, evOn]);
  if (key !== slideKey) {
    slideKey = key;
    $('slides').innerHTML = slides.map(x => `<div class="slide">${iconSvg(x[0], 56)}<span>${x[1]}</span><small>${x[2]}</small></div>`).join('')
      + `<div class="slide ev" id="evslide">${iconSvg('stern', 56)}<span>DOPPEL-MINUTE x${s.event ? s.event.mult : 2}!</span><small id="evleft"></small></div>`;
    $('hdots').innerHTML = slides.map(() => '<i></i>').join('');
  }
  const now = Date.now();
  if (now - lastSlideAt > 4500) { lastSlideAt = now; slideIdx = (slideIdx + 1) % slides.length; }
  const els = $('slides').children, dots = $('hdots').children;
  for (let i = 0; i < els.length; i++) els[i].classList.toggle('on', evOn ? i === els.length - 1 : i === slideIdx);
  for (let i = 0; i < dots.length; i++) dots[i].classList.toggle('on', i === slideIdx);
  if (evOn) $('evleft').textContent = 'noch ' + Math.max(0, Math.ceil((s.event.endsAt - now) / 1000)) + ' s · Geschenke, Folgen, Teilen zählen mehr';
}

// ---------- Danke-Streifen ----------
const thxQ = []; let thxBusy = false;
function thanks(t) {
  thxQ.push(t); while (thxQ.length > 4) thxQ.shift();
  if (!thxBusy) nextThx();
}
function nextThx() {
  const t = thxQ.shift(), el = $('thx');
  if (!t) { thxBusy = false; el.className = 'thx'; return; }
  thxBusy = true;
  const icon = t.kind === 'gift' ? 'geschenk' : t.kind === 'follow' ? 'folgen' : 'teilen';
  el.className = 'thx on ' + t.kind;
  el.innerHTML = `${iconSvg(icon, 40)}<span class="t">DANKE @${esc(t.name)} · ${esc(t.text)}</span><span class="amt">+${fmt(t.amount)}</span>`;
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
  $('who').textContent = mama ? 'MAMA' : 'MAX';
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
