"use strict";
// TikTok-sicherer Modus: TikTok sperrt "mechanisches, automatisches oder nicht interaktives Auffordern zum Senden von Geschenken".
// Darum fordert das Programm nicht dauernd zu Geschenken auf. Im sicheren Modus gilt:
//  - Die normalen Aufforderungs-Saetze (cta_gift) und alle Dauer-Sprueche mit Geschenk/Rose/Spende/Pizza sind gesperrt.
//  - Nur selten (config.giftMention, Standard alle 15-25 Minuten) kommt EIN weicher Hinweis (Kategorie gift_mention) und das Banner zeigt dann kurz Rose/Geschenk.
//  - Das Programm bedankt sich NACH einem Geschenk (Reaktion auf einen Zuschauer), das ist immer erlaubt.
const PROACTIVE = /^(idle|mood_|quiet|cta_|join|greet_|live_|regal_|goal_next|kw_|event_|rush_|like_milestone|follow_streak)/;
const ASK = /(geschenk|\brosen?\b|spende|spender|pizza|trinkgeld|schenk)/i;
// weiche Saetze fuer den seltenen Hinweis (keine Wertversprechen, kein "nur ein Geschenk reicht")
const MILD = new Set([
  "Auch ein kleines Geschenk zählt, ihr Lieben!",
  "Jedes Geschenk hilft mir weiter, wirklich jedes!",
  "Geschenke machen mich sprachlos. Na gut, fast.",
  "Ein Geschenk bringt Geld, ein Danke-Streifen und Ruhm!"
]);
function isGiftAsk(clip) {
  if (!clip) return false;
  if (clip.cat === "cta_gift") return true;
  return PROACTIVE.test(clip.cat) && ASK.test(clip.text || "");
}
// die weichen Hinweis-Saetze bekommen eine eigene Kategorie, damit sie nur der seltene Hinweis spielt
function recat(clips) {
  for (const c of clips) {
    if (c.cat === "cta_gift" && MILD.has(c.text)) c.cat = "gift_mention";
    if (/^wheel_/.test(c.cat) && !/_gift$/.test(c.cat) && /geschenk/i.test(c.text)) c.cat += "_gift";   // Reaktion auf ein Geschenk, nur dann gespielt
  }
  return clips;
}
// Wenn Geschenke kein Spielgeld geben (giftsGiveMoney: false), duerfen die Dankes-Saetze nichts von Geld/Konto/Ziel/Top-Spender versprechen
const GIFT_THANKS = /^(rose|gift_small|gift_big|gift_huge|topdonor_new|wheel_\w*gift)$/;
const MONEY = /(euro|konto|geld|ziel|reich|teuer|spielgeld|monat|miete|rechnung|top-spender|erster platz|platz eins)/i;
function isGiftMoneyClip(clip) {
  if (!clip) return false;
  if (clip.cat === "topdonor_new") return true;
  return GIFT_THANKS.test(clip.cat) && MONEY.test(clip.text || "");
}
module.exports = { isGiftAsk, isGiftMoneyClip, recat, MILD };
