'use strict';
// Simulator: erzeugt gefälschte Zuschauer, Chat-Nachrichten (A/B), Geschenke, Follower und Likes, um das Programm ohne TikTok zu testen.
const NAMES = ['LENNY', 'Jamal', 'chrome_atze', 'Sophie', 'Tung', 'Mia', 'Kaan', 'Luca_99', 'Emre', 'Nele', 'Paula', 'Ben', 'Yusuf', 'Hanna', 'Oskar', 'Lea', 'Tom', 'Zoe', 'Finn', 'Ida'];
function startSim(h, rng = Math.random) {
  const pick = a => a[Math.floor(rng() * a.length)];
  const user = () => { const n = pick(NAMES); return { id: 'u_' + n, name: n }; };
  const timers = [];
  const every = (ms, fn) => timers.push(setInterval(fn, ms));
  let likes = 0;
  every(4000, () => h.join(user()));
  every(9000, () => { const n = 'Gast' + Math.floor(rng() * 900); h.join({ id: 'g_' + n, name: n }); });          // immer wieder neue Zuschauer
  every(2500, () => { const r = rng(); h.chat(user(), r < 0.45 ? 'A' : r < 0.9 ? 'B' : pick(['hallo!', 'wie alt bist du?', 'Mama sieht zu', 'wie viel Geld hast du?', 'top!', 'JA', 'NEIN', 'Kaffee', '42'])); });
  every(9000, () => h.gift(user(), 'Rose', 1, 1 + Math.floor(rng() * 3)));
  every(23000, () => h.gift({ id: 'u_chrome_atze', name: 'chrome_atze' }, 'Löwe', 29, 1));        // Test-Eingaben wie von TikTok: im Bild darf davon nichts auftauchen (nur Dank)
  every(31000, () => h.gift(user(), 'Universum', 400, 1));
  every(12000, () => h.follow(user()));
  every(26000, () => h.share(user()));
  every(1000, () => { const c = 2 + Math.floor(rng() * 5); likes += c; h.like(c, likes); });
  every(8000, () => h.viewers(150 + Math.floor(rng() * 30)));
  every(45000, () => h.gift(user(), 'Raumschiff', 1000, 1));
  every(17000, () => h.gift(user(), 'Herz', 10 + Math.floor(rng() * 40), 1));
  // v1.12: Zufalls-Events, Challenges und Mini-Spiele zeitnah ausloesen (zum Anschauen), Mitspieler tippen
  if (h.event) {
    every(70000, () => h.event());
    every(110000, () => h.challenge());
    every(160000, () => h.minigame());
    every(2200, () => {
      const m = h.snapshot && h.snapshot().mini;
      if (!m || m.state !== 'open' || m.paused) return;
      if (m.type === 'coin') h.chat(user(), pick(['KOPF', 'ZAHL']));
      else if (m.type === 'number') h.chat(user(), String(m.min + Math.floor(rng() * (m.max - m.min + 1))));
      else if (m.type === 'poll') h.chat(user(), pick(['JA', 'NEIN']));
      else if (m.type === 'guess') h.chat(user(), String(Math.floor(rng() * 3000)));
      else if (m.word && rng() < 0.3) h.chat(user(), m.word);
      else if (m.type === 'riddle' && rng() < 0.2) h.chat(user(), 'KAFFEE');
    });
  }
  return () => timers.forEach(clearInterval);
}
module.exports = { startSim };
