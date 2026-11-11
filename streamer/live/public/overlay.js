"use strict";
const OVERLAY_VERSION = "0.1-design";
const $ = id => document.getElementById(id);
const fmt = v => (v < 0 ? "-" : "") + Math.abs(Math.round(v * 100) / 100).toLocaleString("de-DE", {minimumFractionDigits: Math.abs(v) < 10000 && v % 1 ? 2 : 0, maximumFractionDigits: 2}) + " €";
const esc = s => String(s).replace(/[&<>]/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;"}[c]));
const clip = (s, n) => { s = String(s); return s.length > n ? s.slice(0, n - 1) + "…" : s; };

function fitText(el, base, minSize, maxWidth) {           // große Beträge automatisch verkleinern
  el.style.fontSize = base + "px";
  let s = base; while (el.scrollWidth > maxWidth && s > minSize) { s -= 2; el.style.fontSize = s + "px"; }
}
function scaleStage() {
  const k = Math.min(innerWidth / 1080, innerHeight / 1920);
  const st = $("stage"); st.style.transform = `translate(${(innerWidth - 1080 * k) / 2}px,${(innerHeight - 1920 * k) / 2}px) scale(${k})`;
}
addEventListener("resize", scaleStage); scaleStage();

const CASE_COL = ["#ff7a2f", "#19b6d2", "#ff483c"];
function marks(n) {
  let h = ""; const full = Math.floor(n / 5), rest = n % 5;
  for (let i = 0; i < Math.min(full, 6); i++) h += '<span style="text-decoration:line-through;text-decoration-thickness:5px">||||</span> ';
  if (full > 6) h += "+" + (full - 6) * 5 + " ";
  return h + "|".repeat(rest);
}

function render(s) {
  // Konto-Bon
  $("konto").textContent = fmt(s.konto); fitText($("konto"), 78, 36, 448);
  $("rows").innerHTML = (s.statement || []).slice(0, 3).map(r => `<div class="row ${r.v < 0 ? "neg" : "pos"}"><span>${esc(clip(r.t, 22))}</span><b>${r.v < 0 ? "−" : "+"}${fmt(Math.abs(r.v)).replace(" €", "")} €</b></div>`).join("");
  $("miete").innerHTML = s.rent ? `MIETE FÄLLIG: <b>${fmt(s.rent.amount)}</b><br>in ${s.rent.days} ${s.rent.days === 1 ? "TAG" : "TAGEN"}` : "";
  // Risiko: Koffer + Anhänger + Tür
  const r = Math.max(0, Math.min(100, s.risk)); $("risk").textContent = Math.round(r) + " %";
  const n = r < 20 ? 0 : r < 45 ? 1 : r < 75 ? 2 : 3;
  $("cases").innerHTML = Array.from({length: n}, (_, i) => `<div class="case" style="left:${30 + i * 96 + (i % 2) * 8}px;background:${CASE_COL[i % 3]};bottom:${i === 2 ? 70 : 0}px;transform:rotate(${[-3, 2, -6][i]}deg)"></div>`).join("");
  $("doorgap").classList.toggle("open", !!s.landlordAtDoor); $("kow").classList.toggle("open", !!s.landlordAtDoor);
  $("tag").style.background = r >= 75 ? "#ffb0a8" : "var(--paper)";
  // Ziel + Regal
  const g = s.goals, gi = s.goalIndex, cur = g[gi];
  $("zn").textContent = `ZIEL ${gi + 1} / ${g.length}`; $("zv").textContent = `${fmt(s.konto).replace(/,\d+/, "")} / ${fmt(cur.target).replace(/,\d+/, "")}`;
  $("zt").textContent = cur.icon + " " + cur.name; $("zb").style.width = Math.min(100, s.konto / cur.target * 100) + "%";
  $("shelf").innerHTML = g.map((x, i) => `<div class="${i < gi ? "done" : i === gi ? "now" : ""}">${i < gi ? "✔ " : ""}${esc(x.short)}</div>`).join("");
  $("vF").textContent = "+" + s.values.follow + " €"; $("vT").textContent = "+" + s.values.share + " €"; $("vR").textContent = "+" + s.values.rose + " €";
  // Entscheidung
  const d = s.decision;
  $("qn").textContent = `ENTSCHEIDUNG #${d.no}`; $("qt").textContent = d.question;
  const sec = d.secondsLeft; $("clock").textContent = sec == null ? "⏸" : sec + " s"; $("clock").classList.toggle("low", sec != null && sec <= 10);
  for (const k of ["a", "b"]) {
    const o = d[k], K = k.toUpperCase();
    $(k + "T").textContent = o.title;
    $(k + "C").innerHTML = `<span>${o.gain >= 0 ? "+" : "−"}${Math.abs(o.gain)} €</span><span>Risiko ${o.risk > 0 ? "+" : "−"}${Math.abs(o.risk)} %</span><span>Chance ${o.chance} %</span>`;
    $(k + "N").textContent = d.votes[k]; $(k + "M").innerHTML = marks(d.votes[k]);
    $("n" + K).classList.toggle("win", d.winner === k);
  }
  $("stamp").textContent = d.winner ? `IHR HABT ${d.winner.toUpperCase()} GEWÄHLT (${d.votes.a}:${d.votes.b})` : ""; $("stamp").classList.toggle("on", !!d.winner); $("q").style.visibility = d.winner ? "hidden" : "visible";
  // Max + Sprechblase
  $("maxImg").src = `img/max_${s.max.face}_${s.max.mouth || "closed"}.png`;
  const sp = s.speech; $("bubble").classList.toggle("on", !!sp);
  if (sp) { $("bw").textContent = sp.who.toUpperCase(); $("bt").textContent = clip(sp.text, 90); }
  // Top-Spender, Ticker, Likes
  $("topl").innerHTML = (s.topDonors || []).slice(0, 3).map(t => `<div class="r"><span>${esc(clip(t.name, 14))}</span><span>${fmt(t.amount).replace(/,\d+/, "")}</span></div>`).join("");
  const T = s.ticker || []; ["t1", "t2", "t3"].forEach((id, i) => $(id).innerHTML = T[i] ? `${esc(clip(T[i].name, 16))}: ${esc(T[i].what)} <b>+${T[i].amount} €</b>` : "");
  $("likeb").style.width = Math.min(100, s.likes.count % s.likes.step / s.likes.step * 100) + "%";
  $("liket").textContent = `♥ ${s.likes.count % s.likes.step} / ${s.likes.step} · alle ${s.likes.step} Likes: GLÜCKS-EVENT`;
  $("ver").textContent = "v" + OVERLAY_VERSION;
}
window.renderOverlay = render;

const GOALS = [
  {name: "Miete bezahlen", short: "Miete", icon: "🏠", target: 570}, {name: "Echtes Mikrofon", short: "Mikro", icon: "🎤", target: 1500},
  {name: "Ringlicht + Greenscreen", short: "Ringlicht", icon: "💡", target: 3000}, {name: "Gaming-PC", short: "Gaming-PC", icon: "🖥", target: 8000},
  {name: "Eigenes Studio", short: "Studio", icon: "🎬", target: 50000}, {name: "DIE MILLION", short: "Million", icon: "💰", target: 1000000}];
const BASE = {
  konto: 1392.5, risk: 38, goals: GOALS, goalIndex: 1, values: {follow: 10, share: 5, rose: 100},
  statement: [{t: "Geschenk Rose ×3", v: 300}, {t: "Follower ×4", v: 40}, {t: "Strom-Abschlag", v: -120}],
  rent: {amount: 570, days: 4}, landlordAtDoor: false,
  decision: {no: 10, question: "Ein Energydrink-Hersteller will Max sponsern.", secondsLeft: 28, winner: null, votes: {a: 3, b: 5},
    a: {title: "Deal annehmen", gain: 250, risk: 8, chance: 70}, b: {title: "Ablehnen und selbst durchziehen", gain: 40, risk: -4, chance: 90}},
  max: {face: "joy", mouth: null}, speech: {who: "Max", text: "Was soll ich machen? Schreibt A oder B!"},
  topDonors: [{name: "Rosenkavalier", amount: 10200}, {name: "ZockerLisa", amount: 4600}, {name: "NachtEule_77", amount: 1300}],
  ticker: [{name: "Rosenkavalier", what: "11× Rose", amount: 1100}, {name: "ZockerLisa", what: "3× Rose", amount: 300}, {name: "NachtEule_77", what: "Follow", amount: 10}],
  likes: {count: 139, step: 1000}};
const MOCKS = {
  vote: BASE,
  risk: {...BASE, konto: 17928, risk: 82, goalIndex: 3, rent: {amount: 570, days: 1}, landlordAtDoor: true,
    statement: [{t: "Sponsor-Deal", v: 1250}, {t: "Hater-Streit", v: -400}, {t: "Mahngebühr", v: -50}],
    decision: {...BASE.decision, secondsLeft: null, winner: "b", votes: {a: 1, b: 4}},
    max: {face: "worry", mouth: "open"}, speech: {who: "Frau Kowalski", text: "Herr Berger! Die Miete! Fünfhundertsiebzig Euro!"},
    likes: {count: 2468, step: 1000}}};
const q = new URLSearchParams(location.search);
if (q.get("mock") && MOCKS[q.get("mock")]) render(MOCKS[q.get("mock")]);
