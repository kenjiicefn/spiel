#!/usr/bin/env node
// Nexus-Sticker-Paket: das eigene Maskottchen „Nexi“ (runde, freundliche Figur im Nexus-Verlauf violett → cyan)
// in 24 Posen als SVG. Alles selbst gezeichnet, keine fremden Figuren oder Marken.
//
//   node apps/web/scripts/gen-stickers.mjs   → apps/web/public/stickers/nexus/*.svg
//                                              und apps/web/src/sound/nexusStickers.ts (Katalog)
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const WEB = path.resolve(HERE, "..");
const OUT = path.join(WEB, "public", "stickers", "nexus");
const CATALOG = path.join(WEB, "src", "sound", "nexusStickers.ts");

const INK = "#2b1d63";          // Kontur
const CHEEK = "#ff7eb6";
const W = 5;                    // Konturstärke
const FONT = "'Nunito','Varela Round','Arial Rounded MT Bold','Segoe UI',system-ui,sans-serif";

// ------------------------------------------------------------------ Grundformen
const BODY = { cx: 128, cy: 120, rx: 72, ry: 66 };
const defs = `
<defs>
  <linearGradient id="nx" gradientUnits="userSpaceOnUse" x1="70" y1="56" x2="190" y2="186">
    <stop offset="0" stop-color="#a66bff"/><stop offset=".42" stop-color="#7a78ff"/><stop offset=".85" stop-color="#2ccff2"/><stop offset="1" stop-color="#22e0f0"/>
  </linearGradient>
  <radialGradient id="shade" cx="112" cy="96" r="96" gradientUnits="userSpaceOnUse">
    <stop offset=".6" stop-color="#1b0f4a" stop-opacity="0"/><stop offset="1" stop-color="#1b0f4a" stop-opacity=".2"/>
  </radialGradient>
  <radialGradient id="glow" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#e9fdff"/><stop offset=".55" stop-color="#5eeaff"/><stop offset="1" stop-color="#22d3ee" stop-opacity="0"/></radialGradient>
  <linearGradient id="gold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe27a"/><stop offset="1" stop-color="#f5a524"/></linearGradient>
  <linearGradient id="txt" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#8b5cf6"/><stop offset="1" stop-color="#06b6d4"/></linearGradient>
  <filter id="sticker" x="-12%" y="-12%" width="124%" height="128%">
    <feMorphology in="SourceAlpha" operator="dilate" radius="5" result="d"/>
    <feFlood flood-color="#ffffff"/><feComposite in2="d" operator="in" result="w"/>
    <feGaussianBlur in="d" stdDeviation="3.5" result="b"/><feOffset in="b" dy="3" result="o"/>
    <feFlood flood-color="#160b3d" flood-opacity=".3"/><feComposite in2="o" operator="in" result="s"/>
    <feMerge><feMergeNode in="s"/><feMergeNode in="w"/><feMergeNode in="SourceGraphic"/></feMerge>
  </filter>
</defs>`;

const antenna = (tilt = 0) => `
  <path d="M128 ${BODY.cy - BODY.ry + 4} Q ${130 + tilt} 40 ${138 + tilt} 28" fill="none" stroke="${INK}" stroke-width="${W}" stroke-linecap="round"/>
  <circle cx="${138 + tilt}" cy="26" r="15" fill="url(#glow)"/>
  <circle cx="${138 + tilt}" cy="26" r="8" fill="#5eeaff" stroke="${INK}" stroke-width="4"/>
  <circle cx="${135.5 + tilt}" cy="23.5" r="2.6" fill="#fff"/>`;

const body = () => `
  <ellipse cx="${BODY.cx}" cy="${BODY.cy}" rx="${BODY.rx}" ry="${BODY.ry}" fill="url(#nx)" stroke="${INK}" stroke-width="${W}"/>
  <ellipse cx="${BODY.cx}" cy="${BODY.cy}" rx="${BODY.rx - 2}" ry="${BODY.ry - 2}" fill="url(#shade)"/>
  <ellipse cx="98" cy="80" rx="24" ry="11" transform="rotate(-28 98 80)" fill="#fff" opacity=".38"/>
  <circle cx="80" cy="96" r="4" fill="#fff" opacity=".35"/>`;

const cheeks = (o = 0.6) => `<ellipse cx="86" cy="134" rx="11" ry="7" fill="${CHEEK}" opacity="${o}"/><ellipse cx="170" cy="134" rx="11" ry="7" fill="${CHEEK}" opacity="${o}"/>`;

// Augen (lx/rx = Mittelpunkte)
const EY = 110, EL = 104, ER = 152;
const eyeOpen = (x, y = EY, dx = 0, dy = 0, s = 1) => `
  <ellipse cx="${x}" cy="${y}" rx="${13 * s}" ry="${15 * s}" fill="#fff" stroke="${INK}" stroke-width="4"/>
  <circle cx="${x + dx}" cy="${y + 2 + dy}" r="${7.5 * s}" fill="#1b1240"/>
  <circle cx="${x + dx - 2.5}" cy="${y - 1 + dy}" r="${2.8 * s}" fill="#fff"/>`;
const eyesOpen = (dx = 0, dy = 0, s = 1) => eyeOpen(EL, EY, dx, dy, s) + eyeOpen(ER, EY, dx, dy, s);
const eyesHappy = () => [EL, ER].map((x) => `<path d="M${x - 11} ${EY + 4} Q ${x} ${EY - 10} ${x + 11} ${EY + 4}" fill="none" stroke="${INK}" stroke-width="5.5" stroke-linecap="round"/>`).join("");
const eyesClosed = () => [EL, ER].map((x) => `<path d="M${x - 11} ${EY} Q ${x} ${EY + 9} ${x + 11} ${EY}" fill="none" stroke="${INK}" stroke-width="5" stroke-linecap="round"/>`).join("");
const eyesSqueeze = () => `<path d="M${EL - 10} ${EY - 8} L ${EL + 8} ${EY} L ${EL - 10} ${EY + 8}" fill="none" stroke="${INK}" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M${ER + 10} ${EY - 8} L ${ER - 8} ${EY} L ${ER + 10} ${EY + 8}" fill="none" stroke="${INK}" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round"/>`;
const heart = (x, y, s = 1, fill = "#ff4f8b") => `<path transform="translate(${x} ${y}) scale(${s})" d="M0 6 C -2 -4 -16 -4 -16 6 C -16 14 -6 20 0 26 C 6 20 16 14 16 6 C 16 -4 2 -4 0 6 Z" fill="${fill}" stroke="${INK}" stroke-width="${3.5 / s}" stroke-linejoin="round"/>`;
const eyesHeart = () => heart(EL, EY - 12, 0.95) + heart(ER, EY - 12, 0.95);
const star = (x, y, r = 14, fill = "url(#gold)", sw = 3.5) => {
  const pts = []; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? r * 0.48 : r; pts.push(`${(x + rr * Math.cos(a)).toFixed(1)},${(y + rr * Math.sin(a)).toFixed(1)}`); }
  return `<polygon points="${pts.join(" ")}" fill="${fill}" stroke="${INK}" stroke-width="${sw}" stroke-linejoin="round"/>`;
};
const eyesStar = () => star(EL, EY, 16) + star(ER, EY, 16);
const eyesWink = () => eyeOpen(EL) + `<path d="M${ER - 11} ${EY + 2} Q ${ER} ${EY - 9} ${ER + 11} ${EY + 2}" fill="none" stroke="${INK}" stroke-width="5.5" stroke-linecap="round"/>`;
const eyesFocus = () => [EL, ER].map((x) => `
  <ellipse cx="${x}" cy="${EY + 2}" rx="13" ry="11" fill="#fff" stroke="${INK}" stroke-width="4"/>
  <circle cx="${x}" cy="${EY + 4}" r="6.5" fill="#1b1240"/><circle cx="${x - 2}" cy="${EY + 2}" r="2.2" fill="#fff"/>
  <path d="M${x - 15} ${EY - 6} L ${x + 15} ${EY - 2}" stroke="${INK}" stroke-width="5" stroke-linecap="round" transform="${x === ER ? `scale(-1 1) translate(${-2 * x} 0)` : ""}"/>`).join("");
const brows = (kind) => kind === "sad"
  ? `<path d="M${EL - 12} ${EY - 18} L ${EL + 8} ${EY - 24}" stroke="${INK}" stroke-width="5" stroke-linecap="round"/><path d="M${ER + 12} ${EY - 18} L ${ER - 8} ${EY - 24}" stroke="${INK}" stroke-width="5" stroke-linecap="round"/>`
  : kind === "up" ? `<path d="M${EL - 10} ${EY - 24} Q ${EL} ${EY - 30} ${EL + 10} ${EY - 25}" fill="none" stroke="${INK}" stroke-width="4.5" stroke-linecap="round"/><path d="M${ER - 10} ${EY - 25} Q ${ER} ${EY - 30} ${ER + 10} ${EY - 24}" fill="none" stroke="${INK}" stroke-width="4.5" stroke-linecap="round"/>`
  : kind === "think" ? `<path d="M${EL - 10} ${EY - 22} L ${EL + 10} ${EY - 22}" stroke="${INK}" stroke-width="4.5" stroke-linecap="round"/><path d="M${ER - 10} ${EY - 26} Q ${ER} ${EY - 32} ${ER + 10} ${EY - 26}" fill="none" stroke="${INK}" stroke-width="4.5" stroke-linecap="round"/>`
  : "";
const sunglasses = () => `
  <path d="M78 100 H 178" stroke="${INK}" stroke-width="5" stroke-linecap="round"/>
  <path d="M82 100 h 40 v 8 a 16 14 0 0 1 -16 14 h -8 a 16 14 0 0 1 -16 -14 z" fill="#1b1240" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>
  <path d="M134 100 h 40 v 8 a 16 14 0 0 1 -16 14 h -8 a 16 14 0 0 1 -16 -14 z" fill="#1b1240" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>
  <path d="M90 104 l 10 0" stroke="#7fe9ff" stroke-width="4" stroke-linecap="round" opacity=".9"/><path d="M142 104 l 10 0" stroke="#7fe9ff" stroke-width="4" stroke-linecap="round" opacity=".9"/>`;

// Münder
const MY = 140;
const mouth = {
  smile: `<path d="M114 ${MY} Q 128 ${MY + 13} 142 ${MY}" fill="none" stroke="${INK}" stroke-width="5" stroke-linecap="round"/>`,
  grin: `<path d="M110 ${MY - 3} Q 128 ${MY - 1} 146 ${MY - 3} Q 144 ${MY + 19} 128 ${MY + 19} Q 112 ${MY + 19} 110 ${MY - 3} Z" fill="#5a1236" stroke="${INK}" stroke-width="4.5" stroke-linejoin="round"/>
    <path d="M118 ${MY + 13} Q 128 ${MY + 6} 138 ${MY + 13} Q 134 ${MY + 18} 128 ${MY + 18} Q 122 ${MY + 18} 118 ${MY + 13} Z" fill="#ff7a9c"/>`,
  laugh: `<path d="M104 ${MY - 6} Q 128 ${MY - 2} 152 ${MY - 6} Q 150 ${MY + 26} 128 ${MY + 26} Q 106 ${MY + 26} 104 ${MY - 6} Z" fill="#5a1236" stroke="${INK}" stroke-width="4.5" stroke-linejoin="round"/>
    <path d="M114 ${MY + 18} Q 128 ${MY + 8} 142 ${MY + 18} Q 136 ${MY + 25} 128 ${MY + 25} Q 120 ${MY + 25} 114 ${MY + 18} Z" fill="#ff7a9c"/>
    <path d="M108 ${MY - 4} Q 128 ${MY} 148 ${MY - 4} L 147 ${MY + 2} Q 128 ${MY + 5} 109 ${MY + 2} Z" fill="#fff"/>`,
  o: `<ellipse cx="128" cy="${MY + 6}" rx="9" ry="11" fill="#5a1236" stroke="${INK}" stroke-width="4.5"/>`,
  frown: `<path d="M114 ${MY + 9} Q 128 ${MY - 3} 142 ${MY + 9}" fill="none" stroke="${INK}" stroke-width="5" stroke-linecap="round"/>`,
  flat: `<path d="M118 ${MY + 4} L 138 ${MY + 2}" stroke="${INK}" stroke-width="5" stroke-linecap="round"/>`,
  side: `<path d="M120 ${MY + 5} Q 132 ${MY + 7} 140 ${MY}" fill="none" stroke="${INK}" stroke-width="5" stroke-linecap="round"/>`,
  smirk: `<path d="M112 ${MY + 2} Q 130 ${MY + 12} 146 ${MY - 4}" fill="none" stroke="${INK}" stroke-width="5" stroke-linecap="round"/>`,
  wobble: `<path d="M112 ${MY + 6} q 4 -5 8 0 t 8 0 t 8 0 t 8 0" fill="none" stroke="${INK}" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>`,
  sleep: `<ellipse cx="128" cy="${MY + 5}" rx="6" ry="4.5" fill="#5a1236" stroke="${INK}" stroke-width="3.5"/>`,
};

// Arme: Kapsel von Schulter zu Hand + runde Hand
const armPath = (sx, sy, hx, hy, cx, cy) => `
  <path d="M${sx} ${sy} Q ${cx ?? (sx + hx) / 2} ${cy ?? (sy + hy) / 2} ${hx} ${hy}" fill="none" stroke="${INK}" stroke-width="22" stroke-linecap="round"/>
  <path d="M${sx} ${sy} Q ${cx ?? (sx + hx) / 2} ${cy ?? (sy + hy) / 2} ${hx} ${hy}" fill="none" stroke="url(#nx)" stroke-width="12" stroke-linecap="round"/>`;
const hand = (x, y, r = 12) => `<circle cx="${x}" cy="${y}" r="${r}" fill="url(#nx)" stroke="${INK}" stroke-width="${W}"/>`;
const thumb = (x, y, down = false) => down
  ? `${hand(x, y, 14)}<rect x="${x - 6}" y="${y + 4}" width="12" height="22" rx="6" fill="url(#nx)" stroke="${INK}" stroke-width="4.5"/><path d="M${x - 8} ${y - 4} h 12 M${x - 8} ${y + 2} h 12" stroke="${INK}" stroke-width="3" stroke-linecap="round" opacity=".55"/>`
  : `${hand(x, y, 14)}<rect x="${x - 6}" y="${y - 26}" width="12" height="22" rx="6" fill="url(#nx)" stroke="${INK}" stroke-width="4.5"/><path d="M${x - 8} ${y + 4} h 12 M${x - 8} ${y - 2} h 12" stroke="${INK}" stroke-width="3" stroke-linecap="round" opacity=".55"/>`;

// Hinter dem Körper
const ARMS_BACK = {
  rest: armPath(76, 128, 46, 166, 54, 150) + hand(46, 166) + armPath(180, 128, 210, 166, 202, 150) + hand(210, 166),
  restL: armPath(76, 128, 46, 166, 54, 150) + hand(46, 166),
  restR: armPath(180, 128, 210, 166, 202, 150) + hand(210, 166),
  up: armPath(74, 108, 34, 60, 44, 92) + hand(34, 58) + armPath(182, 108, 222, 60, 212, 92) + hand(222, 58),
  waveR: armPath(182, 110, 222, 58, 214, 94) + hand(222, 56, 13),
  upR: armPath(182, 108, 220, 54, 212, 90),
  upL: armPath(74, 108, 36, 54, 44, 90),
};

// ------------------------------------------------------------------ Requisiten
const sparkle = (x, y, s = 1, c = "#ffd84d") => `<path transform="translate(${x} ${y}) scale(${s})" d="M0 -12 C 2 -3 3 -2 12 0 C 3 2 2 3 0 12 C -2 3 -3 2 -12 0 C -3 -2 -2 -3 0 -12 Z" fill="${c}" stroke="${INK}" stroke-width="${3 / s}" stroke-linejoin="round"/>`;
const motionLines = (x, y) => `<g stroke="${INK}" stroke-width="4" stroke-linecap="round" fill="none"><path d="M${x} ${y} q 8 -4 10 -14"/><path d="M${x + 10} ${y + 12} q 10 -2 14 -12"/></g>`;
const mug = (x, y) => `
  <path d="M${x + 30} ${y + 8} h 6 a 10 10 0 0 1 0 20 h -6" fill="none" stroke="${INK}" stroke-width="5"/>
  <path d="M${x - 2} ${y} h 34 v 30 a 12 12 0 0 1 -12 12 h -10 a 12 12 0 0 1 -12 -12 z" fill="#fff4e6" stroke="${INK}" stroke-width="${W}" stroke-linejoin="round"/>
  <path d="M${x + 2} ${y + 6} h 26" stroke="#8b5a2b" stroke-width="5" stroke-linecap="round"/>
  <path d="M${x + 6} ${y + 20} q 9 6 18 0" fill="none" stroke="#ff7eb6" stroke-width="4" stroke-linecap="round"/>
  <g fill="none" stroke="#b9a8ff" stroke-width="4" stroke-linecap="round"><path d="M${x + 8} ${y - 6} q -6 -8 0 -16 q 6 -8 0 -16"/><path d="M${x + 22} ${y - 6} q -6 -8 0 -16 q 6 -8 0 -16"/></g>`;
const moneybag = (x, y) => `
  <path d="M${x - 10} ${y - 30} q 10 8 20 0 l -4 12 h -12 z" fill="#d9a441" stroke="${INK}" stroke-width="4.5" stroke-linejoin="round"/>
  <path d="M${x - 6} ${y - 18} C ${x - 40} ${y - 6} ${x - 40} ${y + 34} ${x} ${y + 34} C ${x + 40} ${y + 34} ${x + 40} ${y - 6} ${x + 6} ${y - 18} Z" fill="#f2c75c" stroke="${INK}" stroke-width="${W}" stroke-linejoin="round"/>
  <path d="M${x - 10} ${y - 18} h 20" stroke="${INK}" stroke-width="4.5" stroke-linecap="round"/>
  <text x="${x}" y="${y + 20}" text-anchor="middle" font-family="${FONT}" font-weight="900" font-size="30" fill="${INK}">€</text>`;
const coin = (x, y, r = 10) => `<circle cx="${x}" cy="${y}" r="${r}" fill="url(#gold)" stroke="${INK}" stroke-width="3.5"/><path d="M${x - r * 0.35} ${y - r * 0.3} v ${r * 0.6}" stroke="#fff" stroke-width="2.5" stroke-linecap="round" opacity=".8"/>`;
const doc = (x, y, check = true) => `
  <g transform="rotate(-8 ${x} ${y})">
    <rect x="${x - 26}" y="${y - 32}" width="52" height="64" rx="7" fill="#fff" stroke="${INK}" stroke-width="${W}"/>
    <path d="M${x - 16} ${y - 18} h 32 M${x - 16} ${y - 8} h 32 M${x - 16} ${y + 2} h 20" stroke="#b9b3d9" stroke-width="4" stroke-linecap="round"/>
    ${check ? `<circle cx="${x + 12}" cy="${y + 18}" r="13" fill="#22c55e" stroke="${INK}" stroke-width="4"/><path d="M${x + 6} ${y + 18} l 5 5 l 8 -9" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>` : ""}
  </g>`;
const bubble = (x, y, content) => `
  <circle cx="${x - 34}" cy="${y + 34}" r="5" fill="#fff" stroke="${INK}" stroke-width="3.5"/>
  <circle cx="${x - 24}" cy="${y + 22}" r="8" fill="#fff" stroke="${INK}" stroke-width="3.5"/>
  <ellipse cx="${x}" cy="${y}" rx="30" ry="22" fill="#fff" stroke="${INK}" stroke-width="4.5"/>${content}`;
const confetti = () => {
  const cs = ["#ff4f8b", "#ffd84d", "#22d3ee", "#8b5cf6", "#22c55e", "#ff9f43"];
  const ps = [[30, 30, 20], [64, 16, -30], [196, 20, 40], [226, 36, -15], [20, 96, 60], [236, 100, -50], [48, 50, 10], [208, 70, 30], [100, 12, -20], [160, 10, 25]];
  return ps.map(([x, y, r], i) => i % 3 === 0 ? `<circle cx="${x}" cy="${y}" r="5" fill="${cs[i % 6]}" stroke="${INK}" stroke-width="2.5"/>` : `<rect x="${x - 4}" y="${y - 8}" width="8" height="16" rx="2" transform="rotate(${r} ${x} ${y})" fill="${cs[i % 6]}" stroke="${INK}" stroke-width="2.5"/>`).join("");
};
const partyHat = () => `<g transform="rotate(14 150 52)"><path d="M132 66 L 152 12 L 172 66 Z" fill="#ff4f8b" stroke="${INK}" stroke-width="${W}" stroke-linejoin="round"/><path d="M141 42 l 22 0 M137 54 l 30 0" stroke="#ffd84d" stroke-width="5"/><circle cx="152" cy="12" r="7" fill="#ffd84d" stroke="${INK}" stroke-width="4"/></g>`;
const headphones = () => `
  <path d="M60 116 C 56 44 200 44 196 116" fill="none" stroke="${INK}" stroke-width="12" stroke-linecap="round"/>
  <path d="M60 116 C 56 44 200 44 196 116" fill="none" stroke="#3b3470" stroke-width="5" stroke-linecap="round"/>
  <rect x="44" y="100" width="22" height="38" rx="10" fill="#3b3470" stroke="${INK}" stroke-width="${W}"/>
  <rect x="190" y="100" width="22" height="38" rx="10" fill="#3b3470" stroke="${INK}" stroke-width="${W}"/>
  <rect x="47" y="108" width="6" height="22" rx="3" fill="#22d3ee"/><rect x="203" y="108" width="6" height="22" rx="3" fill="#22d3ee"/>`;
const rocket = (x, y) => `
  <g transform="rotate(35 ${x} ${y})">
    <path d="M${x - 13} ${y + 38} q 13 40 26 0 z" fill="#ff7a1a" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/><path d="M${x - 7} ${y + 40} q 7 22 14 0 z" fill="#ffe27a"/>
    <path d="M${x - 16} ${y + 20} l -12 22 l 14 -4 z M${x + 16} ${y + 20} l 12 22 l -14 -4 z" fill="#ff4f8b" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>
    <path d="M${x} ${y - 46} C ${x + 26} ${y - 22} ${x + 20} ${y + 20} ${x + 14} ${y + 42} h -28 C ${x - 20} ${y + 20} ${x - 26} ${y - 22} ${x} ${y - 46} Z" fill="#f4f1ff" stroke="${INK}" stroke-width="${W}" stroke-linejoin="round"/>
    <circle cx="${x}" cy="${y - 6}" r="10" fill="#22d3ee" stroke="${INK}" stroke-width="4"/><circle cx="${x - 3}" cy="${y - 9}" r="3" fill="#fff"/>
  </g>`;
const ladybug = (x, y) => `
  <g transform="rotate(-15 ${x} ${y})">
    <path d="M${x - 6} ${y - 18} l -8 -10 M${x + 6} ${y - 18} l 8 -10" stroke="${INK}" stroke-width="3.5" stroke-linecap="round"/>
    <path d="M${x - 20} ${y - 2} l -10 -4 M${x - 20} ${y + 8} l -10 4 M${x + 20} ${y - 2} l 10 -4 M${x + 20} ${y + 8} l 10 4" stroke="${INK}" stroke-width="3.5" stroke-linecap="round"/>
    <circle cx="${x}" cy="${y - 14}" r="9" fill="#2b1d63"/>
    <ellipse cx="${x}" cy="${y + 4}" rx="22" ry="19" fill="#22c55e" stroke="${INK}" stroke-width="${W}"/>
    <path d="M${x} ${y - 14} v 36" stroke="${INK}" stroke-width="3.5"/>
    <circle cx="${x - 10}" cy="${y}" r="4" fill="${INK}"/><circle cx="${x + 10}" cy="${y + 8}" r="4" fill="${INK}"/><circle cx="${x + 8}" cy="${y - 4}" r="3" fill="${INK}"/>
  </g>`;
const checkBadge = (x, y, r = 26) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#22c55e" stroke="${INK}" stroke-width="${W}"/><path d="M${x - r * 0.45} ${y + 1} l ${r * 0.3} ${r * 0.32} l ${r * 0.58} ${r * 0.62 * -1}" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>`;
const moon = (x, y) => `<path d="M${x + 6} ${y - 20} A 20 20 0 1 0 ${x + 20} ${y + 10} A 15 15 0 1 1 ${x + 6} ${y - 20} Z" fill="#ffe27a" stroke="${INK}" stroke-width="4.5" stroke-linejoin="round"/>`;
const nightcap = () => `<path d="M70 84 C 80 30 170 20 196 70 C 200 84 212 92 222 96" fill="#6d5dfc" stroke="${INK}" stroke-width="${W}" stroke-linejoin="round" stroke-linecap="round"/>
  <path d="M66 86 Q 128 60 192 80" fill="none" stroke="#fff" stroke-width="12" stroke-linecap="round"/><path d="M66 86 Q 128 60 192 80" fill="none" stroke="${INK}" stroke-width="3" stroke-dasharray="1 0" opacity="0"/>
  <circle cx="224" cy="98" r="11" fill="#fff" stroke="${INK}" stroke-width="4.5"/>`;
const zz = (x, y) => `<g font-family="${FONT}" font-weight="900" fill="#b9a8ff" stroke="${INK}" stroke-width="3" paint-order="stroke"><text x="${x}" y="${y}" font-size="26">Z</text><text x="${x + 18}" y="${y - 20}" font-size="19">z</text><text x="${x + 32}" y="${y - 36}" font-size="14">z</text></g>`;
const sun = (x, y, r = 22) => {
  const rays = Array.from({ length: 10 }, (_, i) => { const a = (i * Math.PI) / 5; return `<path d="M${x + Math.cos(a) * (r + 6)} ${y + Math.sin(a) * (r + 6)} L ${x + Math.cos(a) * (r + 15)} ${y + Math.sin(a) * (r + 15)}" stroke="#ffb020" stroke-width="5" stroke-linecap="round"/>`; }).join("");
  return `${rays}<circle cx="${x}" cy="${y}" r="${r}" fill="url(#gold)" stroke="${INK}" stroke-width="4.5"/>`;
};
const flame = (x, y, s = 1) => `<path transform="translate(${x} ${y}) scale(${s})" d="M0 -26 C 14 -10 18 0 12 12 C 8 20 -8 20 -12 12 C -16 2 -8 -6 -4 -2 C -6 -12 -4 -18 0 -26 Z" fill="#ff7a1a" stroke="${INK}" stroke-width="${3.5 / s}" stroke-linejoin="round"/><path transform="translate(${x} ${y + 4}) scale(${s * 0.5})" d="M0 -20 C 10 -8 12 2 8 10 C 4 16 -6 16 -8 10 C -10 2 -4 -6 0 -20 Z" fill="#ffe27a"/>`;
const pauseSign = (x, y) => `<circle cx="${x}" cy="${y}" r="26" fill="#fff" stroke="${INK}" stroke-width="${W}"/><rect x="${x - 11}" y="${y - 12}" width="8" height="24" rx="3" fill="#8b5cf6"/><rect x="${x + 3}" y="${y - 12}" width="8" height="24" rx="3" fill="#8b5cf6"/>`;
const trophy = (x, y) => `
  <path d="M${x - 24} ${y - 26} h -10 a 12 14 0 0 0 14 22 M${x + 24} ${y - 26} h 10 a 12 14 0 0 1 -14 22" fill="none" stroke="${INK}" stroke-width="${W}" stroke-linecap="round"/>
  <path d="M${x - 26} ${y - 32} h 52 v 10 c 0 22 -12 34 -26 34 c -14 0 -26 -12 -26 -34 z" fill="url(#gold)" stroke="${INK}" stroke-width="${W}" stroke-linejoin="round"/>
  <path d="M${x - 6} ${y + 12} h 12 v 10 h -12 z" fill="#f5a524" stroke="${INK}" stroke-width="4"/>
  <rect x="${x - 20}" y="${y + 22}" width="40" height="12" rx="4" fill="#8b5cf6" stroke="${INK}" stroke-width="4.5"/>
  ${star(x, y - 12, 10, "#fff", 2.5)}`;
const calendar = (x, y) => `
  <rect x="${x - 26}" y="${y - 24}" width="52" height="50" rx="9" fill="#fff" stroke="${INK}" stroke-width="${W}"/>
  <path d="M${x - 26} ${y - 15} a 9 9 0 0 1 9 -9 h 34 a 9 9 0 0 1 9 9 v 7 h -52 z" fill="#ff4f8b" stroke="${INK}" stroke-width="${W}" stroke-linejoin="round"/>
  <path d="M${x - 12} ${y - 30} v 10 M${x + 12} ${y - 30} v 10" stroke="${INK}" stroke-width="5" stroke-linecap="round"/>
  <g fill="#b9b3d9"><rect x="${x - 17}" y="${y + 2}" width="8" height="7" rx="2"/><rect x="${x - 4}" y="${y + 2}" width="8" height="7" rx="2" fill="#8b5cf6"/><rect x="${x + 9}" y="${y + 2}" width="8" height="7" rx="2"/><rect x="${x - 17}" y="${y + 13}" width="8" height="7" rx="2"/><rect x="${x - 4}" y="${y + 13}" width="8" height="7" rx="2"/></g>`;
const tear = (x, y) => `<path d="M${x} ${y} q -7 10 0 14 q 7 -4 0 -14 z" fill="#7fd8ff" stroke="${INK}" stroke-width="3"/>`;
const sweat = (x, y) => `<path d="M${x} ${y} q -9 13 0 18 q 9 -5 0 -18 z" fill="#9be7ff" stroke="${INK}" stroke-width="3.5"/>`;
const tearsJoy = () => `<path d="M80 112 q -14 4 -18 18" fill="none" stroke="#7fd8ff" stroke-width="7" stroke-linecap="round"/><path d="M176 112 q 14 4 18 18" fill="none" stroke="#7fd8ff" stroke-width="7" stroke-linecap="round"/>`;
const exclaim = (x, y) => `<g stroke="${INK}" stroke-width="5" stroke-linecap="round"><path d="M${x} ${y} l -6 -14"/><path d="M${x + 12} ${y + 2} l 2 -16"/><path d="M${x + 22} ${y + 8} l 10 -12"/></g>`;

// ------------------------------------------------------------------ Beschriftung
function label(text, { y = 238, size = 34 } = {}) {
  const est = text.length * size * 0.56;
  const fit = est > 232 ? ` textLength="232" lengthAdjust="spacingAndGlyphs"` : "";
  return `<text x="128" y="${y}" text-anchor="middle" font-family="${FONT}" font-weight="900" font-size="${size}" letter-spacing=".5"
    fill="#fff" stroke="${INK}" stroke-width="9" stroke-linejoin="round" paint-order="stroke"${fit}>${text}</text>`;
}

// ------------------------------------------------------------------ Zusammensetzen
function nexi({ back = ARMS_BACK.rest, face, front = "", behind = "", above = "", text, textSize, tilt = 0, hat = "" }) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" width="256" height="256">${defs}
<g filter="url(#sticker)">
  ${behind}
  <g transform="rotate(${tilt} 128 140)">
    ${back}
    ${hat ? "" : antenna()}
    ${body()}
    ${face}
    ${hat}
    ${front}
  </g>
  ${above}
  ${text ? label(text, { size: textSize ?? 34 }) : ""}
</g>
</svg>`;
}
const F = (eyes, m, extra = "") => eyes + cheeks() + m + extra;

const STICKERS = [
  ["hallo", "Hallo", "hallo hi winken servus moin", nexi({ back: ARMS_BACK.restL + ARMS_BACK.waveR, face: F(eyesHappy(), mouth.grin), above: motionLines(228, 30), text: "Hallo!", tilt: -4 })],
  ["daumen-hoch", "Daumen hoch", "daumen hoch top gut ok like", nexi({ back: ARMS_BACK.restL, face: F(eyesWink(), mouth.smirk), front: armPath(182, 132, 210, 128, 200, 140) + thumb(212, 124), above: sparkle(226, 72, 0.9) + sparkle(36, 60, 0.6, "#22d3ee"), text: "Top!" })],
  ["feiern", "Feiern", "feiern party konfetti juhu yay", nexi({ back: ARMS_BACK.up, face: F(eyesHappy(), mouth.laugh), behind: confetti(), hat: partyHat(), text: "Juhu!" })],
  ["kaffee", "Kaffee", "kaffee coffee pause tasse", nexi({ back: ARMS_BACK.restL, face: F(eyesHappy(), mouth.smile), front: mug(180, 140) + hand(176, 168, 11), text: "Kaffee?" })],
  ["deal", "Deal!", "deal vertrag abgemacht unterschrieben", nexi({ back: ARMS_BACK.restL, face: sunglasses() + cheeks(0.5) + mouth.smirk, front: doc(196, 150) + hand(176, 166, 12), above: sparkle(36, 56, 0.8), text: "Deal!" })],
  ["bezahlt", "Rechnung bezahlt", "bezahlt rechnung geld money euro", nexi({ back: ARMS_BACK.restL, face: F(eyesStar(), mouth.grin), front: moneybag(194, 160) + hand(172, 170, 11), behind: coin(36, 64) + coin(224, 40, 12) + coin(62, 30, 8), text: "Bezahlt!" })],
  ["denken", "Denkt nach", "denken hmm überlegen frage", nexi({ back: ARMS_BACK.restL, face: eyesOpen(4, -5) + brows("think") + cheeks(0.4) + mouth.side, front: armPath(180, 134, 158, 162, 186, 166) + hand(156, 160, 12), above: bubble(208, 40, `<text x="208" y="49" text-anchor="middle" font-family="${FONT}" font-weight="900" font-size="26" fill="${INK}">?</text>`), text: "Hmm …" })],
  ["feierabend", "Feierabend", "feierabend chill wochenende relax", nexi({ back: ARMS_BACK.up, face: sunglasses() + cheeks(0.5) + mouth.grin, behind: sun(214, 50, 18), text: "Feierabend!", textSize: 32 })],
  ["danke", "Danke", "danke thanks dankeschön", nexi({ face: F(eyesHappy(), mouth.smile), front: heart(128, 160, 1.5) + hand(104, 178, 11) + hand(152, 178, 11), above: sparkle(40, 60, 0.7, "#ff7eb6") + sparkle(218, 56, 0.7), text: "Danke!" })],
  ["sorry", "Sorry", "sorry entschuldigung oops ups", nexi({ face: eyesOpen(0, 3, 0.9) + brows("sad") + cheeks(0.7) + mouth.wobble, front: hand(116, 170, 11) + hand(140, 170, 11), above: sweat(196, 70), text: "Sorry!" })],
  ["wow", "Wow", "wow krass staunen omg", nexi({ back: ARMS_BACK.up, face: eyesOpen(0, 0, 1.15) + brows("up") + cheeks(0.5) + mouth.o, above: exclaim(54, 40) + sparkle(214, 40, 0.8), text: "Wow!" })],
  ["lol", "Lol", "lol haha lachen witzig", nexi({ face: eyesSqueeze() + tearsJoy() + cheeks(0.7) + mouth.laugh, tilt: 6, above: `<g font-family="${FONT}" font-weight="900" fill="#ffd84d" stroke="${INK}" stroke-width="3" paint-order="stroke" font-size="20"><text x="22" y="64" transform="rotate(-15 22 64)">ha</text><text x="206" y="56" transform="rotate(12 206 56)">ha</text></g>`, text: "LOL" })],
  ["love", "Love", "love liebe herz mag ich", nexi({ face: F(eyesHeart(), mouth.grin), behind: heart(36, 50, 0.8) + heart(220, 36, 0.65) + heart(226, 96, 0.5), text: "Love!" })],
  ["fokus", "Fokus", "fokus konzentration arbeit deep work", nexi({ face: eyesFocus() + cheeks(0.35) + mouth.flat, hat: headphones(), text: "Fokus" })],
  ["meeting", "Meeting", "meeting termin call besprechung", nexi({ back: ARMS_BACK.restL, face: F(eyesOpen(-2, 0), mouth.smile), front: calendar(196, 150) + hand(176, 168, 11), text: "Meeting" })],
  ["launch", "Launch", "launch rakete start release go live", nexi({ back: ARMS_BACK.upL + hand(36, 52) + ARMS_BACK.restR, face: F(eyesStar(), mouth.laugh), above: rocket(204, 50), text: "Launch!" })],
  ["bug", "Bug", "bug fehler käfer problem", nexi({ face: eyesOpen(0, -6, 1.05) + brows("sad") + cheeks(0.5) + mouth.wobble, back: ARMS_BACK.up, above: ladybug(128, 40) + sweat(60, 66), text: "Bug!" })],
  ["fertig", "Fertig", "fertig erledigt done haken check", nexi({ back: ARMS_BACK.restL, face: F(eyesHappy(), mouth.grin), front: checkBadge(196, 146) + hand(174, 164, 11), text: "Fertig!" })],
  ["gute-nacht", "Gute Nacht", "gute nacht schlafen müde bett", nexi({ face: F(eyesClosed(), mouth.sleep), hat: nightcap(), behind: moon(30, 60) + star(220, 150, 8, "#ffe27a", 3), above: zz(190, 60), text: "Gute Nacht", textSize: 32 })],
  ["guten-morgen", "Guten Morgen", "guten morgen moin aufstehen", nexi({ back: ARMS_BACK.up, face: F(eyesClosed(), mouth.o), behind: sun(206, 48, 22), text: "Guten Morgen!", textSize: 30 })],
  ["hype", "Hype", "hype feuer krass let's go", nexi({ back: ARMS_BACK.up, face: F(eyesStar(), mouth.laugh), behind: flame(28, 150, 1.2) + flame(228, 150, 1.2) + flame(56, 40, 0.8) + flame(204, 36, 0.8), text: "HYPE!" })],
  ["pause", "Pause", "pause break kurz weg brb", nexi({ back: ARMS_BACK.restL, face: F(eyesWink(), mouth.smile), front: pauseSign(198, 150) + hand(176, 168, 11), text: "Pause" })],
  ["daumen-runter", "Daumen runter", "daumen runter nein nope schlecht", nexi({ back: ARMS_BACK.restL, face: eyesOpen(0, 3) + brows("sad") + cheeks(0.4) + mouth.frown, front: armPath(182, 132, 210, 150, 200, 132) + thumb(212, 150, true), text: "Nope" })],
  ["pokal", "Erfolg", "erfolg pokal sieg gewonnen trophäe", nexi({ back: armPath(78, 104, 92, 50, 70, 74) + armPath(178, 104, 164, 50, 186, 74), face: F(eyesHappy(), mouth.grin), above: trophy(128, 34) + hand(94, 46, 12) + hand(162, 46, 12) + sparkle(38, 70, 0.8) + sparkle(220, 76, 0.8), text: "Erfolg!" })],
];

fs.mkdirSync(OUT, { recursive: true });
let total = 0;
for (const [id, , , svg] of STICKERS) {
  const min = svg.replace(/\n\s*/g, " ").replace(/>\s+</g, "><").trim();
  fs.writeFileSync(path.join(OUT, `${id}.svg`), min);
  total += min.length;
}
const ts = `// Automatisch erzeugt von apps/web/scripts/gen-stickers.mjs – nicht von Hand bearbeiten.
// Eingebautes Sticker-Paket „Nexus“ mit dem Maskottchen Nexi (eigene Zeichnungen, /public/stickers/nexus/).
export type BuiltinSticker = { id: string; name: string; url: string; keywords: string };

export const NEXUS_STICKERS: BuiltinSticker[] = [
${STICKERS.map(([id, name, kw]) => `  { id: "nexus:${id}", name: ${JSON.stringify(name)}, url: "/stickers/nexus/${id}.svg", keywords: ${JSON.stringify(kw)} },`).join("\n")}
];
`;
fs.writeFileSync(CATALOG, ts);
console.log(`${STICKERS.length} Sticker, ${(total / 1024).toFixed(0)} KB → ${path.relative(process.cwd(), OUT)}`);
