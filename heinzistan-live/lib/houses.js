// Haus-Stile und Chat-Wünsche: "ich will ein Militärhaus", "wo ist mein Haus?"
// Gezeichnet werden die Stile in public/draw.js (gleiche Schlüssel).
import { cleanText } from './votes.js';

export const HOUSE_STYLES = {
  militaer:  { name: 'Militärhaus', icon: '🪖', words: ['militär', 'militaer', 'soldat', 'kaserne', 'bundeswehr', 'armee', 'panzer', 'bunker'] },
  bauernhof: { name: 'Bauernhof', icon: '🌾', words: ['bauernhof', 'bauern', 'scheune', 'farm', 'landhaus'] },
  doener:    { name: 'Dönerladen', icon: '🥙', words: ['döner', 'doener', 'dönerladen', 'dönerbude', 'imbiss', 'kebab'] },
  burg:      { name: 'Ritterburg', icon: '🛡️', words: ['burg', 'ritter', 'festung', 'mittelalter'] },
  pirat:     { name: 'Piratenhaus', icon: '🏴‍☠️', words: ['pirat', 'piraten', 'seeräuber'] },
  eis:       { name: 'Iglu-Haus', icon: '❄️', words: ['iglu', 'eishaus', 'eis', 'schnee', 'winter'] },
};
export const STYLE_PUBLIC = Object.fromEntries(Object.entries(HOUSE_STYLES).map(([k, v]) => [k, { name: v.name, icon: v.icon }]));

const HOUSE_WORD = /haus|hütte|huette|villa|schloss|laden|bude|hof$|heim$|zelt|.burg$/;
const WISH_WORD = new Set(['will', 'möchte', 'moechte', 'hätte', 'haette', 'wünsche', 'wuensche']);

/** Welcher Stil ist gewünscht? → Schlüssel oder null */
export function parseHouseStyle(raw) {
  const t = cleanText(raw);
  if (!t || t.length > 120) return null;
  const tok = t.split(' ');
  const wish = tok.some(w => HOUSE_WORD.test(w)) || tok.some(w => WISH_WORD.has(w)) || (tok.includes('bau') && tok.includes('mir'));
  if (!wish) return null;
  for (const [key, s] of Object.entries(HOUSE_STYLES)) {
    // ganzes Wort, oder (ab 5 Buchstaben) als Teil eines Wortes: "militärhaus", "dönerladen"
    if (s.words.some(w => tok.some(x => x === w || (w.length >= 5 && x.includes(w))))) return key;
  }
  return null;
}

/** "wo ist mein Haus?", "zeig mir mein Haus" */
export function isWhereHouse(raw) {
  const t = cleanText(raw);
  if (!t || t.length > 80) return false;
  const tok = t.split(' ');
  return tok.some(w => w === 'wo' || w === 'zeig' || w === 'zeige' || w === 'zeigt')
    && tok.some(w => /^(mein|meine|meins|meinen|mir)$/.test(w))
    && tok.some(w => HOUSE_WORD.test(w));
}
