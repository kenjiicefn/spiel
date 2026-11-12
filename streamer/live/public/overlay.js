"use strict";
const OVERLAY_VERSION = "1.0.0";
const $ = id => document.getElementById(id);
const Q = new URLSearchParams(location.search);
const fmt = v => (v < 0 ? "-" : "") + Math.abs(Math.round(v * 100) / 100).toLocaleString("de-DE", {minimumFractionDigits: Math.abs(v) < 10000 && v % 1 ? 2 : 0, maximumFractionDigits: 2}) + " €";
const fmt0 = v => Math.round(v).toLocaleString("de-DE") + " €";
const esc = s => String(s).replace(/[&<>]/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;"}[c]));
const clip = (s, n) => { s = String(s); return s.length > n ? s.slice(0, n - 1) + "…" : s; };
const sgn = v => (v < 0 ? "−" : "+") + Math.abs(v).toLocaleString("de-DE") + " €";
const WHO = {max: "MAX", kowalski: "FRAU KOWALSKI", pixel: "PIXEL", chad: "COACH CHAD", kai: "KAI", oma: "OMA INGE", troll: "TROLL TOM"};

function fitText(el, base, minSize, maxWidth) {           // große Beträge automatisch verkleinern
  el.style.fontSize = base + "px";
  let s = base; while (el.scrollWidth > maxWidth && s > minSize) { s -= 2; el.style.fontSize = s + "px"; }
}
function scaleStage() {
  const k = Math.min(innerWidth / 1080, innerHeight / 1920);
  $("stage").style.transform = `translate(${(innerWidth - 1080 * k) / 2}px,${(innerHeight - 1920 * k) / 2}px) scale(${k})`;
}
addEventListener("resize", scaleStage); scaleStage();

const CASE_COL = ["#ff7a2f", "#19b6d2", "#ff483c"];
function marks(n) {
  let h = ""; const full = Math.floor(n / 5), rest = n % 5;
  for (let i = 0; i < Math.min(full, 6); i++) h += '<span style="text-decoration:line-through;text-decoration-thickness:5px">||||</span> ';
  if (full > 6) h += "+" + (full - 6) * 5 + " ";
  return h + "|".repeat(rest);
}

let mouth = null;       // wird von der Audio-Analyse gesetzt (Max' Mund)

function render(s) {
  $("konto").textContent = fmt(s.konto); fitText($("konto"), 78, 36, 448);
  $("rows").innerHTML = (s.statement || []).slice(0, 3).map(r => `<div class="row ${r.v < 0 ? "neg" : "pos"}"><span>${esc(clip(r.t, 22))}</span><b>${r.v < 0 ? "−" : "+"}${fmt0(Math.abs(r.v)).replace(" €", "")} €</b></div>`).join("");
  if (s.rent) {
    const sec = s.rent.seconds != null ? s.rent.seconds : (s.rent.days || 0) * 86400, mm = Math.floor(sec / 60), ss = String(sec % 60).padStart(2, "0");
    $("miete").innerHTML = `MIETE FÄLLIG: <b>${fmt0(s.rent.amount)}</b><br>in ${s.rent.seconds != null ? mm + ":" + ss + " MIN" : s.rent.days + " TAGEN"}`;
  } else $("miete").innerHTML = "";
  const r = Math.max(0, Math.min(100, s.risk)); $("risk").textContent = Math.round(r) + " %";
  const n = r < 20 ? 0 : r < 45 ? 1 : r < 75 ? 2 : 3;
  $("cases").innerHTML = Array.from({length: n}, (_, i) => `<div class="case" style="left:${30 + i * 96 + (i % 2) * 8}px;background:${CASE_COL[i % 3]};bottom:${i === 2 ? 70 : 0}px;transform:rotate(${[-3, 2, -6][i]}deg)"></div>`).join("");
  $("doorgap").classList.toggle("open", !!s.landlordAtDoor); $("kow").classList.toggle("open", !!s.landlordAtDoor);
  $("tag").style.background = r >= 75 ? "#ffb0a8" : "var(--paper)";
  // Ziele: Regal zeigt immer 6, die naechsten rutschen nach
  const g = s.goals, gi = s.goalIndex, cur = g[gi], done = s.goalsDone != null ? s.goalsDone : gi;
  $("zn").textContent = `ZIEL ${Math.min(done + 1, g.length)} / ${g.length}`; $("zv").textContent = `${fmt0(s.konto)} / ${fmt0(cur.target)}`.replace(/,\d+/g, "");
  $("zt").textContent = cur.icon + " " + cur.name; $("zb").style.width = Math.min(100, s.konto / cur.target * 100) + "%";
  const start = Math.max(0, Math.min(Math.max(0, gi - 1), g.length - 6));
  $("shelf").innerHTML = g.slice(start, start + 6).map((x, k) => { const i = start + k; return `<div class="${i < done ? "done" : i === gi ? "now" : ""}">${i < done ? "✔ " : ""}${esc(x.short)}</div>`; }).join("");
  const lk = s.luck;
  $("strip").classList.toggle("luck", !!lk);
  $("strip").innerHTML = lk ? `<span>★ GLÜCKS-EVENT: <b>+${fmt0(lk.amount)}</b> ★</span>`
    : `<span>FOLGEN = <b>+${s.values.follow} €</b></span><span>TEILEN = <b>+${s.values.share} €</b></span><span>ROSE = <b>+${s.values.rose} €</b></span>`;
  // Entscheidung
  const d = s.decision, res = d.result;
  $("qn").textContent = res ? `ERGEBNIS · ${d.winner} GEWÄHLT (${d.votes.a}:${d.votes.b})` : d.waiting ? "NÄCHSTE ENTSCHEIDUNG" : `ENTSCHEIDUNG #${d.no}`;
  $("qt").textContent = res ? `${res.ok ? "TREFFER" : "PECH"}: ${res.text} (${sgn(res.delta)} · Risiko ${res.riskDelta > 0 ? "+" : "−"}${Math.abs(res.riskDelta)} %)` : d.question;
  const sec = d.secondsLeft; $("clock").textContent = res ? (res.ok ? "✔" : "✘") : sec == null ? "⏸" : sec + " s"; $("clock").classList.toggle("low", sec != null && sec <= 10 && !res);
  for (const k of ["a", "b"]) {
    const o = d[k], K = k.toUpperCase();
    $(k + "T").textContent = d.waiting ? "…" : o.title;
    $(k + "C").innerHTML = d.waiting ? "" : `<span class="g">${sgn(o.win)}</span><span class="r">${sgn(o.lose)}</span><span>Chance ${o.chance} %</span>`;
    $(k + "N").textContent = d.votes[k]; $(k + "M").innerHTML = marks(d.votes[k]);
    $("n" + K).classList.toggle("win", d.winner === K);
  }
  // Spielende
  const ov = s.over, st = $("stamp");
  if (ov) {
    st.className = "abs on big" + (ov.kind === "win" ? " win" : "");
    st.textContent = ov.kind === "win" ? `GESCHAFFT! ALLE ZIELE · NEUE RUNDE IN ${ov.seconds} s` : `GAME OVER · RAUSGEFLOGEN · NEUE RUNDE IN ${ov.seconds} s`;
    $("q").style.visibility = "hidden";
  } else { st.className = "abs"; $("q").style.visibility = "visible"; }
  // Max + Sprechblase
  const talking = s.speech && s.speech.who === "max";
  $("maxImg").src = `img/max_${s.max.face}_${talking ? (mouth || "closed") : "closed"}.png`;
  const sp = s.speech; $("bubble").classList.toggle("on", !!sp);
  if (sp) { $("bw").textContent = WHO[sp.who] || sp.who.toUpperCase(); $("bt").textContent = clip(sp.text, 90); }
  $("topl").innerHTML = (s.topDonors || []).slice(0, 3).map(t => `<div class="r"><span>${esc(clip(t.name, 14))}</span><span>${fmt0(t.amount)}</span></div>`).join("");
  const T = s.ticker || []; ["t1", "t2", "t3"].forEach((id, i) => $(id).innerHTML = T[i] ? `${esc(clip(T[i].name, 16))}: ${esc(T[i].what)} <b>+${T[i].amount} €</b>` : "");
  $("likeb").style.width = Math.min(100, s.likes.count % s.likes.step / s.likes.step * 100) + "%";
  $("liket").textContent = `♥ ${s.likes.count % s.likes.step} / ${s.likes.step} · alle ${s.likes.step} Likes: GLÜCKS-EVENT`;
  $("ver").textContent = "v" + OVERLAY_VERSION + (s.round ? " · Runde " + s.round : "");
  if (s.debug && Q.has("debug")) { $("debug").style.display = "block"; $("debug").textContent = JSON.stringify(Object.assign({status: window.__status, state: s.phase}, s.debug), null, 1); }
}
window.renderOverlay = render;

// ------------------------------------------------------------------ Ton + Mundbewegung
let ctx, analyser, buf, curId = null, curAudio = null, mouthTimer = null;
function playSpeech(sp) {
  if (!sp || sp.id === curId) return; curId = sp.id;
  if (Q.has("mute")) return;
  try {
    if (curAudio) curAudio.pause();
    const a = new Audio("audio/" + sp.file); curAudio = a;
    if (!ctx) { ctx = new (window.AudioContext || window.webkitAudioContext)(); analyser = ctx.createAnalyser(); analyser.fftSize = 512; buf = new Uint8Array(analyser.fftSize); analyser.connect(ctx.destination); }
    const src = ctx.createMediaElementSource(a); src.connect(analyser);
    if (ctx.state === "suspended") ctx.resume();
    a.play().then(() => { $("hint").style.display = "none"; }).catch(() => { $("hint").style.display = "block"; });
    clearInterval(mouthTimer);
    mouthTimer = setInterval(() => {
      if (!analyser || a.paused || a.ended) { mouth = null; clearInterval(mouthTimer); return; }
      analyser.getByteTimeDomainData(buf); let m = 0; for (const v of buf) m = Math.max(m, Math.abs(v - 128));
      mouth = m > 38 ? "open" : m > 12 ? "small" : null;
      if (window.__last) $("maxImg").src = `img/max_${window.__last.max.face}_${window.__last.speech && window.__last.speech.who === "max" ? (mouth || "closed") : "closed"}.png`;
    }, 70);
  } catch (e) { $("hint").style.display = "block"; }
}
addEventListener("click", () => { if (ctx && ctx.state === "suspended") ctx.resume(); $("hint").style.display = "none"; });

// ------------------------------------------------------------------ Verbindung zum Server
function connect() {
  const ws = new WebSocket((location.protocol === "https:" ? "wss://" : "ws://") + location.host + "/ws" + (Q.has("debug") ? "?debug=1" : ""));
  ws.onmessage = ev => {
    let m; try { m = JSON.parse(ev.data); } catch (e) { return; }
    if (m.version && m.version !== OVERLAY_VERSION) { $("verbar").style.display = "block"; $("verbar").textContent = `ALTES PROGRAMM LÄUFT NOCH (Server v${m.version}, Overlay v${OVERLAY_VERSION}) — alle schwarzen Fenster schließen und START-LIVE.bat neu starten`; }
    window.__status = m.status; window.__last = m.state; render(m.state); playSpeech(m.state.speech);
  };
  ws.onclose = () => setTimeout(connect, 2000);
  ws.onerror = () => ws.close();
}

const GOALS_MOCK = [{name: "Miete bezahlen", short: "Miete", icon: "🏠", target: 570}, {name: "Echtes Mikrofon", short: "Mikro", icon: "🎤", target: 1500}, {name: "Ringlicht", short: "Ringlicht", icon: "💡", target: 2600}, {name: "Gaming-PC", short: "Gaming-PC", icon: "🖥", target: 8000}, {name: "Studio", short: "Studio", icon: "🎬", target: 50000}, {name: "Die Million", short: "Million", icon: "💰", target: 1000000}];
const MOCK = {konto: 1392.5, risk: 38, goals: GOALS_MOCK, goalIndex: 1, goalsDone: 1, values: {follow: 10, share: 5, rose: 100}, statement: [{t: "Geschenk Rose ×3", v: 300}, {t: "Follower", v: 40}, {t: "Miete bezahlt", v: -570}], rent: {amount: 570, seconds: 612}, landlordAtDoor: false,
  decision: {no: 10, question: "Ein Energydrink-Hersteller will Max sponsern.", secondsLeft: 28, winner: null, votes: {a: 3, b: 5}, a: {title: "Deal annehmen", win: 450, lose: -150, chance: 70}, b: {title: "Ablehnen", win: 60, lose: 0, chance: 90}},
  max: {face: "joy"}, speech: {id: 1, who: "max", text: "Was soll ich machen? Schreibt A oder B!", file: "x.mp3", dur: 3}, topDonors: [{name: "Rosenkavalier", amount: 10200}, {name: "ZockerLisa", amount: 4600}, {name: "NachtEule_77", amount: 1300}],
  ticker: [{name: "Rosenkavalier", what: "11× Rose", amount: 1100}, {name: "ZockerLisa", what: "3× Rose", amount: 300}, {name: "NachtEule_77", what: "Follow", amount: 10}], likes: {count: 139, step: 1000}};
const MOCKS = {vote: MOCK, risk: Object.assign({}, MOCK, {konto: 17928, risk: 82, goalIndex: 3, goalsDone: 3, landlordAtDoor: true, rent: {amount: 570, seconds: 42},
  decision: Object.assign({}, MOCK.decision, {secondsLeft: null, winner: "B", votes: {a: 1, b: 4}, result: {ok: true, text: "Der Streit geht viral!", delta: 300, riskDelta: -8}}), max: {face: "worry"},
  speech: {id: 2, who: "kowalski", text: "Herr Berger! Die Miete! Fünfhundertsiebzig Euro!", file: "x.mp3", dur: 3}})};
if (Q.get("mock") && MOCKS[Q.get("mock")]) render(MOCKS[Q.get("mock")]); else connect();
