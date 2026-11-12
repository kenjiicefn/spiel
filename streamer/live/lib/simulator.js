"use strict";
// Simulator: erzeugt zufaellige Zuschauer-Ereignisse, damit man das Overlay ohne echten Live testen kann.
const NAMES = ["Rosenkavalier", "ZockerLisa", "NachtEule_77", "Pixelpirat", "Kaffeetante", "Dosenbier", "MegaMax", "LilaWolke", "Turbo_Tim", "Hexe42", "SnackKing", "Frieda"];
function start(game, o = {}) {
  const speed = o.speed || 1, rng = o.rng || Math.random;
  const nm = () => NAMES[Math.floor(rng() * NAMES.length)];
  const id = n => "sim_" + n;
  const t = setInterval(() => {
    const r = rng();
    if (game.phase === "vote" || game.phase === "announce") { if (r < 0.7) { const n = nm(); game.chat(id(n) + Math.floor(rng() * 40), rng() < 0.55 ? "A" : "b!"); } }
    else if (r < 0.2) game.chat(id(nm()), "hallo ❤");
    if (r > 0.93) { const n = nm(); game.gift(id(n), n, rng() < 0.7 ? "Rose" : "Lion", rng() < 0.7 ? 1 : 30, 1 + Math.floor(rng() * 3)); }
    else if (r > 0.88) { const n = nm(); game.follow(id(n), n); }
    else if (r > 0.85) game.share(id(nm()), "x");
    else if (r > 0.80) game.like(10 + Math.floor(rng() * 40));
    else if (r > 0.77) game.join();
  }, Math.round(700 / speed));
  return { stop() { clearInterval(t); } };
}
module.exports = { start };
