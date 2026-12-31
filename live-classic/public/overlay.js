const CLIENT_VER = '1.10.6';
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
  $('goalval').textContent = fmt(Math.min(s.konto, s.goal.cost)) + ' / ' + fmt(s.goal.cost);
  $('goalbar').style.width = Math.min(100, (s.konto / s.goal.cost) * 100) + '%';
  const into = s.likes % s.likeEvent.every;
  $('likebar').style.width = (into / s.likeEvent.every * 100) + '%';
  $('liketext').textContent = `❤ ${into} / ${s.likeEvent.every} Likes bis zum Meilenstein`;
  // Entscheidung
  const d = s.decision, secs = Math.max(0, Math.ceil((s.phaseEndsAt - Date.now()) / 1000));
  if (d) {
    $('dno').textContent = 'ENTSCHEIDUNG #' + d.no;
    $('dtitle').textContent = d.title;
    $('nameA').textContent = d.a.label; $('nameB').textContent = d.b.label;
    $('fxA').textContent = fx(d.a); $('fxB').textContent = fx(d.b);
    $('cntA').textContent = d.votesA; $('cntB').textContent = d.votesB;
    $('timer').textContent = (s.phase === 'vote' || s.phase === 'announce') ? secs + 's' : '';
    const r = d.result;
    $('optA').className = 'opt a' + (r ? (r.pick === 'A' ? ' win' : ' lose') : '');
    $('optB').className = 'opt b' + (r ? (r.pick === 'B' ? ' win' : ' lose') : '');
    $('status').textContent = r
      ? `Ihr habt ${r.pick} gewählt (${r.votesA}:${r.votesB}) · ${r.win ? 'Treffer' : 'Fehlschlag'}: ${r.money >= 0 ? '+' : ''}${r.money} € · Rauswurf ${r.rw >= 0 ? '+' : ''}${r.rw} %`
      : 'Schreib A oder B in den Chat!';
  } else {
    $('dno').textContent = s.phase === 'gameover' ? 'RAUSGEWORFEN!' : 'NÄCHSTE ENTSCHEIDUNG';
    $('dtitle').textContent = s.phase === 'gameover' ? 'Der Koffer steht draußen. Neue Runde startet.' : 'Gleich geht\'s weiter …';
    $('timer').textContent = ''; $('cntA').textContent = '0'; $('cntB').textContent = '0';
    $('nameA').textContent = ''; $('nameB').textContent = ''; $('fxA').textContent = ''; $('fxB').textContent = '';
    $('optA').className = 'opt a'; $('optB').className = 'opt b';
    $('status').textContent = 'Gleich entscheidet ihr wieder!';
  }
  const vh = (s.voters || []).map(v => `<div class="${v.choice}">${esc(v.name)}: ${v.choice}</div>`).join('');
  const lc = s.lastChat ? `<div class="lc">Zuletzt im Chat: ${esc(s.lastChat.name)}: „${esc(s.lastChat.text)}“ ${s.lastChat.vote ? '→ Stimme ' + s.lastChat.vote : '→ keine Stimme'}</div>` : '';
  $('voters').innerHTML = vh + lc;
  $('donors').innerHTML = (s.topDonors || []).map((x, i) => `<div class="row2"><span class="n ${i === 0 ? 'gold' : ''}">${['🥇', '🥈', '🥉'][i] || ''} @${esc(x.name)}</span><span class="v">${x.total} Pkt</span></div>`).join('') || '<div class="row2"><span class="n">Stimm ab und steh hier</span></div>';
  $('feed').innerHTML = [...(s.feed || [])].reverse().map(f => `<div class="row2"><span class="n">${esc(f.label)}</span><span class="v ${f.amount < 0 ? 'neg' : ''}">${f.amount >= 0 ? '+' : ''}${fmt(f.amount)}</span></div>`).join('');
}
const fx = o => `${o.gain ? '+' + o.gain + ' €' : ''}${o.loss ? ' / −' + o.loss + ' €' : ''} · ${o.chance}% Chance · Rauswurf ${o.rauswurf >= 0 ? '+' : ''}${o.rauswurf} %`.replace(/^ · /, '');
const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
setInterval(() => { if (st) render(); }, 500);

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
