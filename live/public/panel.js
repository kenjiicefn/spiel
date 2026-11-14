'use strict';
// Steuer-Panel: spricht nur mit /api/panel/... (der Server erlaubt das nur vom eigenen Rechner)
const $ = id => document.getElementById(id);
const esc = t => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = n => Math.round(n).toLocaleString('de-DE') + ' Spiel-€';
let P = null, editId = null, chosenIcon = 'stern', goalsKey = '', msgT = null;

function msg(text, ok) { const m = $('msg'); m.textContent = text; m.className = 'msg on ' + (ok ? 'ok' : 'err'); clearTimeout(msgT); msgT = setTimeout(() => m.className = 'msg', 2600); }
async function act(body, quiet) {
  try {
    const r = await fetch('/api/panel/action', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const j = await r.json().catch(() => ({ ok: false, error: 'Keine Antwort' }));
    if (!quiet) msg(j.ok ? 'Erledigt' : (j.error || 'Fehler'), j.ok);
    refresh(); return j;
  } catch (e) { msg('Keine Verbindung zum Programm', false); return { ok: false }; }
}
async function refresh() {
  try {
    const r = await fetch('/api/panel/state');
    if (r.status === 403) { document.body.innerHTML = '<p style="padding:20px">Dieses Steuer-Panel funktioniert nur auf dem Rechner, auf dem Max LIVE läuft (localhost).</p>'; clearInterval(timer); return; }
    P = await r.json(); render();
  } catch (e) { /* naechster Versuch */ }
}

function render() {
  const s = P.state;
  $('ver').textContent = 'v' + s.ver;
  const kv = (k, v) => `<div class="kv"><small>${k}</small><b>${v}</b></div>`;
  const left = Math.max(0, Math.ceil((s.phaseEndsAt - Date.now()) / 1000));
  const phases = { pause: 'Pause', announce: 'Ansage', vote: 'Abstimmung', result: 'Ergebnis', gameover: 'Game Over' };
  $('state').innerHTML = kv('Kontostand', fmt(s.konto)) + kv('Rauswurf', s.rauswurf + ' %') + kv('Ziel', esc(s.goal.name) + ' (' + fmt(s.goal.cost) + ')') + kv('Phase', (phases[s.phase] || s.phase) + ' · ' + left + ' s')
    + kv('Zuschauer', s.viewers) + kv('Likes', s.likes) + kv('Runde / Rekord', s.round + ' · ' + fmt(s.record)) + kv('Tagesform', esc(P.moodLabel || '–'))
    + kv('Bonus-Minute', s.event ? 'läuft noch ' + Math.max(0, Math.ceil((s.event.endsAt - Date.now()) / 1000)) + ' s' : 'aus') + kv('Verbindung', s.conn === 'live' ? 'TikTok live' : s.conn === 'sim' ? 'Test' : 'wartet')
    + kv('Event', s.zevent ? esc(s.zevent.title) : '–') + kv('Challenge', s.challenge ? esc(s.challenge.title) + (s.challenge.state === 'run' ? ' (' + s.challenge.progress + '/' + s.challenge.target + ')' : '') : '–') + kv('Like-Rush', s.rush ? (s.rush.state === 'run' ? s.rush.progress + '/' + s.rush.target + ' Likes' : s.rush.ok ? 'geschafft' : 'verfehlt') : '–') + kv('Mini-Spiel', s.mini ? esc(s.mini.title) + (s.mini.paused ? ' (pausiert)' : '') : '–') + kv('Modus', s.fxCfg.calm ? 'ruhig' : 'normal');
  $('goalinfo').textContent = 'Reihenfolge = Reihenfolge der Wunschliste. „Ziel“ wählt, was Max als Nächstes kauft.';
  // Ziele
  const gk = JSON.stringify([P.goals, s.goalId]);
  if (gk !== goalsKey) {
    goalsKey = gk;
    $('goals').innerHTML = P.goals.map((g, i) => `<div class="g ${g.bought ? 'bought' : ''} ${g.id === s.goalId ? 'cur' : ''}" data-id="${esc(g.id)}"><span class="ico">${iconSvg(g.icon, 34)}</span><span class="nm">${esc(g.name)}<small>${fmt(g.cost)} · Rauswurf ${g.rauswurfDelta >= 0 ? '+' : ''}${g.rauswurfDelta} %${g.bought ? ' · gekauft' : ''}${g.final ? ' · Endziel' : ''}</small></span>`
      + `<button data-g="move" data-dir="-1" title="nach oben">▲</button><button data-g="move" data-dir="1" title="nach unten">▼</button>`
      + (g.final || g.bought ? '' : `<button data-g="target" title="Als nächstes Ziel wählen">Ziel</button>`) + `<button data-g="edit" title="Bearbeiten">✎</button><button data-g="del" class="warn" title="Löschen">✕</button></div>`).join('');
  }
  // Einstellungen anzeigen (nur wenn Feld nicht gerade bearbeitet wird)
  const setv = (id, v) => { const el = $(id); if (el && document.activeElement !== el) el.value = v; };
  setv('svoteSec', P.settings.voteSec);
  for (const k of Object.keys(P.settings)) setv('val_' + k, P.settings[k]);
  document.querySelectorAll('#idle button').forEach(b => b.classList.toggle('on', b.dataset.val === P.settings.idleMode));
  document.querySelectorAll('#help button').forEach(b => b.classList.toggle('on', String(P.settings.helpPanel) === b.dataset.val));
  $('bhold').hidden = !!s.holdDecisions; $('bunhold').hidden = !s.holdDecisions;
  const segOn = (id, v) => document.querySelectorAll('#' + id + ' button').forEach(b => b.classList.toggle('on', String(v) === b.dataset.val));
  segOn('calm', P.settings.calm); segOn('evon', P.settings.eventsOn); segOn('chon', P.settings.challengesOn); segOn('mion', P.settings.miniOn); segOn('ruon', P.settings.rushOn); segOn('snon', P.settings.soundOn); segOn('gfon', P.settings.dankFxOn); segOn('safe', P.settings.safeMode); segOn('dmon', P.settings.dankMeldungen); segOn('dgon', P.settings.dankGeld); segOn('dyon', P.settings.dailyOn); segOn('auon', P.settings.audienceOn);
  renderRules();
  fillSel('selev', P.lists.events); fillSel('selch', P.lists.challenges); fillSel('selmi', P.lists.minis);
  document.querySelectorAll('#moods button').forEach(b => b.classList.toggle('on', b.dataset.v === P.mood));
}

// Regel-Check: gruen/rot je Pruefung, darunter die ersten Treffer
function renderRules() {
  const R = P.rules; if (!R) return;
  $('rulesum').innerHTML = `<b class="${R.ok ? 'okc' : 'errc'}">${R.ok ? 'Alles grün' : 'ROT: bitte beheben'}</b> · Sicherer Modus ${R.safeMode ? '<b class="okc">AN</b>' : '<b class="errc">AUS</b>'} · ${R.stats.active || 0} aktive / ${R.stats.off || 0} deaktivierte Sprachzeilen`;
  $('rulelist').innerHTML = R.checks.map(c => `<li class="${c.ok ? 'ok' : 'bad'}"><span class="dot"></span>${esc(c.label)}</li>`).join('')
    + R.findings.map(f => `<li class="bad sub">${esc(f.where)}: „${esc(f.text)}“ → ${esc(f.match)}</li>`).join('');
}
// Auswahllisten (Events, Challenges, Mini-Spiele): nur neu aufbauen, wenn sich die Liste aendert
const selKeys = {};
function fillSel(id, list) {
  const k = JSON.stringify(list); if (selKeys[id] === k) return; selKeys[id] = k;
  const el = $(id), cur = el.value;
  el.innerHTML = '<option value="">zufällig</option>' + list.map(x => `<option value="${esc(x.id)}">${esc(x.icon)} ${esc(x.title)}</option>`).join('');
  if (cur) el.value = cur;
}
// einmalig aufgebaute Teile
const VAL_LABELS = { followEuro: 'Folgen (Spiel-€)', shareEuro: 'Teilen (Spiel-€)', likeEuro: 'Like (Spiel-€)', likePer: '… je so viele Likes', likeEventEvery: 'Like-Meilenstein alle', likeEventBonus: 'Meilenstein-Bonus (Spiel-€)', dankBonus: 'Dank-Bonus (Spiel-€)', rushTarget: 'Like-Rush: Ziel (Likes)', rushDur: 'Like-Rush: Dauer (s)' };
const VOL_LABELS = { volFollow: 'Neuer Follower', volLike: 'Likes (dezent)', volShare: 'Teilen', volMilestone: 'Meilensteine', volEvent: 'Events, Challenge, Rush', volBuy: 'Kauf / Ziel erreicht' };
let built = false;
function build() {
  if (built || !P) return; built = true;
  $('icons').innerHTML = P.icons.map(k => `<button type="button" data-icon="${k}" title="${esc((window.ICONS[k] || [k])[0])}">${iconSvg(k, 36)}</button>`).join('');
  pickIcon('stern');
  $('moods').innerHTML = Object.entries(P.moods).map(([k, v]) => `<button data-v="${k}">${esc(v)}</button>`).join('') + '<button data-v="auto">zufällig</button>';
  $('says').innerHTML = P.say.map(x => `<button data-say="${esc(x.key)}">${esc(x.label)}</button>`).join('');
  $('vals').innerHTML = Object.keys(VAL_LABELS).map(k => `<label>${VAL_LABELS[k]}<span class="cell"><input id="val_${k}" type="number" step="any"><button data-set="${k}" data-in="val_${k}">OK</button></span></label>`).join('');
  $('vols').innerHTML = Object.keys(VOL_LABELS).map(k => `<label>${VOL_LABELS[k]} (0 bis 1)<span class="cell"><input id="val_${k}" type="number" min="0" max="1" step="0.05"><button data-set="${k}" data-in="val_${k}">OK</button></span></label>`).join('');
}
function pickIcon(k) { chosenIcon = k; document.querySelectorAll('#icons button').forEach(b => b.classList.toggle('on', b.dataset.icon === k)); }
function resetForm() { editId = null; $('gname').value = ''; $('gcost').value = ''; $('grw').value = -2; $('formtitle').textContent = 'Neues Ziel hinzufügen'; $('gsave').textContent = 'Ziel hinzufügen'; $('gcancel').hidden = true; pickIcon('stern'); }

document.addEventListener('click', async e => {
  const t = e.target.closest('button'); if (!t) return;
  if (t.dataset.icon) { pickIcon(t.dataset.icon); return; }
  if (t.dataset.confirm && !confirm(t.dataset.confirm)) return;
  if (t.dataset.a) { await act({ a: t.dataset.a, v: t.dataset.v !== undefined ? Number(t.dataset.v) : undefined }); return; }
  if (t.dataset.say) { await act({ a: 'say', category: t.dataset.say }); return; }
  if (t.dataset.v && t.closest('#moods')) { await act({ a: 'mood.set', v: t.dataset.v }); return; }
  if (t.dataset.set) {
    let v = t.dataset.val !== undefined ? t.dataset.val : $(t.dataset.in).value;
    if (v === 'true') v = true; else if (v === 'false') v = false;
    await act({ a: 'setting.set', key: t.dataset.set, v }); return;
  }
  if (t.id === 'bev') { await act({ a: 'zevent.start', id: $('selev').value }); return; }
  if (t.id === 'bch') { await act({ a: 'challenge.start', id: $('selch').value }); return; }
  if (t.id === 'bmi') { await act({ a: 'mini.start', id: $('selmi').value }); return; }
  if (t.id === 'bevint') { await act({ a: 'setting.set', key: 'eventMinMin', v: $('val_eventMinMin').value }); await act({ a: 'setting.set', key: 'eventMaxMin', v: $('val_eventMaxMin').value }); return; }
  if (t.id === 'bkonto') { await act({ a: 'konto.set', v: $('vkonto').value }); return; }
  if (t.id === 'brw') { await act({ a: 'rauswurf.set', v: $('vrw').value }); return; }
  if (t.id === 'gcancel') { resetForm(); return; }
  if (t.dataset.g) {
    const id = t.closest('.g').dataset.id, g = P.goals.find(x => x.id === id);
    if (t.dataset.g === 'move') await act({ a: 'goal.move', id, dir: Number(t.dataset.dir) }, true);
    else if (t.dataset.g === 'target') await act({ a: 'goal.target', id });
    else if (t.dataset.g === 'del') { if (confirm('„' + g.name + '“ löschen?')) await act({ a: 'goal.delete', id }); }
    else if (t.dataset.g === 'edit') { editId = id; $('gname').value = g.name; $('gcost').value = g.cost; $('grw').value = g.rauswurfDelta; pickIcon(g.icon); $('formtitle').textContent = 'Ziel bearbeiten'; $('gsave').textContent = 'Änderung speichern'; $('gcancel').hidden = false; $('gform').scrollIntoView({ block: 'center' }); }
  }
});
$('gform').addEventListener('submit', async e => {
  e.preventDefault();
  const body = { a: editId ? 'goal.update' : 'goal.add', id: editId || undefined, name: $('gname').value, cost: $('gcost').value, icon: chosenIcon, rauswurfDelta: $('grw').value };
  const j = await act(body); if (j.ok) resetForm();
});
let timer = setInterval(() => { refresh().then(build); }, 1000);
refresh().then(build);
