// Hilfsfunktionen für e2e/a11y.mjs: Kontrastmessung über Screenshot-Pixel + berechnete Farben, Touch-Ziele, Namen von Bedienelementen.
export const lum = ([r, g, b]) => { const f = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
export const ratio = (a, b) => { const la = lum(a), lb = lum(b); return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05); };

/** Misst Textkontrast aller sichtbaren Textelemente der aktuellen Seite. Rückgabe: { total, fails: [{text,color,bg,ratio,need,sel}] } */
export async function measureContrast(page, helper) {
  const png = await page.screenshot();
  const b64 = png.toString("base64");
  const items = await page.evaluate(() => {
    const out = []; const seen = new Set();
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const n = walker.currentNode; const t = n.textContent.trim(); if (t.length < 2) continue;
      const el = n.parentElement; if (!el || ["SCRIPT", "STYLE", "NOSCRIPT"].includes(el.tagName)) continue;
      if (seen.has(el)) continue; seen.add(el);
      const cs = getComputedStyle(el); if (cs.visibility === "hidden" || cs.display === "none") continue;
      const range = document.createRange(); range.selectNodeContents(n); const r = range.getBoundingClientRect();
      if (r.width < 4 || r.height < 4 || r.bottom < 0 || r.right < 0 || r.top > innerHeight || r.left > innerWidth) continue;
      let op = 1; for (let e = el; e; e = e.parentElement) { const o = parseFloat(getComputedStyle(e).opacity); if (!isNaN(o)) op *= o; }
      if (op < 0.05) continue;
      // verdeckt?
      const cx = Math.min(innerWidth - 1, Math.max(0, r.left + r.width / 2)), cy = Math.min(innerHeight - 1, Math.max(0, r.top + r.height / 2));
      const top = document.elementFromPoint(cx, cy); if (top && !(el.contains(top) || top.contains(el))) continue;
      if (el.closest("[disabled], [aria-disabled=true]")) continue;
      const cc = (window.__cc ??= document.createElement("canvas").getContext("2d")); cc.fillStyle = "#000"; cc.fillStyle = cs.color; const norm = cc.fillStyle; // normalisiert color-mix(), oklab() … nach #rrggbb / rgba()
      const srgb = cs.color.startsWith("color(srgb") ? cs.color.match(/-?[\d.]+(?:e-?\d+)?/g).map(Number) : null; // color(srgb r g b / a)
      const okl = cs.color.startsWith("oklab(") ? cs.color.match(/-?[\d.]+(?:e-?\d+)?/g).map(Number) : null;
      const ok2rgb = ([L, a, b, al]) => { const l_ = L + 0.3963377774 * a + 0.2158037573 * b, m_ = L - 0.1055613458 * a - 0.0638541728 * b, s_ = L - 0.0894841775 * a - 1.2914855480 * b; const l = l_ ** 3, m = m_ ** 3, s = s_ ** 3; const lin = [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s]; const g = (x) => { x = Math.min(1, Math.max(0, x)); return Math.round(255 * (x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055)); }; return [g(lin[0]), g(lin[1]), g(lin[2]), al ?? 1]; };
      const c = okl ? ok2rgb(okl) : srgb ? [Math.round(srgb[0] * 255), Math.round(srgb[1] * 255), Math.round(srgb[2] * 255), srgb[3] ?? 1] : norm.startsWith("#") ? [parseInt(norm.slice(1, 3), 16), parseInt(norm.slice(3, 5), 16), parseInt(norm.slice(5, 7), 16), 1] : norm.match(/[\d.]+/g).map(Number);
      const clip = (cs.webkitBackgroundClip || cs.backgroundClip) === "text"; if (clip || cs.webkitTextFillColor === "rgba(0, 0, 0, 0)") continue;
      out.push({ text: t.slice(0, 40), color: c, op, size: parseFloat(cs.fontSize), bold: parseInt(cs.fontWeight) >= 600, box: (() => { const er = el.getBoundingClientRect(); const q = er.width * er.height < 40000 && er.width > 0 ? er : r; return [Math.round(q.left), Math.round(q.top), Math.round(q.right), Math.round(q.bottom)]; })(),
        sel: (el.tagName.toLowerCase() + (typeof el.className === "string" ? "." + el.className.split(/\s+/).filter(Boolean).slice(0, 3).join(".") : "")).slice(0, 80) });
      if (out.length > 600) break;
    }
    return out;
  });
  const px = await helper.evaluate(async ({ b64, pts }) => {
    const img = new Image(); await new Promise((res) => { img.onload = res; img.src = "data:image/png;base64," + b64; });
    const cv = document.createElement("canvas"); cv.width = img.width; cv.height = img.height; const g = cv.getContext("2d", { willReadFrequently: true }); g.drawImage(img, 0, 0);
    // Hintergrund = häufigste Farbe im Textrahmen (Glyphen-Pixel sind in der Minderheit)
    return pts.map(([x0, y0, x1, y1, fg]) => {
      const X0 = x0, Y0 = y0, X1 = x1, Y1 = y1;
      if (y1 - y0 > 10) { y0 += 3; y1 -= 3; } if (x1 - x0 > 10) { x0 += 3; x1 -= 3; }
      x0 = Math.max(0, x0); y0 = Math.max(0, y0); x1 = Math.min(img.width - 1, x1); y1 = Math.min(img.height - 1, y1);
      const w = Math.max(1, x1 - x0), h = Math.max(1, y1 - y0); const cnt = new Map();
      const sx = Math.max(1, Math.floor(w / 14)), sy = Math.max(1, Math.floor(h / 4));
      for (let y = y0; y <= y1; y += sy) for (let x = x0; x <= x1; x += sx) { const d = g.getImageData(x, y, 1, 1).data; const k = (d[0] >> 3) + "," + (d[1] >> 3) + "," + (d[2] >> 3); const e = cnt.get(k) ?? { n: 0, c: [d[0], d[1], d[2]] }; e.n++; cnt.set(k, e); }
      let best = [...cnt.values()].sort((a, b) => b.n - a.n)[0];
      // Flake-Fix: bei großer/fetter Schrift stellen die Glyphen die Mehrheit der Stichproben (Textfarbe = „Hintergrund“) – dann den Rand rund um den Text nehmen
      if (fg && Math.hypot(best.c[0] - fg[0], best.c[1] - fg[1], best.c[2] - fg[2]) < 40) {
        const ring = new Map(); const add = (x, y) => { x = Math.max(0, Math.min(img.width - 1, x)); y = Math.max(0, Math.min(img.height - 1, y)); const d = g.getImageData(x, y, 1, 1).data; const k = (d[0] >> 3) + "," + (d[1] >> 3) + "," + (d[2] >> 3); const e = ring.get(k) ?? { n: 0, c: [d[0], d[1], d[2]] }; e.n++; ring.set(k, e); };
        for (let x = X0 - 4; x <= X1 + 4; x += 6) { add(x, Y0 - 4); add(x, Y1 + 4); }
        for (let y = Y0 - 4; y <= Y1 + 4; y += 4) { add(X0 - 4, y); add(X1 + 4, y); }
        best = [...ring.values()].sort((a, b) => b.n - a.n)[0];
      }
      return [best.c];
    });
  }, { b64, pts: items.map((i) => [...i.box, i.color.slice(0, 3)]) });
  const fails = []; let n = 0;
  items.forEach((it, i) => {
    for (const bg of px[i]) {
      const fg = it.color.slice(0, 3).map((v, k) => Math.round((v * ((it.color[3] ?? 1) * it.op)) + bg[k] * (1 - (it.color[3] ?? 1) * it.op)));
      const large = it.size >= 24 || (it.size >= 18.66 && it.bold); const need = large ? 3 : 4.5; const r = ratio(fg, bg); n++;
      if (r < need - 0.01) { fails.push({ text: it.text, color: fg.join(","), bg: bg.join(","), ratio: +r.toFixed(2), need, sel: it.sel }); break; }
    }
  });
  return { total: items.length, fails };
}

/** Interaktive Elemente ohne zugänglichen Namen. */
export async function unnamedControls(page) {
  return page.evaluate(() => {
    const bad = [];
    const name = (el) => (el.getAttribute("aria-label") || el.getAttribute("title") || (el.getAttribute("aria-labelledby") && document.getElementById(el.getAttribute("aria-labelledby"))?.textContent) || el.textContent || (el.id && document.querySelector(`label[for="${CSS.escape(el.id)}"]`)?.textContent) || (el.closest("label")?.textContent) || el.getAttribute("placeholder") || el.querySelector("img[alt]")?.getAttribute("alt") || "").trim();
    for (const el of document.querySelectorAll("button, [role=button], a[href], input:not([type=hidden]), select, textarea, [role=switch], [role=tab], [role=menuitem], [role=checkbox], [role=slider]")) {
      const r = el.getBoundingClientRect(); if (!r.width && !r.height) continue; if (getComputedStyle(el).visibility === "hidden") continue;
      if (el.closest("[inert],[aria-hidden=true]")) continue;
      if (!name(el)) bad.push((el.tagName.toLowerCase() + (el.className && typeof el.className === "string" ? "." + el.className.split(/\s+/)[0] : "") + " @" + Math.round(r.left) + "," + Math.round(r.top)).slice(0, 80));
    }
    return bad;
  });
}

/** Zu kleine Touch-Ziele (< minPx) unter den sichtbaren Bedienelementen. */
export async function smallTargets(page, minPx = 44) {
  return page.evaluate((min) => {
    const bad = [];
    for (const el of document.querySelectorAll("button, [role=button], a[href], [role=tab], [role=switch], select, input[type=checkbox], input[type=radio]")) {
      const r = el.getBoundingClientRect(); if (r.width < 2 || r.height < 2) continue; if (el.closest("[inert],[aria-hidden=true]")) continue;
      if (getComputedStyle(el).visibility === "hidden" || r.bottom < 0 || r.top > innerHeight) continue;
      // Inline-Links im Fließtext sind ausgenommen (WCAG 2.5.8)
      if (el.tagName === "A" && getComputedStyle(el).display === "inline") continue;
      // erweiterte Trefferfläche über ::before (touch-keep) zählt mit
      let w = r.width, h = r.height;
      for (const pe of ["::before", "::after"]) { const pb = getComputedStyle(el, pe); if (pb.position === "absolute" && pb.content !== "none" && pb.content !== "normal") { const pw = parseFloat(pb.width), ph = parseFloat(pb.height); if (pw >= 40 && ph >= 40 && pw < 400 && ph < 400 && (ph > h || pw > w)) { w = Math.max(w, pw); h = Math.max(h, ph); } else { const m = (v) => Math.abs(parseFloat(v) || 0); const grow = pb.top.startsWith("-") ? Math.max(m(pb.top), m(pb.left)) : 0; w = Math.max(w, r.width + grow * 2); h = Math.max(h, r.height + grow * 2); } } }
      if (w < min - 0.5 || h < min - 0.5) bad.push({ sel: (el.getAttribute("aria-label") || el.textContent || el.tagName).trim().slice(0, 30), w: Math.round(w), h: Math.round(h) });
    }
    return bad;
  }, minPx);
}
