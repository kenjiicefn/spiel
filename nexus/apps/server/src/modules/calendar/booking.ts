/**
 * Öffentliche Buchungsseite (ohne Login): Terminart per Link, freie Zeiten, Buchung, Absage per Geheimlink.
 * Sicherheit: strikte Ratenbegrenzung je Route (siehe routes.ts), keine Termindetails nach außen (nur frei/belegt),
 * Eingaben per zod, Honigtopf-Feld, Limits je Terminart/E-Mail, Seite mit strenger CSP und ohne eingebettete Fremddaten.
 */
import crypto from "node:crypto";
import { z } from "zod";
import { sql } from "../../lib/db.js";
import { id, token, sha256 } from "../../lib/ids.js";
import { HttpError, bad, notFound } from "../../lib/access.js";
import { emitToUser } from "../../lib/realtime.js";
import { DEFAULT_HOURS, computeBookableSlots, safeTz, type WorkHours } from "./logic.js";
import { busyFor, changed, createEvent } from "./service.js";

const SLUG = /^[a-z0-9][a-z0-9-]{2,39}$/;

async function loadType(slug: string) {
  if (!SLUG.test(slug)) throw notFound("Diese Buchungsseite gibt es nicht");
  const [t] = await sql`SELECT t.*, u.display_name AS owner_name FROM calendar_booking_types t JOIN users u ON u.id = t.owner_id
    WHERE t.slug = ${slug} AND t.active AND EXISTS (SELECT 1 FROM members m WHERE m.guild_id = t.guild_id AND m.user_id = t.owner_id)`;
  if (!t) throw notFound("Diese Buchungsseite gibt es nicht");
  return t;
}
async function ownerRule(t: any) {
  const [a] = await sql`SELECT tz, hours FROM calendar_availability WHERE guild_id = ${t.guild_id} AND user_id = ${t.owner_id}`;
  const existing = (await sql`SELECT start_at FROM calendar_bookings WHERE type_id = ${t.id} AND status = 'booked' AND start_at > now() - interval '2 days'`).map((r) => r.start_at as Date);
  return {
    hours: (a?.hours ?? DEFAULT_HOURS) as WorkHours, tz: (a?.tz ?? "Europe/Berlin") as string, durationMin: t.duration_min as number,
    bufferBeforeMin: t.buffer_before_min as number, bufferAfterMin: t.buffer_after_min as number, stepMin: t.step_min as number,
    minNoticeMin: t.min_notice_min as number, maxDaysAhead: t.max_days_ahead as number, maxPerDay: t.max_per_day as number | null, existing,
  };
}

export async function bookingInfo(slug: string) {
  const t = await loadType(slug);
  const rule = await ownerRule(t);
  return {
    title: t.title, description: t.description, duration_min: t.duration_min, owner_name: t.owner_name, location: t.location || null,
    has_call: !!t.video_channel_id, tz: rule.tz, max_days_ahead: t.max_days_ahead,
  };
}

export async function bookingSlots(slug: string, fromIso: string | undefined, days: number) {
  const t = await loadType(slug);
  const rule = await ownerRule(t);
  const from = fromIso ? new Date(fromIso) : new Date();
  if (isNaN(from.getTime())) throw bad("Ungültiges Datum");
  const to = new Date(from.getTime() + Math.max(1, Math.min(31, days)) * 86_400_000);
  const busy = await busyFor(t.guild_id, [t.owner_id], new Date(from.getTime() - 86_400_000), new Date(to.getTime() + 86_400_000));
  const slots = computeBookableSlots(busy, rule, from, to).slice(0, 800);
  return { tz: rule.tz, slots: slots.map((s) => s.toISOString()) };
}

export const bookingBody = z.object({
  start: z.string().min(10).max(40),
  name: z.string().trim().min(1, "Bitte gib deinen Namen an").max(100),
  email: z.string().trim().toLowerCase().email("Bitte gib eine gültige E-Mail an").max(200),
  note: z.string().max(1000).optional(),
  tz: z.string().max(64).optional(),
  website: z.string().max(200).optional(), // Honigtopf: echte Nutzer lassen es leer
});

// Buchungen desselben Anbieters nacheinander abarbeiten (verhindert Doppelbuchungen bei gleichzeitigen Anfragen)
const chains = new Map<string, Promise<unknown>>();
function serial<T>(key: string, fn: () => Promise<T>): Promise<T> {
  const prev = chains.get(key) ?? Promise.resolve();
  const next = prev.catch(() => {}).then(fn);
  chains.set(key, next);
  next.finally(() => { if (chains.get(key) === next) chains.delete(key); }).catch(() => {});
  return next;
}

const clean = (s: string) => s.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").trim();

export async function createBooking(slug: string, raw: unknown) {
  const body = bookingBody.parse(raw);
  const t = await loadType(slug);
  if (body.website) return { ok: true, honey: true }; // Bot: stillschweigend „erfolgreich“, nichts speichern
  const start = new Date(body.start);
  if (isNaN(start.getTime())) throw bad("Ungültiger Zeitpunkt");
  return serial(t.owner_id, async () => {
    const [hour] = await sql`SELECT count(*)::int AS n FROM calendar_bookings WHERE type_id = ${t.id} AND created_at > now() - interval '1 hour'`;
    if (hour.n >= 40) throw new HttpError(429, "Gerade sind zu viele Buchungen eingegangen. Bitte versuche es später noch einmal.");
    const [mine] = await sql`SELECT count(*)::int AS n FROM calendar_bookings WHERE type_id = ${t.id} AND guest_email = ${body.email} AND status = 'booked' AND start_at > now()`;
    if (mine.n >= 3) throw new HttpError(429, "Mit dieser E-Mail-Adresse gibt es schon mehrere offene Buchungen. Bitte sage eine ab, bevor du eine neue buchst.");
    const rule = await ownerRule(t);
    const busy = await busyFor(t.guild_id, [t.owner_id], new Date(start.getTime() - 86_400_000), new Date(start.getTime() + 2 * 86_400_000));
    const ok = computeBookableSlots(busy, rule, new Date(start.getTime() - 1000), new Date(start.getTime() + 1000)).some((s) => s.getTime() === start.getTime());
    if (!ok) throw new HttpError(409, "Dieser Zeitpunkt ist leider nicht mehr frei. Bitte wähle einen anderen.");
    const end = new Date(start.getTime() + t.duration_min * 60_000);
    const secret = token(18);
    const bid = id();
    const guestTz = safeTz(body.tz, rule.tz);
    const name = clean(body.name), note = clean(body.note ?? "");
    const ev = await createEvent(t.owner_id, t.guild_id, {
      title: `${t.title}: ${name}`.slice(0, 300), start: start.toISOString(), end: end.toISOString(), tz: rule.tz,
      description: `Gebucht über die Buchungsseite.\nName: ${name}\nE-Mail: ${body.email}${note ? `\n\n${note}` : ""}${t.description ? `\n\n${t.description}` : ""}`.slice(0, 19_000),
      location: t.location || "", video_channel_id: t.video_channel_id ?? null, attendees: [t.owner_id], external_attendees: [body.email], reminder_minutes: 15,
    }, { skipPerm: true, booking_id: bid, created_by: t.owner_id });
    await sql`INSERT INTO calendar_bookings (id, type_id, event_id, guest_name, guest_email, note, guest_tz, start_at, end_at, cancel_hash)
      VALUES (${bid}, ${t.id}, ${ev.event_id}, ${name}, ${body.email}, ${note}, ${guestTz}, ${start}, ${end}, ${sha256(secret)})`;
    emitToUser(t.owner_id, "calendar:booking", { guildId: t.guild_id, kind: "booked", title: t.title, name, start: start.toISOString() });
    return { ok: true, start: start.toISOString(), end: end.toISOString(), title: t.title, cancel_token: secret };
  });
}

async function byToken(slug: string, secret: string) {
  if (!/^[\w-]{20,64}$/.test(secret)) throw notFound("Buchung nicht gefunden");
  const [b] = await sql`SELECT b.id, b.event_id, b.start_at, b.end_at, b.status, b.guest_name, t.title, t.slug, t.owner_id, t.guild_id
    FROM calendar_bookings b JOIN calendar_booking_types t ON t.id = b.type_id WHERE b.cancel_hash = ${sha256(secret)} AND t.slug = ${slug}`;
  if (!b) throw notFound("Buchung nicht gefunden");
  return b;
}
export async function bookingByToken(slug: string, secret: string) {
  const b = await byToken(slug, secret);
  return { title: b.title, start: b.start_at, end: b.end_at, status: b.status, name: b.guest_name };
}
export async function cancelBooking(slug: string, secret: string) {
  const b = await byToken(slug, secret);
  if (b.status === "cancelled") return { ok: true };
  if (new Date(b.start_at).getTime() < Date.now()) throw bad("Dieser Termin liegt in der Vergangenheit");
  await sql`UPDATE calendar_bookings SET status = 'cancelled' WHERE id = ${b.id}`;
  if (b.event_id) await sql`DELETE FROM calendar_events WHERE id = ${b.event_id}`;
  emitToUser(b.owner_id, "calendar:booking", { guildId: b.guild_id, kind: "cancelled", title: b.title, name: b.guest_name, start: new Date(b.start_at).toISOString() });
  changed(b.guild_id);
  return { ok: true };
}

// ------------------------------------------------------------------ Seite
export function newNonce() { return crypto.randomBytes(16).toString("base64"); }

export function bookingPage(nonce: string): string {
  return `<!doctype html>
<html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow">
<title>Termin buchen</title>
<style nonce="${nonce}">
:root{color-scheme:light dark;--bg:#f5f5f7;--card:#fff;--fg:#1d1d1f;--mut:#6e6e73;--line:#e5e5ea;--acc:#ff375f;--accfg:#fff;--ok:#1f9d55}
@media(prefers-color-scheme:dark){:root{--bg:#0f0f12;--card:#1c1c21;--fg:#f5f5f7;--mut:#9a9aa3;--line:#2c2c33;--ok:#30d158}}
*{box-sizing:border-box}body{margin:0;font:15px/1.45 -apple-system,BlinkMacSystemFont,"SF Pro Text",Inter,system-ui,sans-serif;background:var(--bg);color:var(--fg);min-height:100vh;display:flex;justify-content:center;padding:24px 14px}
main{width:100%;max-width:760px}.card{background:var(--card);border:1px solid var(--line);border-radius:18px;padding:22px;box-shadow:0 6px 30px rgba(0,0,0,.06)}
h1{font-size:22px;margin:0 0 4px;letter-spacing:-.01em}.mut{color:var(--mut)}.row{display:flex;gap:18px;flex-wrap:wrap}.side{flex:1 1 220px}.main{flex:2 1 320px}
.days{display:flex;flex-direction:column;gap:14px;max-height:430px;overflow:auto;padding-right:4px}.day h3{font-size:13px;margin:0 0 6px;color:var(--mut);font-weight:600}
.slots{display:flex;flex-wrap:wrap;gap:8px}button.slot{font:inherit;border:1px solid var(--acc);color:var(--acc);background:transparent;border-radius:10px;padding:8px 14px;cursor:pointer;min-width:78px;font-weight:600}
button.slot:hover,button.slot:focus-visible{background:var(--acc);color:var(--accfg);outline:none}
label{display:block;font-size:13px;color:var(--mut);margin:12px 0 4px}input,textarea,select{width:100%;font:inherit;color:var(--fg);background:transparent;border:1px solid var(--line);border-radius:10px;padding:10px 12px}
input:focus,textarea:focus,select:focus{outline:2px solid var(--acc);outline-offset:0;border-color:transparent}
.btn{font:inherit;border:0;background:var(--acc);color:var(--accfg);border-radius:10px;padding:11px 18px;font-weight:600;cursor:pointer}.btn.sec{background:transparent;color:var(--fg);border:1px solid var(--line)}.btn:disabled{opacity:.6;cursor:default}
.err{color:#d70015;margin-top:10px}@media(prefers-color-scheme:dark){.err{color:#ff6b6b}}.ok{color:var(--ok);font-weight:600}.hp{position:absolute;left:-9999px;width:1px;height:1px;overflow:hidden}
.pill{display:inline-block;border:1px solid var(--line);border-radius:999px;padding:3px 10px;font-size:12.5px;color:var(--mut);margin:6px 6px 0 0}
</style></head><body><main><div class="card" id="app" aria-live="polite"><p class="mut">Lädt …</p></div></main>
<script nonce="${nonce}">
(function(){
var app=document.getElementById("app");
var parts=location.pathname.split("/").filter(Boolean);var slug=parts[parts.length-1]||"";
var API="/api/public/book/"+encodeURIComponent(slug);
var qs=new URLSearchParams(location.search);var cancelTok=qs.get("cancel");
var guestTz=Intl.DateTimeFormat().resolvedOptions().timeZone||"Europe/Berlin";
var info=null,slots=[],chosen=null;
function el(t,a,c){var e=document.createElement(t);if(a)for(var k in a){if(k==="class")e.className=a[k];else e.setAttribute(k,a[k]);}
(c||[]).forEach(function(x){e.appendChild(typeof x==="string"?document.createTextNode(x):x);});return e;}
function clear(){while(app.firstChild)app.removeChild(app.firstChild);}
function get(u){return fetch(u,{credentials:"omit"}).then(function(r){return r.json().then(function(j){if(!r.ok)throw new Error(j.error||"Fehler");return j;});});}
function post(u,b){return fetch(u,{method:"POST",credentials:"omit",headers:{"content-type":"application/json"},body:JSON.stringify(b||{})}).then(function(r){return r.json().then(function(j){if(!r.ok)throw new Error(j.error||"Fehler");return j;});});}
function fmtDay(d){return new Intl.DateTimeFormat("de-DE",{timeZone:guestTz,weekday:"long",day:"numeric",month:"long"}).format(d);}
function fmtTime(d){return new Intl.DateTimeFormat("de-DE",{timeZone:guestTz,hour:"2-digit",minute:"2-digit"}).format(d);}
function fmtFull(d){return fmtDay(d)+", "+fmtTime(d)+" Uhr";}
function fail(m){clear();app.appendChild(el("h1",0,["Das hat nicht geklappt"]));app.appendChild(el("p",{class:"mut"},[m]));}
function header(){var h=el("div",0,[el("h1",0,[info.title]),el("p",{class:"mut"},["mit "+info.owner_name])]);
h.appendChild(el("span",{class:"pill"},[info.duration_min+" Minuten"]));if(info.location)h.appendChild(el("span",{class:"pill"},[info.location]));if(info.has_call)h.appendChild(el("span",{class:"pill"},["Videocall in Nexus"]));
if(info.description)h.appendChild(el("p",{class:"mut"},[info.description]));return h;}
function tzSelect(){var s=el("select",{"aria-label":"Zeitzone"});var list=[];try{list=Intl.supportedValuesOf("timeZone");}catch(e){}
if(list.indexOf(guestTz)<0)list.unshift(guestTz);list.forEach(function(z){var o=el("option",{value:z},[z]);if(z===guestTz)o.selected=true;s.appendChild(o);});
s.onchange=function(){guestTz=s.value;render();};return s;}
function render(){clear();var row=el("div",{class:"row"});var side=el("div",{class:"side"});side.appendChild(header());side.appendChild(el("label",0,["Deine Zeitzone"]));side.appendChild(tzSelect());
var main=el("div",{class:"main"});
if(!chosen){main.appendChild(el("h3",0,["Wähle einen Zeitpunkt"]));
if(!slots.length)main.appendChild(el("p",{class:"mut"},["Aktuell sind keine freien Zeiten verfügbar. Schau später noch einmal vorbei."]));
var days=el("div",{class:"days"});var cur="",box=null;
slots.forEach(function(iso){var d=new Date(iso);var k=fmtDay(d);if(k!==cur){cur=k;var w=el("div",{class:"day"},[el("h3",0,[k])]);box=el("div",{class:"slots"});w.appendChild(box);days.appendChild(w);}
var b=el("button",{class:"slot",type:"button"},[fmtTime(d)]);b.onclick=function(){chosen=iso;render();};box.appendChild(b);});
main.appendChild(days);}
else{var d=new Date(chosen);main.appendChild(el("h3",0,[fmtFull(d)]));var f=el("form");
f.appendChild(el("label",{for:"n"},["Dein Name"]));var n=el("input",{id:"n",required:"",maxlength:"100",autocomplete:"name"});f.appendChild(n);
f.appendChild(el("label",{for:"m"},["Deine E-Mail"]));var m=el("input",{id:"m",type:"email",required:"",maxlength:"200",autocomplete:"email"});f.appendChild(m);
f.appendChild(el("label",{for:"o"},["Anmerkung (optional)"]));var o=el("textarea",{id:"o",rows:"3",maxlength:"1000"});f.appendChild(o);
var hp=el("div",{class:"hp","aria-hidden":"true"},[el("input",{id:"w",tabindex:"-1",autocomplete:"off",name:"website"})]);f.appendChild(hp);
var err=el("div",{class:"err",role:"alert"});var actions=el("div",{style:"display:flex;gap:10px;margin-top:16px"});
var back=el("button",{class:"btn sec",type:"button"},["Zurück"]);back.onclick=function(){chosen=null;render();};
var go=el("button",{class:"btn",type:"submit"},["Termin buchen"]);actions.appendChild(back);actions.appendChild(go);f.appendChild(err);f.appendChild(actions);
f.onsubmit=function(e){e.preventDefault();go.disabled=true;err.textContent="";
post(API,{start:chosen,name:n.value,email:m.value,note:o.value,tz:guestTz,website:document.getElementById("w").value}).then(done).catch(function(x){err.textContent=x.message;go.disabled=false;if(/nicht mehr frei/.test(x.message)){chosen=null;load(function(){render();alertSoon(x.message);});}});};
main.appendChild(f);setTimeout(function(){n.focus();},50);}
row.appendChild(side);row.appendChild(main);app.appendChild(row);}
function alertSoon(m){var e=el("div",{class:"err",role:"alert"},[m]);app.insertBefore(e,app.firstChild);}
function done(r){clear();if(r.honey){app.appendChild(el("h1",0,["Danke!"]));return;}
app.appendChild(el("h1",{class:"ok"},["Du bist eingetragen"]));app.appendChild(el("p",0,[info.title+" mit "+info.owner_name]));app.appendChild(el("p",{style:"font-size:18px;font-weight:600"},[fmtFull(new Date(r.start))]));
app.appendChild(el("p",{class:"mut"},["Bewahre diesen Link auf, falls du den Termin absagen musst:"]));
var link=location.origin+location.pathname+"?cancel="+encodeURIComponent(r.cancel_token);var i=el("input",{readonly:"",value:link});i.onfocus=function(){i.select();};app.appendChild(i);}
function load(cb){get(API+"/slots?days=21&from="+encodeURIComponent(new Date().toISOString())).then(function(r){slots=r.slots;cb&&cb();}).catch(function(e){fail(e.message);});}
function cancelView(){get(API+"/cancel/"+encodeURIComponent(cancelTok)).then(function(b){clear();app.appendChild(el("h1",0,[b.title]));
if(b.status==="cancelled"){app.appendChild(el("p",{class:"mut"},["Dieser Termin wurde abgesagt."]));return;}
app.appendChild(el("p",{style:"font-size:18px;font-weight:600"},[fmtFull(new Date(b.start))]));var err=el("div",{class:"err",role:"alert"});
var btn=el("button",{class:"btn"},["Termin absagen"]);btn.onclick=function(){btn.disabled=true;post(API+"/cancel/"+encodeURIComponent(cancelTok)).then(function(){clear();app.appendChild(el("h1",0,["Termin abgesagt"]));}).catch(function(x){err.textContent=x.message;btn.disabled=false;});};
app.appendChild(btn);app.appendChild(err);}).catch(function(e){fail(e.message);});}
get(API).then(function(i){info=i;if(cancelTok){cancelView();return;}load(render);}).catch(function(e){fail(e.message);});
})();
</script></body></html>`;
}
