// Stimmen aus Chat-Nachrichten erkennen.
// JEDE Chat-Nachricht wird geprüft. Als Stimme zählt:
//   - die ganze Nachricht ist ein Buchstabe/eine Ziffer: "a", "B!", "aaa", "1", "2", "Option b"
//   - irgendwo in der Nachricht steht ein einzelnes A oder B: "ich nehme A", "@Lena b bitte", "definitiv B!!"
//   - das Stichwort einer Option kommt vor: "verhandeln", "ich bin für verhandeln"
// Nennt eine Nachricht mehrere Optionen ("a oder b?"), ist sie nicht eindeutig und zählt nicht.

const INVISIBLE = /[​-‏‪-‮⁠-⁤﻿­︎️]/g;
// Buchstaben-Emojis, die NFKC nicht umwandelt: 🅰 🅱 und 🇦 🇧
const EMOJI_LETTERS = [[/[\u{1F170}\u{1F1E6}]/gu, ' a '], [/[\u{1F171}\u{1F1E7}]/gu, ' b ']];

export function cleanText(raw) {
  let s = String(raw ?? '').normalize('NFKC').replace(INVISIBLE, '');
  for (const [re, to] of EMOJI_LETTERS) s = s.replace(re, to);
  return s
    .toLowerCase()
    // alles, was kein Buchstabe/Ziffer/Leerzeichen ist (Emojis, !, ?, Punkte …) → Leerzeichen
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const LETTERS = ['a', 'b', 'c', 'd'];
const FILLER = /^(option|opt|antwort|vote|ich|bin|für|fuer|stimme|wähle|waehle|nehme|team|nummer|nr)\s+/;

/**
 * @param {string} raw    Chat-Text
 * @param {Array<{key?:string, keywords?:string[]}>} options  Optionen der aktuellen Abstimmung (optional)
 * @param {number} count  Anzahl Optionen (Standard 2)
 * @returns {number|null} Index der Option (0 = A) oder null
 */
export function parseVote(raw, options = null, count = null) {
  const n = count ?? (options ? options.length : 2);
  let t = cleanText(raw);
  if (!t) return null;
  // Füllwörter vorne entfernen ("option b", "ich bin für a")
  for (let i = 0; i < 4; i++) t = t.replace(FILLER, '');
  // Ganze Nachricht ist eine Ziffer
  if (/^[1-4]$/.test(t)) { const i = Number(t) - 1; return i < n ? i : null; }

  // Jedes Wort der Nachricht prüfen
  const found = new Set();
  const padded = ` ${t} `;
  for (const tok of t.split(' ')) {
    const rep = tok.match(/^([a-d])\1*$/); // "a", "aaa", "bbbb"
    if (rep) { const i = LETTERS.indexOf(rep[1]); if (i < n) found.add(i); }
  }
  if (options) {
    for (let i = 0; i < n; i++) {
      const kws = (options[i]?.keywords || []).map(cleanText).filter(Boolean);
      if (kws.some(k => padded.includes(` ${k} `))) found.add(i);
    }
  }
  return found.size === 1 ? [...found][0] : null;
}

export class VoteBox {
  /** mode: 'last' = letzte Stimme zählt, 'first' = erste Stimme zählt */
  constructor(mode = 'last') {
    this.mode = mode;
    this.active = false;   // Abstimmung läuft
    this.announced = false; // Frage ist schon zu sehen (Ansage) → Stimmen werden vorgemerkt
    this.options = null;
    this.votes = new Map(); // userId -> index
    this.pending = new Map(); // Stimmen während der Ansage
  }

  /** Frage wird angesagt: ab jetzt Stimmen für GENAU diese Frage vormerken */
  announce(options) {
    this.active = false;
    this.announced = true;
    this.options = options;
    this.votes = new Map();
    this.pending = new Map();
  }

  open(options = this.options) {
    this.active = true;
    this.announced = false;
    this.options = options;
    this.votes = new Map();
    // vorgemerkte Stimmen übernehmen
    for (const [uid, idx] of this.pending) if (idx < options.length) this.votes.set(uid, idx);
    this.pending.clear();
  }

  close() {
    this.active = false;
    this.announced = false;
    this.pending.clear();
    return this.counts();
  }

  /** gibt true zurück, wenn die Nachricht als Stimme gezählt wurde */
  handleChat(userId, text) {
    if (userId == null || userId === '') return false;
    const uid = String(userId);
    // Außerhalb von Ansage/Abstimmung wird nichts gezählt – sonst landen alte
    // Stimmen (oder ein zufälliges "a" im Chat) bei der nächsten, ganz anderen Frage.
    if (!this.active && !this.announced) return false;
    const idx = parseVote(text, this.options, this.options ? this.options.length : 2);
    if (idx == null) return false;
    const box = this.active ? this.votes : this.pending;
    if (this.mode === 'first' && box.has(uid)) return true;
    box.set(uid, idx);
    this.lastVote = { uid, idx };
    return true;
  }

  voters() { return [...this.votes.keys()]; }

  counts() {
    const n = this.options ? this.options.length : 2;
    const c = new Array(n).fill(0);
    for (const idx of this.votes.values()) if (idx < n) c[idx]++;
    return c;
  }

  /** Gewinner-Index; bei Gleichstand/keinen Stimmen per Zufall (rng) */
  static winner(counts, rng = Math.random) {
    const max = Math.max(...counts);
    const top = counts.map((c, i) => [c, i]).filter(([c]) => c === max).map(([, i]) => i);
    return top[Math.floor(rng() * top.length)];
  }
}
