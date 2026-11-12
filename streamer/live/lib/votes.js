"use strict";
// Erkennt in JEDER Chat-Nachricht eine Stimme fuer A oder B. Egal in welcher Schriftart (Zierschrift, Vollbreite,
// Kreis-/Quadrat-Buchstaben, Kyrillisch, Kleinbuchstaben ...), mit Emojis oder unsichtbaren Zeichen drumherum.
// Der Accountname spielt keine Rolle - nur der Nachrichtentext zaehlt.
const SPECIAL = {
  "🅰": "a", "🅱": "b", "🇦": "a", "🇧": "b", "ᴀ": "a", "ʙ": "b", "а": "a", "А": "a", "в": "b", "В": "b", "ь": "b",
  "α": "a", "Α": "a", "β": "b", "Β": "b", "ａ": "a", "ｂ": "b", "ꓮ": "a", "ꓐ": "b", "∀": "a", "ᗩ": "a", "ᗷ": "b",
  "🄰": "a", "🄱": "b", "🅐": "a", "🅑": "b", "ⓐ": "a", "ⓑ": "b", "Ⓐ": "a", "Ⓑ": "b", "ą": "a", "ḁ": "a",
  "①": "1", "②": "2", "➀": "1", "➁": "2", "❶": "1", "❷": "2", "１": "1", "２": "2"
};
const INVISIBLE = /[­͏؜ᅟᅠ឴឵᠋-᠏​-‏‪-‮⁠-⁯ㅤ︀-️﻿ﾠ]/g;

function clean(s) {
  s = String(s == null ? "" : s).replace(INVISIBLE, "");
  s = [...s].map(ch => SPECIAL[ch] || ch).join("");
  s = s.replace(/[äöüÄÖÜ]/g, m => ({ ä: "ae", ö: "oe", ü: "ue", Ä: "ae", Ö: "oe", Ü: "ue" })[m]);
  s = s.normalize("NFKD").replace(/\p{M}+/gu, "");                 // Zierschrift -> normal, Akzente weg
  s = [...s].map(ch => SPECIAL[ch] || ch).join("");
  s = s.replace(/[\p{Extended_Pictographic}\p{Emoji_Modifier}‍⃣]/gu, " ");   // Emojis -> Leerzeichen
  return s.toLowerCase().replace(/ß/g, "ss").trim();
}

// Liefert "A", "B" oder null. Zaehlt, wenn die Nachricht ein einzelnes a/b (oder 1/2) als eigenes Wort enthaelt
// und nicht beide gleichzeitig. Auch "aaa" / "bbbb" und "a)" / "(b)" / "A!!!" zaehlen.
function parseVote(text) {
  const s = clean(text);
  if (!s || s.length > 60) return null;
  const words = s.split(/[^a-z0-9äöü]+/).filter(Boolean);
  if (!words.length || words.length > 8) return null;
  let a = 0, b = 0;
  for (const w of words) {
    if (/^a{1,8}$/.test(w)) a++;
    else if (/^b{1,8}$/.test(w)) b++;
    else if (words.length <= 3 && w === "1") a++;
    else if (words.length <= 3 && w === "2") b++;
  }
  if (a && !b) return "A";
  if (b && !a) return "B";
  return null;
}

module.exports = { parseVote, clean };
