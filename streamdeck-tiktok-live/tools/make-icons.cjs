// Erzeugt alle PNG-Icons des Plugins aus einfachen SVGs (benoetigt Playwright/Chromium). Aufruf: node tools/make-icons.cjs
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path");
const root = path.join(__dirname, "..", "com.kilian.tiktok-live.sdPlugin", "imgs");

const glyph = {
  viewers: (c) => `<path d="M12 28C20 14 44 14 52 28C44 42 20 42 12 28Z" fill="none" stroke="${c}" stroke-width="5" stroke-linejoin="round"/><circle cx="32" cy="28" r="7" fill="${c}"/>`,
  earnings: (c) => `<circle cx="32" cy="32" r="19" fill="none" stroke="${c}" stroke-width="5"/><path d="M38 24C35 21 27 21 27 27C27 33 38 31 38 38C38 44 29 44 26 40M32 17V47" fill="none" stroke="${c}" stroke-width="4" stroke-linecap="round"/>`,
  likes: (c) => `<path d="M32 50C10 35 12 16 24 15C28 15 31 18 32 21C33 18 36 15 40 15C52 16 54 35 32 50Z" fill="${c}"/>`,
  followers: (c) => `<circle cx="26" cy="22" r="9" fill="${c}"/><path d="M8 50C8 36 44 36 44 50Z" fill="${c}"/><path d="M50 20V40M40 30H60" stroke="${c}" stroke-width="5" stroke-linecap="round"/>`,
  gifts: (c) => `<rect x="10" y="26" width="44" height="26" rx="3" fill="${c}"/><rect x="8" y="18" width="48" height="10" rx="3" fill="${c}"/><path d="M32 18V52" stroke="#0a0a0f" stroke-width="5"/><path d="M32 18C24 6 14 12 20 18ZM32 18C40 6 50 12 44 18Z" fill="none" stroke="${c}" stroke-width="4"/>`,
  mute: (c) => `<path d="M10 25H20L34 14V50L20 39H10Z" fill="${c}"/><path d="M42 24L56 40M56 24L42 40" stroke="${c}" stroke-width="5" stroke-linecap="round"/>`,
  clips: (c) => `<path d="M8 12H56V40H30L16 53V40H8Z" fill="${c}"/><circle cx="22" cy="26" r="3.5" fill="#0a0a0f"/><circle cx="32" cy="26" r="3.5" fill="#0a0a0f"/><circle cx="42" cy="26" r="3.5" fill="#0a0a0f"/>`,
  record: (c) => `<circle cx="32" cy="32" r="20" fill="${c}"/><circle cx="32" cy="32" r="9" fill="#0a0a0f"/>`,
  session: (c) => `<circle cx="32" cy="34" r="20" fill="none" stroke="${c}" stroke-width="5"/><path d="M32 22V34L41 40M26 8H38" fill="none" stroke="${c}" stroke-width="5" stroke-linecap="round"/>`,
};
const colors = { viewers: "#25f4ee", earnings: "#2ee66b", likes: "#ff2d6f", followers: "#ffc83d", gifts: "#b46bff", session: "#8ab4ff", mute: "#ffc83d", clips: "#4da3ff", record: "#ff4d4d" };
const svg = (inner, size, bg) => `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 64 64">${bg ? `<rect width="64" height="64" rx="10" fill="#0a0a0f"/>` : ""}${inner}</svg>`;

(async () => {
  const b = await chromium.launch(); const pg = await b.newPage();
  async function png(file, markup, size) {
    await pg.setViewportSize({ width: size, height: size });
    await pg.setContent(`<body style="margin:0;background:transparent">${markup}</body>`);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    await pg.screenshot({ path: file, omitBackground: true, clip: { x: 0, y: 0, width: size, height: size } });
  }
  const both = async (base, inner, size, bg) => { await png(base + ".png", svg(inner, size, bg), size); await png(base + "@2x.png", svg(inner, size * 2, bg), size * 2); };
  for (const k of Object.keys(glyph)) {
    await both(path.join(root, "actions", k), glyph[k]("#ffffff"), 20, false);          // Aktionsliste: weiss auf transparent
    await both(path.join(root, "actions", k + "-key"), glyph[k](colors[k]), 72, true);  // Standardbild der Taste
  }
  const logo = `<path d="M40 8V38A12 12 0 1 1 28 26" fill="none" stroke="#ff2d6f" stroke-width="7" stroke-linecap="round" transform="translate(2 2)"/><path d="M40 8V38A12 12 0 1 1 28 26" fill="none" stroke="#25f4ee" stroke-width="7" stroke-linecap="round" transform="translate(-2 -2)"/><path d="M40 8C41 17 46 21 54 22" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round"/>`;
  await both(path.join(root, "plugin", "icon"), logo, 256, true);
  await both(path.join(root, "plugin", "category"), glyph.viewers("#ffffff"), 28, false);
  await b.close();
})();
