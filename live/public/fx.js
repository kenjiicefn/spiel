'use strict';
// Overlay-Effekte ab v1.12: Zufalls-Events (Vollbild-Einblendung), Challenge-/Mini-Spiel-Leiste, Sieger-Einblendung,
// Dank-Stufen (Konfetti, Punkteregen, Leuchten, Wackeln) und alle Töne (synthetisch per WebAudio, keine Dateien, keine Sprache).
// Während einer Abstimmung (Ansage/Stimmabgabe) gibt es nur kleine Banner oben (statt der Kopfzeile), nie Karten über der Abstimmung.
(function () {
  const $ = id => document.getElementById(id);
  const esc = t => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const eur = n => Math.round(n).toLocaleString('de-DE') + ' Spiel-€';
  const rnd = (a, b) => a + Math.random() * (b - a);
  const stage = $('stage');
  let S = null, first = true, voting = false;
  const seen = { ev: 0, chStart: 0, chDone: 0, mi: 0, miRes: 0, ru: 0, ruDone: 0, likes: null, ms: 0, likeAt: 0 };

  // ---------- Töne ----------
  let ctx = null, master = null, noiseBuf = null, out = null;   // out: Lautstärke-Knoten der gerade gespielten Gruppe
  function ac() {
    try {
      if (!ctx) { ctx = new (window.AudioContext || window.webkitAudioContext)(); master = ctx.createGain(); master.gain.value = 0.55; master.connect(ctx.destination); }
      if (ctx.state === 'suspended') ctx.resume().catch(() => { });
    } catch (e) { ctx = null; }
    return ctx;
  }
  function osc(type, f0, t0, dur, vol, f1, att) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t0); if (f1) o.frequency.exponentialRampToValueAtTime(f1, t0 + dur);
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + (att || 0.01)); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(out || master); o.start(t0); o.stop(t0 + dur + 0.05);
  }
  function noise(t0, dur, vol, ftype, f0, f1, q) {
    if (!noiseBuf) { noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
    const f = ctx.createBiquadFilter(); f.type = ftype; f.frequency.setValueAtTime(f0, t0); if (f1) f.frequency.exponentialRampToValueAtTime(f1, t0 + dur); if (q) f.Q.value = q;
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + Math.min(0.08, dur / 3)); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    s.connect(f); f.connect(g); g.connect(out || master); s.start(t0); s.stop(t0 + dur + 0.05);
  }
  const SFX = {
    ding: t => { osc('sine', 1318, t, 0.7, 0.28); osc('sine', 2637, t, 0.4, 0.08); },
    pop: t => osc('sine', 700, t, 0.18, 0.3, 180),
    coin: t => { osc('square', 1568, t, 0.09, 0.12); osc('square', 2093, t + 0.08, 0.4, 0.12); },
    cash: t => { for (let i = 0; i < 4; i++) { osc('square', 1568 + i * 130, t + i * 0.07, 0.12, 0.09); } osc('sine', 2093, t + 0.3, 0.9, 0.22); osc('sine', 3136, t + 0.3, 0.6, 0.08); noise(t, 0.12, 0.12, 'highpass', 3000); },
    win: t => { [523, 659, 784, 1047].forEach((f, i) => osc('triangle', f, t + i * 0.09, 0.35, 0.25)); osc('sine', 2093, t + 0.4, 0.8, 0.1); },
    fanfare: t => { [[523, 0], [659, 0.14], [784, 0.28], [1047, 0.42]].forEach(([f, d]) => { osc('square', f, t + d, d === 0.42 ? 0.7 : 0.16, 0.13); osc('triangle', f / 2, t + d, d === 0.42 ? 0.7 : 0.16, 0.2); }); },
    fail: t => { osc('sawtooth', 330, t, 0.5, 0.16, 110); osc('sawtooth', 247, t + 0.35, 0.7, 0.16, 82); },
    whoosh: t => noise(t, 0.6, 0.3, 'bandpass', 300, 3500, 1.2),
    siren: t => { for (let i = 0; i < 6; i++) osc('sawtooth', i % 2 ? 640 : 880, t + i * 0.36, 0.34, 0.09, i % 2 ? 880 : 640); },
    rain: t => { noise(t, 4.5, 0.16, 'highpass', 1800); noise(t, 4.5, 0.08, 'bandpass', 700, 0, 0.6); },
    thunder: t => { noise(t, 0.25, 0.4, 'highpass', 2500); noise(t + 0.1, 3, 0.7, 'lowpass', 500, 60); osc('sine', 70, t + 0.15, 2.2, 0.35, 35); },
    coo: t => { [0, 0.28, 0.56].forEach((d, i) => { osc('sine', 330 - i * 20, t + d, 0.22, 0.2, 230); osc('sine', 660 - i * 40, t + d, 0.22, 0.04, 460); }); osc('triangle', 900, t + 0.95, 0.5, 0.06, 2400); },
    guitar: t => { [196, 247, 294, 392, 494, 392, 294, 247].forEach((f, i) => { osc('triangle', f, t + i * 0.17, 0.9, 0.18); osc('sine', f * 2, t + i * 0.17, 0.5, 0.05); }); },
    phone: t => { for (let r = 0; r < 3; r++) for (let k = 0; k < 6; k++) { const s = t + r * 1.0 + k * 0.07; osc('square', 1000, s, 0.05, 0.07); osc('square', 1250, s + 0.035, 0.035, 0.07); } },
    // v1.14: eigene Töne (kein Kassen- oder Münzklang)
    follow: t => { [784, 988, 1175, 1568, 1976].forEach((f, i) => { osc('triangle', f, t + i * 0.085, 0.38, 0.2); osc('sine', f * 2, t + i * 0.085, 0.22, 0.05); }); osc('sine', 2637, t + 0.5, 0.7, 0.07); },
    like: t => { osc('sine', 880, t, 0.09, 0.12, 1320); },
    share: t => { noise(t, 0.28, 0.14, 'bandpass', 500, 2600, 1.1); osc('triangle', 523, t + 0.18, 0.2, 0.2); osc('triangle', 784, t + 0.3, 0.45, 0.22); },
    milestone: t => { [[523, 659, 784], [659, 784, 1047], [784, 1047, 1319]].forEach((ch, i) => ch.forEach(f => osc('triangle', f, t + i * 0.16, i === 2 ? 0.9 : 0.3, 0.12))); osc('sine', 2093, t + 0.5, 0.8, 0.06); },
    goal: t => { [392, 523, 659, 784, 1047].forEach((f, i) => { osc('square', f, t + i * 0.07, 0.14, 0.07); osc('triangle', f, t + i * 0.07, 0.3, 0.14); }); osc('sine', 1568, t + 0.38, 0.9, 0.12); },
    dankS: t => { SFX.ding(t); },
    dankM: t => { SFX.cash(t); },
    dankL: t => { SFX.fanfare(t); SFX.cash(t + 0.5); },
    dankXL: t => { SFX.whoosh(t); SFX.fanfare(t + 0.1); SFX.cash(t + 0.6); SFX.win(t + 1.2); noise(t + 0.55, 1.6, 0.18, 'highpass', 4000); }
  };
  // Lautstärke-Gruppen (Panel, Abschnitt "Töne"): follow, like, share, milestone, event (auch Challenge/Rush/Dank-Stufen), buy
  const GROUP = { follow: 'follow', like: 'like', share: 'share', milestone: 'milestone', goal: 'buy' };
  function sfx(name, grp) {
    const sn = (S && S.sounds) || {}, g = grp || GROUP[name] || 'event';
    if (sn.enabled === false) return;
    const vol = sn[g] == null ? 0.7 : Number(sn[g]);
    if (!(vol > 0)) return;
    if (!ac()) return;
    try { const gn = ctx.createGain(); gn.gain.value = Math.min(1, vol); gn.connect(master); out = gn; (SFX[name] || SFX.ding)(ctx.currentTime + 0.03); } catch (e) { /* Ton ist nur Zugabe */ } finally { out = null; }
  }
  addEventListener('click', () => { if (ctx && ctx.state === 'suspended') ctx.resume(); });

  // ---------- Partikel ----------
  const pfx = $('pfx'); let pcount = 0;
  function P(cls, style, text, life) {
    if (pcount > 260) return;
    pcount++;
    const el = document.createElement('i'); el.className = cls; el.style.cssText = style; if (text) el.textContent = text;
    pfx.appendChild(el); setTimeout(() => { el.remove(); pcount--; }, life);
  }
  const COLORS = ['#ffd25a', '#ff4d3d', '#6df0b5', '#8fd2ff', '#ff7ac8', '#ffffff'];
  const coins = (n, sec) => { for (let i = 0; i < n; i++) P('coin', `left:${rnd(1, 96)}%;--d:${rnd(1.6, 2.8)}s;--dl:${rnd(0, sec || 1)}s;--s:${rnd(0.7, 1.3)}`, '', 5200 + (sec || 1) * 1000); };
  const confetti = (n, sec) => { for (let i = 0; i < n; i++) P('conf', `left:${rnd(0, 98)}%;--d:${rnd(2, 3.4)}s;--dl:${rnd(0, sec || 1)}s;--dx:${rnd(-160, 160)}px;--c:${COLORS[i % COLORS.length]}`, '', 6000 + (sec || 1) * 1000); };
  const rain = (n, sec) => { for (let i = 0; i < n; i++) P('drop', `left:${rnd(0, 100)}%;--d:${rnd(0.7, 1.1)}s;--dl:${rnd(0, 0.8)}s`, '', sec * 1000 + 600); };
  const notes = n => { for (let i = 0; i < n; i++) P('note', `left:${rnd(3, 92)}%;--d:${rnd(3, 5)}s;--dl:${rnd(0, 3)}s;--dx:${rnd(-120, 120)}px;--fs:${rnd(40, 80)}px;--c:${COLORS[i % 5]}`, ['♪', '♫', '♬'][i % 3], 8500); };
  const birds = n => { for (let i = 0; i < n; i++) P('bird', `top:${rnd(120, 900)}px;--d:${rnd(2.4, 3.8)}s;--dl:${rnd(0, 1.6)}s;--dy:${rnd(-160, 160)}px`, i === 0 ? '🕊️' : '🐦', 6000); };
  const sparks = n => { for (let i = 0; i < n; i++) P('spark', `left:${rnd(2, 96)}%;top:${rnd(120, 1100)}px;--d:${rnd(1.2, 2.2)}s;--dl:${rnd(0, 2.5)}s;--fs:${rnd(28, 64)}px`, ['✦', '✧', '★'][i % 3], 5500); };
  const lightning = () => { for (let k = 0; k < 3; k++) setTimeout(() => P('bolt', '', '', 1000), k * 1700); };
  const siren = sec => P('siren', `animation-duration:.6s;--n:${Math.ceil(sec / 0.6)}`, '', sec * 1000);

  function shake(a, ms) {
    stage.style.setProperty('--a', a); stage.classList.remove('shake'); void stage.offsetWidth;
    stage.style.setProperty('--sd', ms + 'ms'); stage.classList.add('shake');
    clearTimeout(shake.t); shake.t = setTimeout(() => stage.classList.remove('shake'), ms + 50);
  }
  function glow(color, ms) {
    const g = $('glow'); g.style.setProperty('--gc', color); g.style.setProperty('--gd', ms + 'ms'); g.classList.remove('on'); void g.offsetWidth; g.classList.add('on');
  }

  // Animation eines Events (gross; im kleinen Banner nur Ton + leichte Partikel)
  function runAnim(a, sec, small) {
    const k = small ? 0.25 : 1;
    switch (a) {
      case 'siren': if (!small) siren(sec); break;
      case 'rain': rain(Math.round(80 * k), sec); break;
      case 'lightning': if (!small) { lightning(); shake(10, 600); setTimeout(() => shake(14, 700), 1700); rain(40, sec); } break;
      case 'coins': coins(Math.round(40 * k) + 4, 1.2); break;
      case 'birds': birds(small ? 2 : 6); break;
      case 'notes': notes(Math.round(22 * k) + 2); break;
      case 'phone': if (!small) $('pcard').classList.add('ring'); break;
      case 'sparkle': sparks(Math.round(26 * k) + 3); break;
      case 'shake': if (!small) shake(9, 700); break;
    }
  }

  // ---------- Einblendungen (eine nach der anderen) ----------
  const popQ = []; let popCur = null, popT = null;
  const isSmall = () => voting || (popCur && popCur.small);
  function fit(el, min) {
    el.style.fontSize = '';
    let fs = parseFloat(getComputedStyle(el).fontSize);
    while (el.scrollWidth > el.clientWidth + 1 && fs > min) { fs -= 2; el.style.fontSize = fs + 'px'; }
  }
  function applySize() {
    const el = $('pop'); if (!el.classList.contains('on')) return;
    el.classList.toggle('small', isSmall());
    fit($('ptit'), 22);
  }
  function pushPop(p) {
    popQ.push(p); popQ.sort((a, b) => b.prio - a.prio);
    while (popQ.length > 5) popQ.pop();
    if (!popCur) nextPop();
  }
  function nextPop() {
    const p = popQ.shift();
    if (!p) { popCur = null; return; }
    popCur = p;
    const el = $('pop'), card = $('pcard');
    card.classList.remove('ring');
    $('pico').innerHTML = p.image ? `<img src="${esc(p.image)}" alt="">` : esc(p.icon || '');
    $('ptag').textContent = p.tag || '';
    $('ptit').textContent = p.title || '';
    $('ptxt').textContent = p.text || '';
    $('pchips').innerHTML = (p.chips || []).map(c => `<b class="${c.c || ''}">${esc(c.t)}</b>`).join('');
    el.className = 'pop on ' + (p.cls || '') + (isSmall() ? ' small' : '');
    void el.offsetWidth;
    fit($('ptit'), 22);
    try { if (p.start) p.start(isSmall()); } catch (e) { /* Effekt ist nur Zugabe */ }
    clearTimeout(popT);
    popT = setTimeout(() => { el.classList.add('out'); setTimeout(() => { el.className = 'pop'; popCur = null; nextPop(); }, 380); }, p.dur);
  }
  const chipEur = (n, label) => n ? [{ t: (n > 0 ? '+' : '−') + eur(Math.abs(n)), c: n > 0 ? 'up' : 'down' }] : [];
  const chipRw = n => n ? [{ t: 'Rauswurf ' + (n > 0 ? '+' : '−') + Math.abs(n) + ' %', c: n > 0 ? 'down' : 'up' }] : [];
  const chips = d => d ? chipEur(d.konto).concat(chipRw(d.rauswurf)) : [];

  function eventPop(e) {
    pushPop({ prio: 3, kind: 'event', cls: 'ev tone-' + e.tone, tag: 'EREIGNIS', icon: e.icon, image: e.image, title: e.title, text: e.text, chips: chips(e.delta), dur: Math.max(3000, e.durSec * 1000),
      start: small => { sfx(e.sound); runAnim(e.anim, e.durSec, small); } });
  }
  function notePop(tag, icon, title, text, dur, cls) {
    pushPop({ prio: 2, kind: 'note', small: true, cls: 'note ' + (cls || ''), tag, icon, title, text, chips: [], dur, start: () => { } });
  }
  function winPop(m) {
    const r = m.result;
    if (!r || !r.winner) return;
    pushPop({ prio: 3, kind: 'win', cls: 'win', tag: 'GEWINNER · ' + m.title.toUpperCase(), icon: '🏆', title: r.winner.name, text: r.info + (r.others ? ` · ${r.others} weitere richtig` : '') + (r.rank ? ` · Platz ${r.rank} auf der Fan-Wand` : ''), chips: chips(r.delta), dur: 7000,
      start: small => { sfx('win'); if (!small) { confetti(70, 1.2); sparks(14); glow('rgba(255,210,90,.8)', 1600); shake(4, 400); } else confetti(8, 0.5); } });
  }

  // Dank-Stufen: klein / mittel / groß / riesig (nur Dank, nie eine Aufforderung; kein Name eines Geschenks, kein Wert, kein Betrag im Bild)
  function dank(m) {
    const sc = Math.max(0.25, Math.min(3, m.scale || 1)), t = m.tier | 0;
    const n = x => Math.max(1, Math.round(x * sc));
    if (t === 0) {
      sfx('dankS'); coins(voting ? 2 : n(7), 0.4); glow('rgba(255,210,90,.55)', 900);
      return;
    }
    const dur = [0, 3600, 5200, 7600][t] * Math.min(1.5, Math.max(0.75, sc));
    pushPop({ prio: 3 + t, kind: 'dank', cls: 'dank g' + t, tag: 'DANKE!', icon: ['', '💛', '🎉', '🌟'][t], title: m.name, text: 'Danke fürs Dabeisein', chips: [], dur,
      start: small => {
        sfx(['', 'dankM', 'dankL', 'dankXL'][t]);
        glow(t === 3 ? 'rgba(255,122,200,.85)' : 'rgba(255,210,90,.8)', 1500);
        if (small) { coins(n(8), 0.6); return; }
        coins(n([0, 26, 40, 70][t]), 1.2);
        if (t >= 2) { confetti(n(t === 2 ? 40 : 90), 1.5); shake(t === 2 ? 5 * sc : 12 * sc, t === 2 ? 450 : 900); }
        if (t === 3) { P('sun', '', '', dur); for (let k = 1; k <= 3; k++) setTimeout(() => { coins(n(30), 0.8); confetti(n(40), 0.8); shake(8 * sc, 500); }, k * 1700); }
      } });
  }

  // ---------- Leiste: Challenge / Mini-Spiel ----------
  const num = n => Math.round(n).toLocaleString('de-DE');
  const mmss = ms => { const s = Math.max(0, Math.ceil(ms / 1000)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  let lastTit = '';
  function renderAct(s) {
    const act = $('act'), ru = s.rush, ch = ru ? null : s.challenge, mi = ru ? null : s.mini, on = !!(ch || mi || ru);
    act.classList.toggle('on', on); $('help').classList.toggle('yield', on);
    if (!on) { lastTit = ''; return; }
    const now = Date.now();
    let tag, tit, timer = '', fill = 0, txt = '', cls = '';
    if (ru) {
      tag = 'LIKE-RUSH'; cls = 'rush';
      if (ru.state === 'run') { tit = 'JEDER LIKE ZÄHLT ×' + ru.mult; timer = mmss(ru.endsAt - now); fill = ru.progress / ru.target; txt = `${num(ru.progress)} / ${num(ru.target)} Likes`; }
      else { cls += ru.ok ? ' ok' : ' fail'; tit = ru.ok ? 'RUSH GESCHAFFT!' : 'NICHT GESCHAFFT'; fill = ru.ok ? 1 : ru.progress / ru.target; txt = ru.ok ? (chips(ru.delta).map(c => c.t).join(' · ') || 'Danke euch!') : `${num(ru.progress)} / ${num(ru.target)} Likes · beim nächsten Mal`; }
    } else if (ch) {
      tag = 'CHALLENGE';
      if (ch.state === 'run') { tit = ch.title; timer = mmss(ch.endsAt - now); fill = ch.progress / ch.target; txt = `${ch.progress} / ${ch.target} ${ch.unit}`; }
      else {
        cls = ch.ok ? 'ok' : 'fail'; tit = ch.ok ? 'GESCHAFFT!' : 'NICHT GESCHAFFT'; fill = ch.ok ? 1 : ch.progress / ch.target;
        txt = chips(ch.delta).map(c => c.t).join(' · ') || `${ch.progress} / ${ch.target} ${ch.unit}`;
      }
    } else {
      tag = 'MINI-SPIEL'; cls = 'mini';
      if (mi.state === 'open') {
        const instr = mi.type === 'coin' ? 'KOPF oder ZAHL?' : mi.type === 'number' ? `Zahl von ${mi.min} bis ${mi.max}` : mi.type === 'riddle' ? `${mi.q} (${mi.letters} Buchst.)` : mi.type === 'poll' ? `${mi.q} JA oder NEIN?` : mi.type === 'guess' ? 'Schätze den Kontostand!' : mi.word;
        tit = mi.type === 'poll' || mi.type === 'riddle' ? instr : `${mi.title}: ${instr}`;
        const left = mi.paused ? mi.left : mi.endsAt - now;
        timer = mi.paused ? 'PAUSE' : mmss(left); fill = Math.max(0, Math.min(1, left / (mi.durSec * 1000)));
        txt = mi.paused ? 'Erst die Abstimmung, dann geht es weiter' : mi.type === 'coin' ? `Kopf ${mi.counts.KOPF}  ·  Zahl ${mi.counts.ZAHL}` : mi.type === 'number' || mi.type === 'guess' ? `${mi.players} Tipps` : mi.type === 'poll' ? `JA ${mi.counts.JA}  ·  NEIN ${mi.counts.NEIN}` : 'Wer es zuerst schreibt, gewinnt';
        if (mi.paused) cls += ' paused';
      } else {
        const r = mi.result; tit = mi.type === 'poll' ? 'ERGEBNIS' : r.winner ? 'SIEGER: ' + r.winner.name : 'Kein Sieger'; fill = 1; txt = r.info; cls += ' done';
      }
    }
    act.className = 'act on ' + cls;
    $('atag').textContent = tag;
    if (tit !== lastTit) { lastTit = tit; $('atit').textContent = tit; fit($('atit'), 22); }
    $('atime').textContent = timer; $('atime').style.fontSize = timer === 'PAUSE' ? '28px' : '';
    $('abari').style.width = Math.max(0, Math.min(1, fill)) * 100 + '%';
    $('abart').textContent = txt;
  }

  // ---------- Zustand verarbeiten ----------
  function render(s) {
    S = s;
    const v = s.phase === 'announce' || s.phase === 'vote';
    if (v !== voting) { voting = v; applySize(); }
    const ev = s.zevent, ch = s.challenge, mi = s.mini;
    if (first) {   // Seite neu geladen: laufende Dinge nur anzeigen, nicht noch einmal abspielen
      first = false;
      if (s.rush) { seen.ru = s.rush.seq; if (s.rush.state === 'done') seen.ruDone = s.rush.seq; }
      if (ev) seen.ev = ev.seq; if (ch) { seen.chStart = ch.seq; if (ch.state === 'done') seen.chDone = ch.seq; } if (mi) { seen.mi = mi.seq; if (mi.state === 'result') seen.miRes = mi.seq; }
    }
    if (ev && ev.seq !== seen.ev) { seen.ev = ev.seq; eventPop(ev); }
    if (ch && ch.seq !== seen.chStart) { seen.chStart = ch.seq; sfx('whoosh'); setTimeout(() => sfx('ding'), 350); notePop('CHALLENGE', ch.icon, ch.title, ch.hint, 4500, 'chal'); }
    if (ch && ch.state === 'done' && ch.seq !== seen.chDone) {
      seen.chDone = ch.seq; sfx(ch.ok ? 'win' : 'fail');
      if (ch.ok && !voting) { confetti(36, 1); glow('rgba(109,240,181,.7)', 1400); }
    }
    if (mi && mi.seq !== seen.mi) { seen.mi = mi.seq; sfx('whoosh'); setTimeout(() => sfx('ding'), 350); notePop('MINI-SPIEL', mi.icon, mi.title, mi.q || mi.prompt, 4500, 'mini'); }
    if (mi && mi.state === 'result' && mi.seq !== seen.miRes) { seen.miRes = mi.seq; if (mi.result.winner) winPop(mi); else sfx(mi.type === 'poll' ? 'ding' : 'fail'); }
    // Like-Rush: Start (Banner + Ton), Ende (Konfetti oder Ton)
    const ru = s.rush;
    if (ru && ru.seq !== seen.ru) { seen.ru = ru.seq; sfx('whoosh'); setTimeout(() => sfx('ding'), 350); notePop('LIKE-RUSH', '🔥', 'LIKE-RUSH!', `${num(ru.target)} Likes in ${ru.durSec} s · jeder Like zählt ×${ru.mult}`, 4500, 'mini rush'); }
    if (ru && ru.state === 'done' && ru.seq !== seen.ruDone) {
      seen.ruDone = ru.seq;
      if (ru.ok) { winRush(ru); } else sfx('fail');
    }
    // Töne: Likes (dezent, gedrosselt), Meilenstein
    if (seen.likes == null) { seen.likes = s.likes; seen.ms = Math.floor(s.likes / s.likeEvent.every); }
    else {
      const t = Date.now();
      if (s.likes > seen.likes && t - (seen.likeAt || 0) > (ru && ru.state === 'run' ? 1000 : 2200)) { seen.likeAt = t; sfx('like'); }
      seen.likes = s.likes;
      const ms = Math.floor(s.likes / s.likeEvent.every);
      if (ms > seen.ms) { seen.ms = ms; msSfx(); }
    }
    renderAct(s);
  }
  let msAt = 0;
  function msSfx() { const t = Date.now(); if (t - msAt > 3000) { msAt = t; sfx('milestone'); } }
  function winRush(ru) {
    pushPop({ prio: 3, kind: 'win', cls: 'win', tag: 'LIKE-RUSH', icon: '🔥', title: 'GESCHAFFT!', text: 'Alle zusammen · danke fürs Liken', chips: chips(ru.delta), dur: 5500,
      start: small => { sfx('win'); if (!small) { confetti(70, 1.2); sparks(14); glow('rgba(255,160,60,.8)', 1600); shake(4, 400); } else confetti(10, 0.5); } });
  }
  // Ereignisse aus dem Overlay (WebSocket): Folgen, Teilen, Like-Marken, Kauf
  function thx(t) { if (t.kind === 'follow') sfx('follow'); else if (t.kind === 'share') sfx('share'); else if (t.kind === 'likes') msSfx(); }

  window.FX = { render, dank, sfx, thx, _pop: pushPop };
})();
