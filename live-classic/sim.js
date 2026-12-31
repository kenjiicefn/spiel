'use strict';
// Simulator: erzeugt gefälschte Zuschauer, Chat-Nachrichten (A/B), Geschenke, Follower und Likes, um das Programm ohne TikTok zu testen.
const NAMES = ['LENNY', 'Jamal', 'chrome_atze', 'Sophie', 'Tung', 'Mia', 'Kaan', 'Luca_99', 'Emre', 'Nele'];
function startSim(h, rng = Math.random) {
  const pick = a => a[Math.floor(rng() * a.length)];
  const user = () => { const n = pick(NAMES); return { id: 'u_' + n, name: n }; };
  const timers = [];
  const every = (ms, fn) => timers.push(setInterval(fn, ms));
  let likes = 0;
  every(4000, () => h.join(user()));
  every(2500, () => { const r = rng(); h.chat(user(), r < 0.45 ? 'A' : r < 0.9 ? 'B' : pick(['hallo!', 'wie alt bist du?', 'Mama sieht zu', 'wie viel Geld hast du?', 'top!'])); });
  every(9000, () => h.gift(user(), 'Rose', 1, 1 + Math.floor(rng() * 3)));
  every(23000, () => h.gift({ id: 'u_chrome_atze', name: 'chrome_atze' }, 'Löwe', 29, 1));
  every(31000, () => h.gift(user(), 'Universum', 400, 1));
  every(12000, () => h.follow(user()));
  every(26000, () => h.share(user()));
  every(1000, () => { const c = 20 + Math.floor(rng() * 60); likes += c; h.like(c, likes); });
  every(8000, () => h.viewers(150 + Math.floor(rng() * 30)));
  return () => timers.forEach(clearInterval);
}
module.exports = { startSim };
