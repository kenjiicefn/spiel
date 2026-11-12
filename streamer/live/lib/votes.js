"use strict";
// Erkennt, ob eine Chat-Nachricht eine Stimme fuer A oder B ist. Emojis, unsichtbare Zeichen und Zierschrift werden entfernt.
const MAP = { "𝐀": "a", "𝗔": "a", "𝘈": "a", "𝙰": "a", "Ａ": "a", "🅰": "a", "🇦": "a", "𝐁": "b", "𝗕": "b", "𝘉": "b", "𝙱": "b", "Ｂ": "b", "🅱": "b", "🇧": "b" };

function clean(s) {
  s = String(s || "").normalize("NFKC");
  s = s.replace(/[​-‏‪-‮⁠-⁤﻿­᠎]/g, "");           // unsichtbare Zeichen
  s = [...s].map(ch => MAP[ch] || ch).join("");
  s = s.replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}️⃣]/gu, " ");                    // Emojis
  return s.trim().toLowerCase();
}

function parseVote(text) {
  const s = clean(text);
  if (!s) return null;
  // Nur kurze Nachrichten gelten als Stimme (A, b!, option a, 1, 2, "a bitte" ...)
  if (s.length > 18) return null;
  const m = s.match(/^[^a-z0-9äöü]*(?:option|opt|antwort|ich\s*(?:nehme|waehle|wähle|bin\s*f(?:ü|ue)r))?\s*[:\-]?\s*(a|b|1|2)(?![a-z0-9äöü])/);
  if (!m) return null;
  return m[1] === "a" || m[1] === "1" ? "A" : "B";
}

module.exports = { parseVote, clean };
