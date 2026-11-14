"use strict";
// TikTok-sicherer Modus: TikTok sperrt "mechanisches, automatisches oder nicht interaktives Auffordern zum Senden von Geschenken".
// Darum spricht und zeigt das Programm im sicheren Modus von sich aus NICHT mehr: keine Geschenk-Aufforderungen, keine Hinweise auf Rosen/Spenden/Top-Spender,
// kein Glücksrad fuer Geschenke. Es bedankt sich nur NACH einem Geschenk (Reaktion auf einen Zuschauer).
const PROACTIVE = /^(idle|mood_|quiet|cta_|join|greet_|live_|regal_|goal_next|kw_|event_|rush_|wheel_start|like_milestone|follow_streak)/;
const ASK = /(geschenk|\brosen?\b|spende|spender|pizza|trinkgeld|schenk)/i;
function isGiftAsk(clip) {
  if (!clip) return false;
  if (clip.cat === "cta_gift") return true;
  return PROACTIVE.test(clip.cat) && ASK.test(clip.text || "");
}
module.exports = { isGiftAsk };
