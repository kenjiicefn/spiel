"use strict";
const OVERLAY_VERSION = "2.0.0";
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

const shortEur = v => v >= 1e6 ? (v / 1e6).toLocaleString("de-DE", {maximumFractionDigits: 1}) + " Mio" : v >= 1000 ? (v / 1000).toLocaleString("de-DE", {maximumFractionDigits: 1}) + "k €" : v + " €";
let lastThx = null, lastBuy = null, lastWheel = null, helpIdx = 0, helpAt = 0;

// Banner "So hilfst du": rotiert, Werte kommen aus der Konfiguration
function renderHelp(s) {
  const h = s.help || {}, el = $("help"), L = $("helpL"), mi = s.mini;
  if (mi && mi.kind === "rush") {
    const pct = Math.min(100, mi.count / mi.target * 100); el.className = "abs rush"; L.style.setProperty("--p", pct + "%");
    L.innerHTML = mi.state === "run" ? `⚡ LIKE-RUSH! TIPPT LIKES: <b>${mi.count}/${mi.target}</b> · ${mi.seconds} s` : mi.state === "win" ? `✔ LIKE-RUSH GESCHAFFT! +${fmt0(mi.bonus)}` : "✘ LIKE-RUSH VERPASST. KNAPP!"; return;
  }
  if (mi && mi.kind === "guess") {
    el.className = "abs guess"; L.style.setProperty("--p", "0%");
    L.innerHTML = mi.state === "run" ? `🔢 ZAHLENRATEN! SCHREIBT EINE ZAHL <b>1–10</b> · ${mi.seconds} s` : mi.state === "win" ? `✔ ${esc(mi.winner || "")} HAT DIE ZAHL ${mi.target} ERRATEN!` : `✘ NIEMAND HAT SIE GEFUNDEN: ${mi.target}`; return;
  }
  if (mi && mi.kind === "hearts") {
    el.className = "abs hearts"; L.style.setProperty("--p", Math.min(100, mi.count / mi.target * 100) + "%");
    L.innerHTML = mi.state === "run" ? `❤ HERZCHEN-WELLE! SCHREIBT ❤ <b>${mi.count}/${mi.target}</b> · ${mi.seconds} s` : mi.state === "win" ? "✔ HERZCHEN-WELLE GESCHAFFT!" : "✘ FAST! BEIM NÄCHSTEN MAL"; return;
  }
  if (mi && mi.kind === "alarm") {
    el.className = "abs alarm"; L.style.setProperty("--p", Math.min(100, mi.count / mi.target * 100) + "%");
    L.innerHTML = mi.state === "run" ? `🚪 KOWALSKI KLOPFT! SCHREIBT <b>A</b>: ${mi.count}/${mi.target} · ${mi.seconds} s` : mi.state === "win" ? "✔ KOWALSKI ABGELENKT! RISIKO SINKT" : "✘ KOWALSKI WAR ZU SCHNELL!"; return;
  }
  if (s.event) { el.className = "abs gold"; L.innerHTML = `⚡ DOPPEL-MINUTE · ALLES ×${s.event.mult} · ${Math.floor(s.event.seconds / 60)}:${String(s.event.seconds % 60).padStart(2, "0")}`; return; }
  if (s.luck) { el.className = "abs gold"; L.innerHTML = `★ GLÜCKS-EVENT: +${fmt0(s.luck.amount)} ★`; return; }
  if (h.enabled === false) { el.className = "abs off"; return; }
  el.className = "abs";
  const items = [["herz", h.likePer > 1 ? `${h.likePer} LIKES = <b>+${h.likeEuro} €</b><span class="sg">SPIELGELD</span>` : `LIKE = <b>+${h.like} €</b><span class="sg">SPIELGELD</span>`, "like"], ["stern", `FOLGEN = <b>+${h.follow} €</b><span class="sg">SPIELGELD</span>`, "follow"], ["geschenk", `TEILEN = <b>+${h.share} €</b><span class="sg">SPIELGELD</span>`, "share"], ["geschenk", `ROSE = <b>+${h.rose} €</b><span class="sg">SPIELGELD</span>`, "gift"], ["geschenk", `GESCHENK = <b>SPIELGELD</b>`, "gift"]]
    .filter(x => !(x[2] === "like" && !h.likeEuro)).filter(x => !(h.safe && !h.giftShow && x[2] === "gift"));      // sicherer Modus: nur Likes, Folgen, Teilen, nie Rose/Geschenk
  $("helpR").style.display = h.safe ? "none" : ""; L.style.width = h.safe ? "100%" : "";
  $("helpR").innerHTML = h.safe ? "" : "Auch nur ein Geschenk zählt!<br>Like und Folgen sind nicht nötig.";
  const now = Date.now(); if (now - helpAt > 3500) { helpAt = now; helpIdx = (helpIdx + 1) % items.length; }
  const it = items[helpIdx % items.length]; L.innerHTML = icon(it[0]) + `<span>${it[1]}</span>`;
}
function sfxPlay(n) { if (Q.has("mute")) return; try { const a = new Audio("sfx/" + n + ".mp3"); a.volume = .6; a.play().catch(() => {}); } catch (e) {} }
function showWheel(m) {
  const f = $("wheelfx"), r = $("wheelRes"), d = $("wheelDisc");
  $("wheelWho").textContent = m.name ? "· " + m.name : ""; r.className = ""; r.innerHTML = esc(m.label) + (/€/.test(m.label) ? "<small>SPIELGELD</small>" : "");
  d.style.animation = "none"; void d.offsetWidth; d.style.animation = "";
  f.classList.remove("on"); void f.offsetWidth; f.classList.add("on"); sfxPlay("Game-Show-Fanfare");
  clearTimeout(showWheel.a); showWheel.a = setTimeout(() => { r.className = "on"; sfxPlay(/NIETE/.test(m.label) ? "bloop" : "kaching"); }, 2600);
  clearTimeout(showWheel.t); showWheel.t = setTimeout(() => f.classList.remove("on"), 6600);
}
function showBuy(b) {
  const f = $("buyfx"); $("buyIc").innerHTML = icon(b.goal.icon); $("buyName").textContent = b.goal.name;
  $("buySub").textContent = `− ${fmt0(b.goal.cost)} Spielgeld` + (b.goal.rauswurfDelta ? ` · Rauswurf ${b.goal.rauswurfDelta > 0 ? "+" : "−"}${Math.abs(b.goal.rauswurfDelta)} %` : "");
  const cols = ["#c6ff3d", "#19e3ff", "#ff7a2f", "#ff483c", "#ffe27a", "#fff"];
  $("confetti").innerHTML = Array.from({length: 46}, () => `<i style="left:${Math.random() * 100}%;background:${cols[Math.floor(Math.random() * 6)]};animation-delay:${(Math.random() * 1.2).toFixed(2)}s;transform:rotate(${Math.floor(Math.random() * 90)}deg)"></i>`).join("");
  f.classList.remove("on"); void f.offsetWidth; f.classList.add("on"); sfxPlay("kaching");
  clearTimeout(showBuy.t); showBuy.t = setTimeout(() => f.classList.remove("on"), 4600);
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
  // Ziele: aktuelles Ziel mit Symbol + Regal (gekauft = farbig, offen = Silhouette, naechstes blinkt)
  const g = s.goals, cur = g.find(x => x.id === s.goalId) || g[g.length - 1], done = g.filter(x => x.bought).length;
  $("zn").textContent = cur.final ? "ENDZIEL" : `ZIEL ${Math.min(done + 1, g.length - 1)} / ${g.length - 1}`;
  $("zv").textContent = `${fmt0(s.konto)} / ${fmt0(cur.cost)}`.replace(/,\d+/g, "");
  $("zt").innerHTML = `<span class="zi">${icon(cur.icon)}</span> ${esc(cur.name)}`; $("zb").style.width = Math.min(100, s.konto / cur.cost * 100) + "%";
  const MAXC = 26; let from = 0;
  if (g.length > MAXC) { const idx = Math.max(0, g.findIndex(x => x.id === cur.id)); from = Math.max(0, Math.min(idx - 5, g.length - MAXC)); }
  $("regal").innerHTML = g.slice(from, from + MAXC).map(x => `<div class="c ${x.bought ? "done" : "open"} ${x.id === cur.id && !x.bought ? "now" : ""} ${x.final ? "fin" : ""}" title="${esc(x.name)}">${icon(x.icon)}<small>${x.bought ? esc(clip(x.name, 8)) : shortEur(x.cost)}</small></div>`).join("");
  renderHelp(s);
  // Entscheidung
  const d = s.decision, res = d.result;
  $("qn").textContent = res ? `ERGEBNIS · ${d.winner} GEWÄHLT (${d.votes.a}:${d.votes.b})` : d.waiting ? "NÄCHSTE ENTSCHEIDUNG" : d.kind === "wish" ? "WUNSCHLISTE · WAS WIRD ALS NÄCHSTES GEKAUFT?" : `ENTSCHEIDUNG #${d.no}`;
  $("qt").textContent = res ? (res.wish ? `WUNSCH: ${res.text} wird als Nächstes gekauft` : `${res.ok ? "TREFFER" : "PECH"}: ${res.text} (${sgn(res.delta)} · Risiko ${res.riskDelta > 0 ? "+" : "−"}${Math.abs(res.riskDelta)} %)`) : d.question;
  const sec = d.secondsLeft; $("clock").textContent = res ? (res.ok ? "✔" : "✘") : sec == null ? "⏸" : sec + " s"; $("clock").classList.toggle("low", sec != null && sec <= 10 && !res);
  for (const k of ["a", "b"]) {
    const o = d[k], K = k.toUpperCase();
    $(k + "T").textContent = d.waiting ? "…" : o.title;
    $(k + "C").innerHTML = d.waiting ? "" : d.kind === "wish" ? `<span class="ic2">${icon(o.icon)}</span><span>${fmt0(o.cost)}</span><span class="g">Risiko ${o.rauswurfDelta > 0 ? "+" : "−"}${Math.abs(o.rauswurfDelta)} %</span>` : `<span class="g">${sgn(o.win)}</span><span class="r">${sgn(o.lose)}</span><span>Chance ${o.chance} %</span>`;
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
  if (sp) { $("bw").textContent = (WHO[sp.who] || sp.who.toUpperCase()) + (sp.file ? " · KI-STIMME" : ""); $("bt").textContent = clip(sp.text, 90); }
  $("top").style.display = s.help && s.help.strict ? "none" : "";
  $("topl").innerHTML = (s.topDonors || []).slice(0, 3).map(t => `<div class="r"><span>${esc(clip(t.name, 14))}</span><span>${fmt0(t.amount)}</span></div>`).join("");
  const TH = s.thanks || []; const KIND = {gift: "🎁", follow: "★", share: "➤"};
  ["t1", "t2", "t3"].forEach((id, i) => { const t = TH[i], el = $(id);
    el.className = "thx" + (t ? " " + t.kind : "") + (t && i === 0 && t.id !== lastThx ? " new" : "");
    el.innerHTML = t ? `<span>${KIND[t.kind] || "★"}</span><span class="n">${esc(t.name)}</span><span>${esc(t.text)}</span>${t.amount ? `<b>+${t.amount.toLocaleString("de-DE")} € <span class="sg">Spielgeld</span></b>` : `<b>DANKE!</b>`}` : ""; });
  if (TH[0] && TH[0].id !== lastThx) { if (lastThx !== null) sfxPlay(TH[0].kind === "gift" ? "kaching" : "pop"); lastThx = TH[0].id; } else if (!TH[0] && lastThx === null) lastThx = 0;
  if (s.mini && s.mini.kind === "wheel" && s.mini.key !== lastWheel) { if (lastWheel !== null) showWheel(s.mini); lastWheel = s.mini.key; } else if (!(s.mini && s.mini.kind === "wheel") && lastWheel === null) lastWheel = 0;
  if (s.buy && s.buy.id !== lastBuy) { if (lastBuy !== null) showBuy(s.buy); lastBuy = s.buy.id; } else if (!s.buy && lastBuy === null) lastBuy = 0;
  const m = $("mood"); m.style.display = s.moodLabel ? "block" : "none"; m.textContent = s.moodLabel ? "TAGESFORM: " + s.moodLabel.toUpperCase() : "";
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
  if (!sp.file) {                                   // Text ohne Audio (Stimme aus oder Satz vom Streamer): Mund bewegt sich nur kurz
    clearInterval(mouthTimer); let n = 0, end = Date.now() + (sp.dur || 3) * 1000;
    mouthTimer = setInterval(() => { if (Date.now() > end) { mouth = null; clearInterval(mouthTimer); if (window.__last) $("maxImg").src = `img/max_${window.__last.max.face}_closed.png`; return; } mouth = ++n % 3 ? "small" : "open"; if (window.__last) $("maxImg").src = `img/max_${window.__last.max.face}_${window.__last.speech && window.__last.speech.who === "max" ? mouth : "closed"}.png`; }, 160);
    return;
  }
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

const GL = [["kaffee", "Kaffee", 20],["pizza", "Pizza", 35],["energy", "Energy-Drinks", 50],["stativ", "Handy-Stativ", 60],["led", "LED-Lichtleiste", 75],["kopfhoerer", "Kopfhörer", 90],["ringlicht", "Ringlicht", 120],["webcam", "Webcam", 150],["maus", "Gaming-Maus", 200],["tastatur", "Gaming-Tastatur", 300],["pflanze", "Zimmerpflanze", 400],["monitor", "Monitor", 500],["schreibtisch", "Schreibtisch", 700],["mikro", "Neues Mikro", 900],["sofa", "Gemütliches Sofa", 1100],["stuhl", "Gaming-Stuhl", 1500],["kamera", "Kamera", 2500],["drohne", "Kamera-Drohne", 5000],["pc", "Gaming-PC", 8000],["studio", "Eigenes Studio", 15000],["auto", "Gebrauchtwagen", 40000],["wohnung", "Eigene Wohnung", 100000],["sportwagen", "Sportwagen", 150000],["villa", "Villa mit Pool", 300000],["multi", "Multimillionär", 2000000]];
const mkGoals = n => GL.map((x, i) => ({id: x[0], icon: x[0], name: x[1], cost: x[2], bought: i < n, final: i === GL.length - 1, rauswurfDelta: -2}));
const MOCK = {konto: 392.5, risk: 38, goals: mkGoals(7), goalId: "tastatur", goalsDone: 7, values: {follow: 10, share: 5, rose: 100}, statement: [{t: "Geschenk Rose ×3", v: 300}, {t: "Gekauft: Webcam", v: -150}, {t: "Follower", v: 10}], rent: {amount: 570, seconds: 612}, landlordAtDoor: false,
  help: {enabled: true, like: .1, likeEuro: 1, likePer: 10, follow: 10, share: 5, rose: 100, mult: 1}, event: null, mood: "muede", moodLabel: "müde",
  thanks: [{id: 3, kind: "gift", name: "Rosenkavalier", text: "3× Rose", amount: 300}, {id: 2, kind: "follow", name: "ZockerLisa", text: "folgt jetzt", amount: 10}, {id: 1, kind: "share", name: "NachtEule_77", text: "teilt den Live", amount: 5}],
  decision: {no: 10, kind: "normal", question: "Ein Energydrink-Hersteller will Max sponsern.", secondsLeft: 28, winner: null, votes: {a: 3, b: 5}, a: {title: "Deal annehmen", win: 450, lose: -150, chance: 70}, b: {title: "Ablehnen", win: 60, lose: 0, chance: 90}},
  max: {face: "joy"}, speech: {id: 1, who: "max", text: "Was soll ich machen? Schreibt A oder B!", file: "x.mp3", dur: 3}, topDonors: [{name: "Rosenkavalier", amount: 10200}, {name: "ZockerLisa", amount: 4600}, {name: "NachtEule_77", amount: 1300}],
  likes: {count: 139, step: 1000}};
const WISH = Object.assign({}, MOCK, {decision: {no: "W1", kind: "wish", question: "Was soll Max als Nächstes kaufen?", secondsLeft: 31, winner: null, votes: {a: 4, b: 2}, a: {title: "Gaming-Tastatur", cost: 300, icon: "tastatur", rauswurfDelta: -3}, b: {title: "Monitor", cost: 500, icon: "monitor", rauswurfDelta: -3}}});
const MOCKS = {vote: MOCK, wish: WISH, guess: Object.assign({}, MOCK, {mini: {kind: "guess", state: "run", seconds: 19}}), hearts: Object.assign({}, MOCK, {mini: {kind: "hearts", state: "run", count: 9, target: 20, seconds: 21}}), rush: Object.assign({}, MOCK, {mini: {kind: "rush", state: "run", count: 74, target: 120, seconds: 17, bonus: 500}}), alarm: Object.assign({}, MOCK, {landlordAtDoor: true, mini: {kind: "alarm", state: "run", count: 2, target: 5, seconds: 19}}),
  wheel: Object.assign({}, MOCK, {mini: {kind: "wheel", state: "win", name: "Rosenkavalier", label: "JACKPOT +2.000 €", key: 5}}), double: Object.assign({}, MOCK, {event: {seconds: 42, mult: 2}, help: Object.assign({}, MOCK.help, {mult: 2})}),
  buy: Object.assign({}, MOCK, {buy: {id: 9, goal: {id: "tastatur", name: "Gaming-Tastatur", cost: 300, icon: "tastatur", rauswurfDelta: -3}}, goals: mkGoals(8), goalId: "monitor", goalsDone: 8}),
  risk: Object.assign({}, MOCK, {konto: 17928, risk: 82, goals: mkGoals(13), goalId: "pc", goalsDone: 13, landlordAtDoor: true, rent: {amount: 570, seconds: 42},
  decision: Object.assign({}, MOCK.decision, {secondsLeft: null, winner: "B", votes: {a: 1, b: 4}, result: {ok: true, text: "Der Streit geht viral!", delta: 300, riskDelta: -8}}), max: {face: "worry"},
  speech: {id: 2, who: "kowalski", text: "Herr Berger! Die Miete! Fünfhundertsiebzig Euro!", file: "x.mp3", dur: 3}})};
// Steuerung (Slide-Modul): nur im normalen Browserfenster, wenn neben der Buehne Platz ist; nie im OBS-Format 1080x1920
function panelSetup() {
  const f = Q.get("panel"), k = Math.min(innerWidth / 1080, innerHeight / 1920), free = innerWidth - 1080 * k;
  const ok = f === "1" || (f !== "0" && free >= 330);
  document.body.classList.toggle("panel-ok", ok);
  if (!ok) document.body.classList.remove("panel-open");
}
$("panelTab").onclick = () => {
  const open = document.body.classList.toggle("panel-open");
  if (open && $("panelFrame").getAttribute("src") === "about:blank") $("panelFrame").src = "panel.html?embed=1";
  $("panelTab").textContent = open ? "STEUERUNG ▸" : "STEUERUNG ◂";
};
addEventListener("resize", panelSetup); panelSetup();

if (Q.get("mock") && MOCKS[Q.get("mock")]) { render(MOCKS[Q.get("mock")]); if (Q.get("mock") === "buy") showBuy(MOCKS.buy.buy); if (Q.get("mock") === "wheel") showWheel(MOCKS.wheel.mini); } else connect();
