/** Öffentliche, schlanke Seiten (Formulare, Kundenportal): serverseitig gerendertes HTML + eigene kleine Skripte. Strenge CSP, kein Inline-Skript/-Stil. */
import type { FastifyReply } from "fastify";
import { esc } from "../../routes/workspacePublic.js";
import { msg, UPLOAD_TYPE_LABEL, type FormField, type Lang } from "./logic.js";

export const PUBLIC_CSP = "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'";

export function sendPage(reply: FastifyReply, status: number, html: string) {
  return reply.code(status)
    .header("Content-Type", "text/html; charset=utf-8").header("Content-Security-Policy", PUBLIC_CSP)
    .header("X-Content-Type-Options", "nosniff").header("X-Frame-Options", "DENY").header("Referrer-Policy", "no-referrer")
    .header("X-Robots-Tag", "noindex, nofollow").header("Cache-Control", "no-store").send(html);
}
export function sendAsset(reply: FastifyReply, type: string, body: string) {
  return reply.code(200).header("Content-Type", `${type}; charset=utf-8`).header("X-Content-Type-Options", "nosniff").header("Cache-Control", "public, max-age=300").send(body);
}

export const PUBLIC_CSS = `
:root{color-scheme:light dark;--bg:#f4f5fa;--card:#fff;--fg:#1b1d29;--mut:#6b6f85;--line:#e3e5ef;--brand:#0a84ff;--brand-fg:#fff;--bad:#d6336c;--ok:#2f9e44;--warn:#c77700;--soft:#f0f2f9}
@media (prefers-color-scheme:dark){:root{--bg:#0f1017;--card:#181a25;--fg:#eceef8;--mut:#9aa0ba;--line:#2a2d3d;--brand:#4aa3ff;--brand-fg:#06101c;--bad:#ff6b9a;--ok:#5fd37a;--warn:#ffb347;--soft:#1f2230}}
*{box-sizing:border-box}html{-webkit-text-size-adjust:100%}
body{margin:0;min-height:100vh;background:radial-gradient(1100px 560px at 15% -10%,color-mix(in oklab,var(--brand) 16%,transparent),transparent),var(--bg);color:var(--fg);font:15px/1.55 -apple-system,BlinkMacSystemFont,"SF Pro Text","Inter",system-ui,"Segoe UI",sans-serif}
body.form{display:flex;align-items:flex-start;justify-content:center;padding:6vh 16px}
main.card{width:100%;max-width:560px;background:var(--card);border:1px solid var(--line);border-radius:20px;padding:28px;box-shadow:0 14px 44px -18px rgb(0 0 0/.28)}
h1{font-size:22px;margin:0 0 6px;letter-spacing:-.01em;line-height:1.25}h2{font-size:17px;margin:0 0 10px;letter-spacing:-.005em}
p.lead{color:var(--mut);margin:0 0 18px;white-space:pre-wrap}
label{display:block;font-weight:600;font-size:13px;margin:16px 0 6px}label .req{color:var(--bad);margin-left:2px}
input[type=text],input[type=email],input[type=tel],input[type=number],input[type=date],select,textarea{width:100%;padding:11px 12px;min-height:44px;border-radius:12px;border:1px solid var(--line);background:transparent;color:var(--fg);font:inherit}
textarea{resize:vertical;min-height:110px}
input:focus-visible,select:focus-visible,textarea:focus-visible,button:focus-visible,a:focus-visible,summary:focus-visible{outline:2px solid var(--brand);outline-offset:2px}
.check{display:flex;align-items:flex-start;gap:10px;font-weight:400;margin:14px 0 4px}.check input{width:20px;height:20px;margin-top:2px;accent-color:var(--brand);flex:none}
button,.btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:44px;margin-top:22px;padding:11px 20px;border-radius:12px;border:0;background:var(--brand);color:var(--brand-fg);font:inherit;font-weight:600;cursor:pointer;text-decoration:none}
button:hover,.btn:hover{filter:brightness(1.07)}button[disabled]{opacity:.6;cursor:wait}
button.sec,.btn.sec{background:transparent;color:var(--fg);border:1px solid var(--line);margin-top:0}
button.ok{background:var(--ok);color:#fff}button.bad{background:transparent;color:var(--bad);border:1px solid color-mix(in oklab,var(--bad) 45%,transparent);margin-top:0}
.meta{color:var(--mut);font-size:13px}.err{background:color-mix(in oklab,var(--bad) 13%,transparent);color:var(--bad);padding:10px 12px;border-radius:10px;margin:0 0 14px;font-size:14px}
.ferr{color:var(--bad);font-size:12.5px;margin-top:4px;min-height:0}
.hp{position:absolute;left:-10000px;width:1px;height:1px;overflow:hidden}.foot{margin-top:24px;font-size:12px;color:var(--mut);text-align:center}
.okmsg{color:var(--ok);font-weight:700}.hint{color:var(--mut);font-size:12.5px;margin:6px 0 0}
.hidden{display:none!important}
/* Portal */
body.portal{padding:0}
.shell{max-width:920px;margin:0 auto;padding:22px 16px 60px}
.top{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:18px;flex-wrap:wrap}
.brand{display:flex;align-items:center;gap:12px;min-width:0}.logo{width:42px;height:42px;border-radius:12px;background:var(--brand);color:var(--brand-fg);display:flex;align-items:center;justify-content:center;font-weight:800;font-size:18px;flex:none}
.brand b{display:block;font-size:17px;line-height:1.2}.brand span{color:var(--mut);font-size:13px}
nav.tabs{display:flex;gap:6px;overflow-x:auto;padding:4px;background:var(--soft);border-radius:14px;margin-bottom:18px;scrollbar-width:none}
nav.tabs button{margin:0;min-height:40px;background:transparent;color:var(--mut);padding:8px 14px;border-radius:10px;white-space:nowrap;font-weight:600}
nav.tabs button[aria-selected=true]{background:var(--card);color:var(--fg);box-shadow:0 1px 3px rgb(0 0 0/.14)}
nav.tabs .badge{display:inline-block;margin-left:6px;min-width:20px;padding:0 6px;border-radius:99px;background:var(--brand);color:var(--brand-fg);font-size:11.5px;line-height:20px}
.panel{background:var(--card);border:1px solid var(--line);border-radius:18px;padding:20px;box-shadow:0 10px 34px -22px rgb(0 0 0/.4)}
.list{display:flex;flex-direction:column;gap:10px}
.row{display:flex;align-items:center;gap:14px;padding:14px;border:1px solid var(--line);border-radius:14px;background:transparent;color:inherit;text-align:left;width:100%;font:inherit;margin:0;min-height:60px;cursor:pointer}
.row:hover{background:var(--soft)}.row .grow{flex:1;min-width:0}.row b{display:block}.row .sub{color:var(--mut);font-size:13px}
.amt{font-variant-numeric:tabular-nums;font-weight:700;white-space:nowrap}
.pill{display:inline-block;padding:2px 10px;border-radius:99px;font-size:12px;font-weight:700;background:var(--soft);color:var(--mut)}
.pill.ok{background:color-mix(in oklab,var(--ok) 18%,transparent);color:var(--ok)}.pill.warn{background:color-mix(in oklab,var(--warn) 20%,transparent);color:var(--warn)}.pill.bad{background:color-mix(in oklab,var(--bad) 16%,transparent);color:var(--bad)}.pill.info{background:color-mix(in oklab,var(--brand) 16%,transparent);color:var(--brand)}
.empty{text-align:center;color:var(--mut);padding:36px 12px}.empty b{display:block;color:var(--fg);font-size:16px;margin-bottom:4px}
table.items{width:100%;border-collapse:collapse;font-size:14px;margin:14px 0}table.items th{text-align:left;color:var(--mut);font-size:12px;font-weight:700;padding:8px 6px;border-bottom:1px solid var(--line)}
table.items td{padding:10px 6px;border-bottom:1px solid var(--line);vertical-align:top}table.items .r{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}
.sum{margin-left:auto;max-width:300px;font-variant-numeric:tabular-nums}.sum div{display:flex;justify-content:space-between;gap:20px;padding:3px 0}.sum .tot{font-weight:800;font-size:17px;border-top:1px solid var(--line);margin-top:6px;padding-top:8px}
.actions{display:flex;flex-wrap:wrap;gap:10px;margin-top:18px}.actions button,.actions .btn{margin-top:0}
.back{margin:0 0 14px;background:transparent;color:var(--brand);padding:6px 4px;min-height:44px}
.msgs{display:flex;flex-direction:column;gap:10px;margin-bottom:16px;max-height:52vh;overflow:auto}
.bubble{max-width:82%;padding:10px 14px;border-radius:16px;background:var(--soft);white-space:pre-wrap;word-break:break-word}.bubble.me{align-self:flex-end;background:var(--brand);color:var(--brand-fg)}.bubble small{display:block;opacity:.7;font-size:11.5px;margin-top:4px}
.dlg{border:1px solid var(--line);background:var(--card);color:var(--fg);border-radius:18px;padding:22px;max-width:440px;width:calc(100% - 32px)}.dlg::backdrop{background:rgb(0 0 0/.5)}
.toast{position:fixed;left:50%;bottom:22px;transform:translateX(-50%);background:var(--fg);color:var(--bg);padding:10px 18px;border-radius:12px;font-weight:600;z-index:9;box-shadow:0 8px 30px rgb(0 0 0/.3)}
@media print{body{background:#fff}.top nav,.actions,nav.tabs,.back{display:none}.panel{box-shadow:none;border:0}}
@media (max-width:520px){main.card{padding:20px}.row{flex-wrap:wrap}.bubble{max-width:94%}}
`;

// ------------------------------------------------------------------ Seiten
const head = (title: string, extra = "") => `<!doctype html><html lang="LANG"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><meta name="referrer" content="no-referrer"><title>${esc(title)}</title><link rel="stylesheet" href="/pub/nx.css">${extra}</head>`;
export const formShell = (lang: Lang, title: string, body: string, scripts = "") => `${head(title).replace("LANG", lang)}<body class="form"><main class="card">${body}<div class="foot">${esc(msg(lang, "footer"))}</div></main>${scripts}</body></html>`;

export function notFoundPage(lang: Lang) {
  return formShell(lang, msg(lang, "not_found"), `<h1>${esc(msg(lang, "not_found"))}</h1><p class="lead">${esc(msg(lang, "not_found_text"))}</p>`);
}
export function thanksPage(lang: Lang, form: { title: string; name: string; thank_you: string }) {
  return formShell(lang, form.title || form.name, `<h1 class="okmsg">${esc(msg(lang, "sent"))}</h1><p class="lead" role="status">${esc(form.thank_you || msg(lang, "thanks"))}</p>`);
}

export interface FormView { slug: string; name: string; title: string; description: string; submit_label: string; fields: FormField[]; allow_upload: boolean; max_upload_mb: number; max_files: number }
export function renderForm(lang: Lang, f: FormView, timeToken: string, o: { error?: string; values?: Record<string, string[]>; errors?: Record<string, string> } = {}) {
  const val = (k: string) => o.values?.[k]?.[0] ?? "";
  const inputs = f.fields.map((fl) => {
    const name = "f_" + fl.key, idn = "fld-" + fl.key;
    const err = o.errors?.[fl.key];
    const req = fl.required ? ` required aria-required="true"` : "";
    const ph = fl.placeholder ? ` placeholder="${esc(fl.placeholder)}"` : "";
    const ml = fl.max_length ? ` maxlength="${fl.max_length}"` : fl.type === "textarea" ? ` maxlength="5000"` : ` maxlength="500"`;
    const desc = ` aria-describedby="${idn}-e"`;
    const errBox = `<div class="ferr" id="${idn}-e" data-err="${esc(fl.key)}" role="alert">${err ? esc(err) : ""}</div>`;
    const lab = `<label for="${idn}">${esc(fl.label)}${fl.required ? '<span class="req" aria-hidden="true">*</span>' : ""}</label>`;
    switch (fl.type) {
      case "checkbox": return `<label class="check" for="${idn}"><input type="checkbox" id="${idn}" name="${name}" data-key="${esc(fl.key)}"${req}${val(name) ? " checked" : ""}${desc}><span>${esc(fl.label)}${fl.required ? '<span class="req" aria-hidden="true"> *</span>' : ""}</span></label>${errBox}`;
      case "textarea": return `${lab}<textarea id="${idn}" name="${name}" data-key="${esc(fl.key)}"${ml}${req}${ph}${desc}>${esc(val(name))}</textarea>${errBox}`;
      case "select": return `${lab}<select id="${idn}" name="${name}" data-key="${esc(fl.key)}"${req}${desc}><option value="">${esc(msg(lang, "choose"))}</option>${(fl.options ?? []).map((op) => `<option value="${esc(op)}"${val(name) === op ? " selected" : ""}>${esc(op)}</option>`).join("")}</select>${errBox}`;
      default: {
        const type = fl.type === "email" ? "email" : fl.type === "phone" ? "tel" : fl.type === "number" ? "text" : fl.type === "date" ? "date" : "text";
        const extra = fl.type === "number" ? ` inputmode="decimal"` : fl.type === "email" ? ` autocomplete="email"` : fl.type === "phone" ? ` autocomplete="tel"` : "";
        return `${lab}<input type="${type}" id="${idn}" name="${name}" data-key="${esc(fl.key)}" value="${esc(val(name))}"${ml}${req}${ph}${extra}${desc}>${errBox}`;
      }
    }
  }).join("");
  const upload = f.allow_upload && f.max_files > 0
    ? `<label for="fld-_files">${esc(msg(lang, "files"))}</label><input type="file" id="fld-_files" name="_files" multiple data-max-files="${f.max_files}" data-max-mb="${f.max_upload_mb}" accept=".pdf,.png,.jpg,.jpeg,.gif,.webp,.txt,.csv,.doc,.docx,.xls,.xlsx"><p class="hint">${esc(msg(lang, "files_hint", { n: f.max_files, mb: f.max_upload_mb, types: UPLOAD_TYPE_LABEL }))}</p><div class="ferr" data-err="_files" role="alert"></div><noscript><p class="hint">${esc(msg(lang, "js_files"))}</p></noscript>`
    : "";
  const body = `<h1>${esc(f.title || f.name)}</h1>${f.description ? `<p class="lead">${esc(f.description)}</p>` : '<p class="lead"></p>'}
<div class="err${o.error ? "" : " hidden"}" id="nx-err" role="alert">${o.error ? esc(o.error) : ""}</div>
<form method="post" action="/f/${esc(f.slug)}" id="nx-form" autocomplete="on" data-slug="${esc(f.slug)}" data-sending="${esc(msg(lang, "sending"))}" data-error="${esc(msg(lang, "error"))}" data-lang="${lang}">
${inputs}${upload}<input type="hidden" name="_t" value="${esc(timeToken)}"><div class="hp" aria-hidden="true"><label>${esc(msg(lang, "hp"))}<input type="text" name="website_url" tabindex="-1" autocomplete="off"></label></div>
<button type="submit">${esc(f.submit_label || msg(lang, "send"))}</button></form><div class="hidden" id="nx-done" role="status" tabindex="-1"><h1 class="okmsg">${esc(msg(lang, "sent"))}</h1><p class="lead" id="nx-done-text"></p></div>`;
  return formShell(lang, f.title || f.name, body, `<script src="/pub/form.js" defer></script>`);
}

export const portalShell = (lang: Lang) => `${head(lang === "en" ? "Customer portal" : "Kundenportal").replace("LANG", lang)}<body class="portal"><div class="shell" id="app" data-lang="${lang}"><noscript><div class="panel"><p>${lang === "en" ? "JavaScript is required for the customer portal." : "Für das Kundenportal wird JavaScript benötigt."}</p></div></noscript></div><script src="/pub/portal.js" defer></script></body></html>`;

export function portalEnterPage(lang: Lang, tok: string) {
  const t = lang === "en" ? { h: "Open your portal", p: "Click the button to securely open your personal customer portal. This link works only once.", b: "Open portal" } : { h: "Dein Kundenportal", p: "Mit einem Klick öffnest du dein persönliches Kundenportal. Dieser Link funktioniert nur einmal.", b: "Portal öffnen" };
  return `${head(t.h).replace("LANG", lang)}<body class="form"><main class="card"><h1>${esc(t.h)}</h1><p class="lead">${esc(t.p)}</p><form method="post" action="/portal/${esc(tok)}"><button type="submit">${esc(t.b)}</button></form></main></body></html>`;
}
export function portalInvalidPage(lang: Lang) {
  const t = lang === "en" ? { h: "Link no longer valid", p: "This link is invalid, expired or has already been used. Please ask your contact for a new link." } : { h: "Link nicht mehr gültig", p: "Dieser Link ist ungültig, abgelaufen oder wurde bereits verwendet. Bitte fordere bei deinem Ansprechpartner einen neuen Link an." };
  return `${head(t.h).replace("LANG", lang)}<body class="form"><main class="card"><h1>${esc(t.h)}</h1><p class="lead">${esc(t.p)}</p></main></body></html>`;
}

// ------------------------------------------------------------------ Skripte (reines JS, ohne Template-Literale; Inhalte nur per textContent)
export const FORM_JS = String.raw`(function(){
var f=document.getElementById("nx-form");if(!f)return;
var lang=f.getAttribute("data-lang")||"de";
var btn=f.querySelector("button[type=submit]");var label=btn.textContent;
function setErr(k,m){var e=f.querySelector('[data-err="'+k+'"]');if(e)e.textContent=m||"";var i=f.querySelector('[data-key="'+k+'"]');if(i){if(m)i.setAttribute("aria-invalid","true");else i.removeAttribute("aria-invalid");}}
function clearErrs(){var es=f.querySelectorAll("[data-err]");for(var i=0;i<es.length;i++)es[i].textContent="";var ins=f.querySelectorAll("[aria-invalid]");for(var j=0;j<ins.length;j++)ins[j].removeAttribute("aria-invalid");var g=document.getElementById("nx-err");g.classList.add("hidden");g.textContent="";}
function top(m){var g=document.getElementById("nx-err");g.textContent=m;g.classList.remove("hidden");g.scrollIntoView({block:"nearest"});}
function b64(buf){var s="",b=new Uint8Array(buf),n=b.length,c=0x8000;for(var i=0;i<n;i+=c)s+=String.fromCharCode.apply(null,b.subarray(i,i+c));return btoa(s);}
function readFile(file){return new Promise(function(res,rej){var r=new FileReader();r.onload=function(){res({name:file.name,data:b64(r.result)});};r.onerror=function(){rej(r.error);};r.readAsArrayBuffer(file);});}
f.addEventListener("submit",function(ev){
ev.preventDefault();clearErrs();
var values={};var els=f.querySelectorAll("[data-key]");
for(var i=0;i<els.length;i++){var e=els[i];var k=e.getAttribute("data-key");values[k]=e.type==="checkbox"?e.checked:e.value;}
var fi=f.querySelector('input[type=file]');var files=fi&&fi.files?Array.prototype.slice.call(fi.files):[];
var payload={values:values,_t:f.elements["_t"].value,website_url:f.elements["website_url"].value};
btn.disabled=true;btn.textContent=f.getAttribute("data-sending");
Promise.all(files.map(readFile)).then(function(fs){payload.files=fs;return fetch("/api/public/f/"+encodeURIComponent(f.getAttribute("data-slug")),{method:"POST",headers:{"Content-Type":"application/json","Accept-Language":lang},body:JSON.stringify(payload)});})
.then(function(r){return r.json().catch(function(){return{};}).then(function(j){return{ok:r.ok,j:j};});})
.then(function(x){
if(x.ok&&x.j.ok){f.classList.add("hidden");var d=document.getElementById("nx-done");document.getElementById("nx-done-text").textContent=x.j.message||"";d.classList.remove("hidden");d.focus();return;}
var er=x.j.errors||{};var first=null;for(var k in er){setErr(k,er[k]);if(!first)first=k;}
if(x.j.message)top(x.j.message);else if(!first)top(f.getAttribute("data-error"));
if(first){var t=f.querySelector('[data-key="'+first+'"]');if(t)t.focus();}
btn.disabled=false;btn.textContent=label;
}).catch(function(){top(f.getAttribute("data-error"));btn.disabled=false;btn.textContent=label;});
});
})();`;

export const PORTAL_JS = String.raw`(function(){
var app=document.getElementById("app");var lang=app.getAttribute("data-lang")||"de";
var T={de:{portal:"Kundenportal",quotes:"Angebote",invoices:"Rechnungen",files:"Dateien",messages:"Nachrichten",logout:"Abmelden",noquotes:"Noch keine Angebote",noquotes2:"Sobald dir ein Angebot vorliegt, findest du es hier.",noinv:"Noch keine Rechnungen",noinv2:"Deine Rechnungen erscheinen hier, sobald sie versendet wurden.",nofiles:"Noch keine Dateien",nofiles2:"Dateien, die das Team für dich freigibt, findest du hier.",back:"Zurück",pdf:"Als PDF herunterladen",print:"Drucken",accept:"Angebot annehmen",decline:"Ablehnen",accepted:"Angenommen",declined:"Abgelehnt",open:"Offen",paid:"Bezahlt",overdue:"Überfällig",sent:"Versendet",canceled:"Storniert",expired:"Abgelaufen",pos:"Position",qty:"Menge",unit:"Einzelpreis",net:"Netto",subtotal:"Zwischensumme",discount:"Rabatt",tax:"USt.",gross:"Gesamtbetrag",paidamt:"Bereits bezahlt",openamt:"Offener Betrag",valid:"Gültig bis",due:"Fällig am",date:"Datum",number:"Nr.",download:"Herunterladen",send:"Senden",placeholder:"Schreibe eine Nachricht an das Team …",nomsg:"Noch keine Nachrichten",nomsg2:"Schreibe uns, wenn du Fragen hast.",you:"Du",team:"Team",name:"Dein Name (zur Bestätigung)",note:"Anmerkung (optional)",confirm_accept:"Verbindlich annehmen",confirm_decline:"Angebot ablehnen",cancel:"Abbrechen",thanks_accept:"Danke! Du hast das Angebot angenommen.",thanks_decline:"Du hast das Angebot abgelehnt.",sentmsg:"Nachricht gesendet",err:"Das hat leider nicht geklappt.",expired_s:"Deine Sitzung ist abgelaufen. Bitte öffne deinen persönlichen Link erneut oder fordere einen neuen an.",loading:"Lädt …",kind_quote:"Angebot",kind_order_confirmation:"Auftragsbestätigung",kind_invoice:"Rechnung",kind_credit_note:"Gutschrift",decided:"Entscheidung",bank:"Bankverbindung",ref:"Verwendungszweck",sharedon:"Freigegeben am",newq:"offen",welcome:"Willkommen"},
en:{portal:"Customer portal",quotes:"Quotes",invoices:"Invoices",files:"Files",messages:"Messages",logout:"Sign out",noquotes:"No quotes yet",noquotes2:"As soon as a quote is available, you will find it here.",noinv:"No invoices yet",noinv2:"Your invoices appear here once they have been sent.",nofiles:"No files yet",nofiles2:"Files the team shares with you appear here.",back:"Back",pdf:"Download PDF",print:"Print",accept:"Accept quote",decline:"Decline",accepted:"Accepted",declined:"Declined",open:"Open",paid:"Paid",overdue:"Overdue",sent:"Sent",canceled:"Canceled",expired:"Expired",pos:"Item",qty:"Qty",unit:"Unit price",net:"Net",subtotal:"Subtotal",discount:"Discount",tax:"VAT",gross:"Total",paidamt:"Already paid",openamt:"Amount due",valid:"Valid until",due:"Due",date:"Date",number:"No.",download:"Download",send:"Send",placeholder:"Write a message to the team …",nomsg:"No messages yet",nomsg2:"Write to us if you have any questions.",you:"You",team:"Team",name:"Your name (to confirm)",note:"Note (optional)",confirm_accept:"Accept binding",confirm_decline:"Decline quote",cancel:"Cancel",thanks_accept:"Thank you! You accepted the quote.",thanks_decline:"You declined the quote.",sentmsg:"Message sent",err:"That did not work.",expired_s:"Your session has expired. Please open your personal link again or request a new one.",loading:"Loading …",kind_quote:"Quote",kind_order_confirmation:"Order confirmation",kind_invoice:"Invoice",kind_credit_note:"Credit note",decided:"Decision",bank:"Bank details",ref:"Reference",sharedon:"Shared on",newq:"open",welcome:"Welcome"}}[lang==="en"?"en":"de"];
function t(k){return T[k]||k;}
var loc=lang==="en"?"en-GB":"de-DE";
function eur(c,cur){return new Intl.NumberFormat(loc,{style:"currency",currency:cur||"EUR"}).format((c||0)/100);}
function dt(s){if(!s)return"";var d=new Date(String(s).length<=10?s+"T12:00:00":s);return isNaN(d)?"":d.toLocaleDateString(loc);}
function bytes(n){if(n<1024)return n+" B";var u=["KB","MB","GB"],i=-1;do{n/=1024;i++;}while(n>=1024&&i<2);return n.toFixed(n<10?1:0)+" "+u[i];}
function el(tag,cls,text){var e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e;}
function clear(n){while(n.firstChild)n.removeChild(n.firstChild);}
function api(path,opt){opt=opt||{};var h={"Accept-Language":lang,"X-Portal":"1"};if(opt.body!==undefined)h["Content-Type"]="application/json";
return fetch("/portal/api"+path,{method:opt.method||(opt.body!==undefined?"POST":"GET"),headers:h,credentials:"same-origin",body:opt.body!==undefined?JSON.stringify(opt.body):undefined}).then(function(r){return r.json().catch(function(){return{};}).then(function(j){if(!r.ok){var e=new Error(j.error||t("err"));e.status=r.status;throw e;}return j;});});}
function toast(m){var x=el("div","toast",m);x.setAttribute("role","status");document.body.appendChild(x);setTimeout(function(){x.remove();},3200);}
var me=null,tab="quotes",view=null,cache={};
function statusPill(d){var s=d.status;if(d.expired)return pill(t("expired"),"warn");
if(d.kind==="invoice"||d.kind==="credit_note"){if(s==="paid")return pill(t("paid"),"ok");if(s==="overdue")return pill(t("overdue"),"bad");if(s==="canceled")return pill(t("canceled"),"");return pill(d.kind==="credit_note"?t("sent"):t("open"),"info");}
if(s==="accepted")return pill(t("accepted"),"ok");if(s==="declined")return pill(t("declined"),"bad");if(s==="canceled")return pill(t("canceled"),"");return pill(t("open"),"info");}
function pill(txt,cls){return el("span","pill "+(cls||""),txt);}
function emptyBox(a,b){var e=el("div","empty");e.appendChild(el("b",null,a));e.appendChild(el("span",null,b));return e;}
function header(){var top=el("div","top");var br=el("div","brand");var lg=el("div","logo",((me.team.name||me.customer||"N").trim()[0]||"N").toUpperCase());lg.setAttribute("aria-hidden","true");br.appendChild(lg);
var tx=el("div");tx.appendChild(el("b",null,me.team.name||t("portal")));tx.appendChild(el("span",null,me.customer));br.appendChild(tx);top.appendChild(br);
var lo=el("button","sec",t("logout"));lo.style.marginTop="0";lo.addEventListener("click",function(){api("/logout",{method:"POST",body:{}}).then(function(){location.replace("/portal");}).catch(function(){location.replace("/portal");});});top.appendChild(lo);return top;}
function tabs(){var n=el("nav","tabs");n.setAttribute("role","tablist");
var defs=[["quotes",t("quotes"),me.counts.open_quotes],["invoices",t("invoices"),me.counts.open_invoices],["files",t("files"),0],["messages",t("messages"),me.counts.new_messages]];
defs.forEach(function(d){var b=el("button",null,d[1]);b.setAttribute("role","tab");b.setAttribute("aria-selected",String(tab===d[0]&&!view));if(d[2]>0){b.appendChild(el("span","badge",String(d[2])));}
b.addEventListener("click",function(){tab=d[0];view=null;render();});n.appendChild(b);});return n;}
function docRow(d){var b=el("button","row");b.setAttribute("type","button");var g=el("div","grow");g.appendChild(el("b",null,t("kind_"+d.kind)+" "+(d.number||"")));
g.appendChild(el("span","sub",[d.subject,d.kind==="invoice"?(d.due_date?t("due")+" "+dt(d.due_date):""):(d.due_date?t("valid")+" "+dt(d.due_date):"")].filter(Boolean).join(" · ")||dt(d.issue_date)));b.appendChild(g);
b.appendChild(statusPill(d));b.appendChild(el("span","amt",eur(d.gross_cents,d.currency)));b.addEventListener("click",function(){view={doc:d.id};render();});return b;}
function renderList(body,kinds,e1,e2){var items=(cache.docs||[]).filter(function(d){return kinds.indexOf(d.kind)>=0;});if(!items.length){body.appendChild(emptyBox(e1,e2));return;}
var l=el("div","list");items.forEach(function(d){l.appendChild(docRow(d));});body.appendChild(l);}
function renderDoc(body){body.appendChild(el("p",null,t("loading")));api("/documents/"+view.doc).then(function(d){clear(body);
var bk=el("button","back","← "+t("back"));bk.addEventListener("click",function(){view=null;render();});body.appendChild(bk);
var h=el("div");h.style.display="flex";h.style.justifyContent="space-between";h.style.alignItems="center";h.style.gap="12px";h.style.flexWrap="wrap";
var h1=el("h2",null,t("kind_"+d.kind)+" "+(d.number||""));h.appendChild(h1);h.appendChild(statusPill(d));body.appendChild(h);
var meta=[d.subject,t("date")+": "+dt(d.issue_date),d.due_date?(d.kind==="invoice"?t("due"):t("valid"))+": "+dt(d.due_date):""].filter(Boolean).join(" · ");body.appendChild(el("p","meta",meta));
if(d.intro_text)body.appendChild(el("p",null,d.intro_text)).style.whiteSpace="pre-wrap";
var tbl=el("table","items");var th=el("thead");var tr=el("tr");[[t("pos"),""],[t("qty"),"r"],[t("unit"),"r"],[t("net"),"r"]].forEach(function(c){var x=el("th",c[1],c[0]);tr.appendChild(x);});th.appendChild(tr);tbl.appendChild(th);
var tb=el("tbody");d.items.forEach(function(it){var r=el("tr");var c1=el("td");c1.appendChild(el("b",null,it.title));if(it.description){var s=el("div","meta",it.description);s.style.whiteSpace="pre-wrap";c1.appendChild(s);}r.appendChild(c1);
r.appendChild(el("td","r",(Math.round(it.quantity*1000)/1000).toLocaleString(loc)+" "+(it.unit||"")));r.appendChild(el("td","r",eur(it.unit_price_cents,d.currency)));
var net=Math.round(it.quantity*it.unit_price_cents*(1-(it.discount_percent||0)/100));r.appendChild(el("td","r",eur(net,d.currency)));tb.appendChild(r);});tbl.appendChild(tb);body.appendChild(tbl);
var T2=d.totals;var sum=el("div","sum");function line(k,v,cls){var r=el("div",cls||"");r.appendChild(el("span",null,k));r.appendChild(el("span",null,v));sum.appendChild(r);}
if(T2.discount_cents)line(t("discount"),"−"+eur(T2.discount_cents,d.currency));line(t("net"),eur(T2.net_cents,d.currency));
T2.tax_groups.forEach(function(g){if(g.rate>0)line(t("tax")+" "+g.rate+" %",eur(g.tax_cents,d.currency));});line(t("gross"),eur(T2.gross_cents,d.currency),"tot");
if(d.paid_cents){line(t("paidamt"),"−"+eur(d.paid_cents,d.currency));line(t("openamt"),eur(T2.gross_cents-d.paid_cents,d.currency));}body.appendChild(sum);
if(T2.tax_note)body.appendChild(el("p","meta",T2.tax_note));
if(d.outro_text){var o=el("p",null,d.outro_text);o.style.whiteSpace="pre-wrap";body.appendChild(o);}
if(d.kind==="invoice"&&d.seller&&(d.seller.iban)){var bk2=el("p","meta",t("bank")+": "+[d.seller.bank_name,"IBAN "+d.seller.iban,d.seller.bic?"BIC "+d.seller.bic:""].filter(Boolean).join(" · ")+" · "+t("ref")+": "+d.number);body.appendChild(bk2);}
if(d.decision){body.appendChild(el("p","meta",t("decided")+": "+(d.decision.decision==="accepted"?t("accepted"):t("declined"))+(d.decision.signer_name?" – "+d.decision.signer_name:"")+" · "+dt(d.decision.at)));}
var act=el("div","actions");var pdf=el("a","btn sec",t("pdf"));pdf.href="/portal/api/documents/"+d.id+"/pdf";pdf.setAttribute("download","");act.appendChild(pdf);
var pr=el("button","sec",t("print"));pr.addEventListener("click",function(){window.print();});act.appendChild(pr);
if(d.can_decide){var ac=el("button","ok",t("accept"));ac.addEventListener("click",function(){decideDlg(d,"accepted");});var dc=el("button","bad",t("decline"));dc.addEventListener("click",function(){decideDlg(d,"declined");});act.appendChild(ac);act.appendChild(dc);}
body.appendChild(act);}).catch(fail);}
function decideDlg(d,decision){var dlg=document.createElement("dialog");dlg.className="dlg";var acc=decision==="accepted";
dlg.appendChild(el("h2",null,acc?t("accept"):t("decline")));dlg.appendChild(el("p","meta",t("kind_"+d.kind)+" "+d.number+" · "+eur(d.gross_cents,d.currency)));
var nm=null;if(acc){var l=el("label",null,t("name"));l.setAttribute("for","dn");dlg.appendChild(l);nm=document.createElement("input");nm.type="text";nm.id="dn";nm.maxLength=120;nm.autocomplete="name";dlg.appendChild(nm);}
var l2=el("label",null,t("note"));l2.setAttribute("for","dnote");dlg.appendChild(l2);var no=document.createElement("textarea");no.id="dnote";no.maxLength=1000;dlg.appendChild(no);
var er=el("div","ferr");er.setAttribute("role","alert");dlg.appendChild(er);
var act=el("div","actions");var ok=el("button",acc?"ok":"bad",acc?t("confirm_accept"):t("confirm_decline"));var ca=el("button","sec",t("cancel"));act.appendChild(ok);act.appendChild(ca);dlg.appendChild(act);document.body.appendChild(dlg);dlg.showModal();
ca.addEventListener("click",function(){dlg.close();dlg.remove();});dlg.addEventListener("cancel",function(){dlg.remove();});
ok.addEventListener("click",function(){ok.disabled=true;er.textContent="";api("/documents/"+d.id+"/decision",{body:{decision:decision,name:nm?nm.value:"",note:no.value}}).then(function(){dlg.close();dlg.remove();toast(acc?t("thanks_accept"):t("thanks_decline"));load(true);}).catch(function(e){ok.disabled=false;er.textContent=e.message;});});}
function renderFiles(body){if(!cache.files.length){body.appendChild(emptyBox(t("nofiles"),t("nofiles2")));return;}var l=el("div","list");
cache.files.forEach(function(f){var r=el("a","row");r.href="/portal/api/files/"+f.id+"/download";r.setAttribute("download","");var g=el("div","grow");g.appendChild(el("b",null,f.name));g.appendChild(el("span","sub",bytes(f.size)+" · "+t("sharedon")+" "+dt(f.shared_at)));r.appendChild(g);r.appendChild(el("span","pill info",t("download")));l.appendChild(r);});body.appendChild(l);}
function renderMessages(body){var box=el("div","msgs");box.setAttribute("aria-live","polite");
if(!cache.messages.length)box.appendChild(emptyBox(t("nomsg"),t("nomsg2")));
cache.messages.forEach(function(m){var b=el("div","bubble"+(m.direction==="in"?" me":""),m.body);b.appendChild(el("small",null,(m.direction==="in"?t("you"):t("team"))+" · "+new Date(m.created_at).toLocaleString(loc)));box.appendChild(b);});body.appendChild(box);
var ta=document.createElement("textarea");ta.placeholder=t("placeholder");ta.maxLength=2000;ta.setAttribute("aria-label",t("messages"));body.appendChild(ta);
var er=el("div","ferr");er.setAttribute("role","alert");body.appendChild(er);
var s=el("button",null,t("send"));body.appendChild(s);s.addEventListener("click",function(){if(!ta.value.trim())return;s.disabled=true;er.textContent="";api("/messages",{body:{body:ta.value}}).then(function(){toast(t("sentmsg"));load(true);}).catch(function(e){s.disabled=false;er.textContent=e.message;});});box.scrollTop=box.scrollHeight;}
function fail(e){if(e&&e.status===401){clear(app);var p=el("div","panel");p.appendChild(el("h2",null,t("portal")));p.appendChild(el("p",null,t("expired_s")));app.appendChild(p);return;}toast((e&&e.message)||t("err"));}
function render(){clear(app);app.appendChild(header());app.appendChild(tabs());var p=el("div","panel");app.appendChild(p);
if(view&&view.doc){renderDoc(p);return;}
if(tab==="quotes")renderList(p,["quote","order_confirmation"],t("noquotes"),t("noquotes2"));
else if(tab==="invoices")renderList(p,["invoice","credit_note"],t("noinv"),t("noinv2"));
else if(tab==="files")renderFiles(p);else renderMessages(p);}
function load(keepView){Promise.all([api("/me"),api("/documents"),api("/files"),api("/messages")]).then(function(r){me=r[0];cache.docs=r[1];cache.files=r[2];cache.messages=r[3];if(me.team.accent){document.documentElement.style.setProperty("--brand",me.team.accent);}
if(!keepView)view=null;else if(view&&view.doc)view=view;document.title=(me.team.name?me.team.name+" – ":"")+t("portal");render();}).catch(fail);}
load(false);
})();`;
