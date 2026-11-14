"use strict";
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"]/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;"}[c]));
const fmt0 = v => Math.round(v).toLocaleString("de-DE") + " €";
let ST = null, editing = null, draft = {icon: "stern"}, openAdd = false, busy = false;

function toast(t, bad) { const e = $("toast"); e.textContent = t; e.className = "on" + (bad ? " err" : ""); clearTimeout(toast.t); toast.t = setTimeout(() => e.className = "", 2600); }
async function act(body, okMsg) {
  try {
    const r = await fetch("/api/panel/action", {method: "POST", headers: {"Content-Type": "application/json"}, body: JSON.stringify(body)});
    const j = await r.json().catch(() => ({ok: false, error: "Keine Antwort"}));
    if (!j.ok) { toast(j.error || "Fehler", true); return false; }
    toast(okMsg || "Erledigt"); await load(); return true;
  } catch (e) { toast("Keine Verbindung zum Programm", true); return false; }
}
async function load() {
  try { const r = await fetch("/api/panel/state"); if (!r.ok) throw new Error(r.status); ST = await r.json(); $("conn").textContent = "verbunden"; const ae = document.activeElement; if (!editing && !openAdd && !(ae && /INPUT|SELECT/.test(ae.tagName))) draw(); }
  catch (e) { $("conn").textContent = "keine Verbindung (läuft START-LIVE.bat?)"; }
}
const btn = (label, a, cls = "", okMsg) => `<button class="${cls}" data-a='${esc(JSON.stringify(a))}' data-ok="${esc(okMsg || "")}">${label}</button>`;
const SETROW = (key, label, step) => `<div class="row"><label style="min-width:150px;margin:0">${label}</label><input type="number" step="${step || 1}" id="s_${key}" value="${ST.settings[key]}"><button class="sm alt" data-set="${key}">Setzen</button></div>`;

function draw() {
  const s = ST.state, st = ST.settings, goals = s.goals;
  const modes = [["aus", "Ruhig (nur bei Ereignissen)"], ["leise", "Leise"], ["normal", "Normal"], ["viel", "Viel"]];
  const moods = [["auto", "Zufall"], ...Object.entries(ST.moods)];
  $("app").innerHTML = `
  <section><h3>ZUSTAND</h3>
   <div class="kv"><span>Konto</span><b>${fmt0(s.konto)}</b></div>
   <div class="kv"><span>Rauswurf-Risiko</span><b>${Math.round(s.risk)} %</b></div>
   <div class="kv"><span>Aktuelles Ziel</span><b>${esc((goals.find(g => g.id === s.goalId) || {}).name || "")}</b></div>
   <div class="kv"><span>Phase</span><b>${esc({pause: "Pause", announce: "Ansage", vote: "Abstimmung läuft", result: "Ergebnis", gameover: "Game Over"}[s.phase] || s.phase)}${s.decision && s.decision.kind === "wish" ? " (Wunschliste)" : ""}</b></div>
   <div class="kv"><span>Tagesform</span><b>${esc(ST.moodLabel || "–")}</b></div>
   <div class="kv"><span>Doppel-Minute</span><b>${s.event ? "läuft noch " + s.event.seconds + " s" : "aus"}</b></div>
   <div class="kv"><span>Runde / Zuschauer</span><b>${s.round} / ${s.viewers || 0}</b></div></section>

  <section><h3>KONTO UND RISIKO</h3>
   <div class="row"><input type="number" id="kontoIn" placeholder="Kontostand" value="${Math.round(s.konto)}">${btn("Konto setzen", {a: "konto.set"}, "alt")}</div>
   <div class="row">${[100, 1000, 10000].map(v => btn("+" + v.toLocaleString("de-DE"), {a: "konto.add", v}, "")).join("")}${[100, 1000].map(v => btn("−" + v.toLocaleString("de-DE"), {a: "konto.add", v: -v}, "warn")).join("")}</div>
   <div class="row"><input type="number" id="riskIn" min="0" max="100" value="${Math.round(s.risk)}"><button class="alt" id="riskBtn">Risiko setzen (0–100)</button></div>
   <div class="row">${[0, 25, 50, 75].map(v => btn(v + " %", {a: "risk.set", v}, "dim sm")).join("")}</div></section>

  <section><h3>ENTSCHEIDUNG</h3>
   <div class="row">${btn("Entscheidung starten", {a: "decision.start"})}${btn("Überspringen", {a: "decision.skip"}, "warn")}${btn("Doppel-Minute starten", {a: "event.start"}, "alt")}</div>
   <div class="row">${btn("Glücksrad drehen", {a: "mini.wheel"}, "alt")}${btn("Like-Rush starten", {a: "mini.rush"}, "alt")}${btn("Kowalski-Alarm", {a: "mini.alarm"}, "warn")}</div>
   <div class="row">${btn("Zahlenraten", {a: "mini.guess"}, "alt")}${btn("Herzchen-Welle", {a: "mini.hearts"}, "alt")}</div>
   <div class="row"><label style="margin:0">Glücksrad bei Geschenken (riskanter):</label>${btn(st.wheelGifts ? "an" : "aus", {a: "setting.set", key: "wheelGifts", v: !st.wheelGifts}, (st.wheelGifts ? "on " : "") + "dim sm")}</div>
   <div class="row"><label style="margin:0">Mini-Spiele automatisch:</label>${[["rushOn", "Rush"], ["alarmOn", "Alarm"], ["wheelOn", "Rad"], ["guessOn", "Zahlen"], ["heartsOn", "Herzen"]].map(([k, l]) => btn(l + (st[k] ? " an" : " aus"), {a: "setting.set", key: k, v: !st[k]}, (st[k] ? "on " : "") + "dim sm")).join("")}</div>
   ${SETROW("voteSec", "Abstimmung (Sekunden)")}</section>

  <section><h3>GESCHENKE UND STIMME</h3>
   <div class="row"><label style="margin:0">Geschenke geben Spielgeld:</label>${btn("an", {a: "setting.set", key: "giftsGiveMoney", v: true}, (st.giftsGiveMoney ? "on " : "") + "dim sm")}${btn("aus (sicherer)", {a: "setting.set", key: "giftsGiveMoney", v: false}, (!st.giftsGiveMoney ? "on " : "") + "sm")}</div>
   <div class="row"><label style="margin:0">KI-Stimme:</label>${btn("an", {a: "setting.set", key: "voice", v: true}, (st.voice ? "on " : "") + "sm")}${btn("aus (nur Text)", {a: "setting.set", key: "voice", v: false}, (!st.voice ? "on " : "") + "dim sm")}</div>
   <div class="row"><label style="margin:0">Like-Rush automatisch:</label>${btn(st.rushAuto ? "an" : "aus", {a: "setting.set", key: "rushAuto", v: !st.rushAuto}, (st.rushAuto ? "on " : "") + "dim sm")}</div>
   <div class="row">${btn("MAXIMAL SICHER (alles Riskante aus)", {a: "preset.safe"}, "warn")}</div></section>

  <section><h3>MAX SAGT (DU TIPPST)</h3>
   <div class="row"><input class="name" id="bubbleIn" maxlength="140" placeholder="Satz für Max, erscheint in der Sprechblase"></div><div class="row"><button class="alt" id="bubbleBtn">Max sagt das</button></div></section>

  <section><h3>TIKTOK-SICHER</h3>
   <div class="row"><label style="margin:0">Strikt-Modus (empfohlen):</label>${btn("an", {a: "setting.set", key: "strictMode", v: true}, (st.strictMode ? "on " : "") + "sm")}${btn("aus", {a: "setting.set", key: "strictMode", v: false}, (!st.strictMode ? "on " : "") + "dim sm")}</div>
   <div class="row"><label style="margin:0">Aufforderungen:</label>${btn("nur auf Knopfdruck", {a: "setting.set", key: "ctaMode", v: "manual"}, (st.ctaMode === "manual" ? "on " : "") + "sm")}${btn("automatisch", {a: "setting.set", key: "ctaMode", v: "auto"}, (st.ctaMode === "auto" ? "on " : "") + "dim sm")}</div>
   <div class="row">${[["cta_like", "Liken"], ["cta_follow", "Folgen"], ["cta_share", "Teilen"], ["cta_vote", "Abstimmen"]].map(([k, l]) => btn("Jetzt: " + l, {a: "say", category: k}, "alt sm")).join("")}</div></section>

  <section><h3>RUNDE</h3><div class="row">${btn("Neue Runde", {a: "round.new"}, "warn")}${btn("Game Over", {a: "round.gameover"}, "bad")}</div></section>

  <section><h3>ZIELE (${goals.length})</h3>
   <div class="row">${btn("+ Neues Ziel", {a: "x"}, "alt", "").replace("data-a=", 'id="addBtn" data-x=')}${btn("Alle zurücksetzen", {a: "goal.reset"}, "dim sm")}</div>
   ${openAdd ? goalForm(draft, "add") : ""}
   ${goals.map((g, i) => editing === g.id ? `<div class="goal">${icon(g.icon)}<div class="t">${esc(g.name)}</div><span></span></div>${goalForm(draft, "edit", g.id)}` : `
   <div class="goal ${g.bought ? "done" : g.id === s.goalId ? "now" : ""} ${g.final ? "fin" : ""}">${icon(g.icon)}
     <div><div class="t">${esc(g.name)}</div><small>${fmt0(g.cost)} · Risiko ${g.rauswurfDelta > 0 ? "+" : ""}${g.rauswurfDelta} %${g.bought ? " · gekauft" : g.id === s.goalId ? " · aktuelles Ziel" : ""}${g.final ? " · Endziel" : ""}</small></div><span></span>
     <div class="btns">${g.final ? "" : btn("Als Ziel", {a: "goal.target", id: g.id}, "alt sm") + btn("Sofort erreichen", {a: "goal.buy", id: g.id}, "sm") + btn("Überspringen", {a: "goal.skip", id: g.id}, "dim sm")}
       <button class="dim sm" data-edit="${g.id}">Bearbeiten</button>${btn("↑", {a: "goal.move", id: g.id, dir: -1}, "dim sm")}${btn("↓", {a: "goal.move", id: g.id, dir: 1}, "dim sm")}${g.final ? "" : btn("Löschen", {a: "goal.delete", id: g.id}, "bad sm")}</div></div>`).join("")}</section>

  <section><h3>SPRECHEN</h3>
   <label>Dauerreden</label><div class="row">${modes.map(([k, l]) => btn(l, {a: "setting.set", key: "idleMode", v: k}, (st.idleMode === k ? "on " : "") + "dim sm")).join("")}</div>
   <label>Tagesstimmung</label><div class="row">${moods.map(([k, l]) => btn(l, {a: "mood.set", v: k}, (ST.mood === k ? "on " : "") + "dim sm")).join("")}</div>
   <label>Satz sofort sagen lassen</label><div class="row"><select id="sayCat">${ST.say.map(x => `<option value="${esc(x.key)}">${esc(x.label)}</option>`).join("")}</select><button id="sayBtn" class="alt">Sagen</button></div></section>

  <section><h3>GELD-WERTE</h3>
   ${SETROW("rose", "Rose (€)")}${SETROW("follow", "Folgen (€)")}${SETROW("share", "Teilen (€)")}${SETROW("perDiamond", "€ je Diamant")}
   ${SETROW("likeEuro", "Likes: Euro …", .1)}${SETROW("likePer", "… je N Likes")}${SETROW("likeEventEvery", "Likes-Event alle N Likes")}${SETROW("likeEventBonus", "Likes-Event Bonus (€)")}
   <div class="row"><label style="margin:0">„So hilfst du“-Banner</label>${btn("An", {a: "setting.set", key: "helpPanel", v: true}, (st.helpPanel ? "on " : "") + "sm")}${btn("Aus", {a: "setting.set", key: "helpPanel", v: false}, (!st.helpPanel ? "on " : "") + "dim sm")}</div></section>`;
}
function goalForm(d, mode, id) {
  const icons = ST.icons.map(k => `<span data-ic="${k}" class="${d.icon === k ? "sel" : ""}">${icon(k)}</span>`).join("");
  return `<div class="goal" style="grid-template-columns:1fr"><div><label>Name</label><input class="name" id="gName" maxlength="28" value="${esc(d.name || "")}">
    <div class="row"><div><label>Preis (€)</label><input type="number" id="gCost" min="1" value="${d.cost || ""}"></div><div><label>Risiko-Wirkung (−100 bis 100)</label><input type="number" id="gRisk" value="${d.rauswurfDelta == null ? -2 : d.rauswurfDelta}"></div></div>
    <label>Symbol</label><div class="icons" id="gIcons">${icons}</div>
    <div class="row"><button id="gSave" data-mode="${mode}" data-id="${id || ""}">${mode === "add" ? "Ziel hinzufügen" : "Speichern"}</button><button class="dim" id="gCancel">Abbrechen</button></div></div></div>`;
}
document.addEventListener("click", e => {
  const t = e.target.closest("button,[data-ic]"); if (!t) return;
  if (t.dataset.ic) { draft.icon = t.dataset.ic; draft.name = $("gName").value; draft.cost = $("gCost").value; draft.rauswurfDelta = $("gRisk").value; draw(); return; }
  if (t.id === "addBtn") { openAdd = true; editing = null; draft = {icon: "stern", rauswurfDelta: -2}; draw(); return; }
  if (t.dataset.edit) { const g = ST.state.goals.find(x => x.id === t.dataset.edit); editing = g.id; openAdd = false; draft = {name: g.name, cost: g.cost, icon: g.icon, rauswurfDelta: g.rauswurfDelta}; draw(); return; }
  if (t.id === "gCancel") { editing = null; openAdd = false; draw(); return; }
  if (t.id === "gSave") {
    const body = {name: $("gName").value, cost: $("gCost").value, icon: draft.icon, rauswurfDelta: $("gRisk").value};
    if (t.dataset.mode === "add") body.a = "goal.add"; else { body.a = "goal.update"; body.id = t.dataset.id; }
    act(body, "Ziel gespeichert").then(ok => { if (ok) { editing = null; openAdd = false; draw(); } }); return;
  }
  if (t.id === "riskBtn") { act({a: "risk.set", v: $("riskIn").value}, "Risiko gesetzt"); return; }
  if (t.id === "bubbleBtn") { act({a: "bubble", text: $("bubbleIn").value}, "Max sagt es").then(ok => { if (ok) $("bubbleIn").value = ""; }); return; }
  if (t.id === "sayBtn") { act({a: "say", category: $("sayCat").value}, "Wird gesagt …"); return; }
  if (t.dataset.set) { act({a: "setting.set", key: t.dataset.set, v: $("s_" + t.dataset.set).value}, "Gespeichert"); return; }
  if (t.dataset.a) {
    const body = JSON.parse(t.dataset.a);
    if (body.a === "konto.set") body.v = $("kontoIn").value;
    if (body.a === "round.new" && !confirm("Neue Runde starten? Konto und Ziele werden zurückgesetzt.")) return;
    if (body.a === "round.gameover" && !confirm("Game Over jetzt auslösen?")) return;
    act(body, t.dataset.ok);
  }
});
load(); setInterval(load, 1500);
