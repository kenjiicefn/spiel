// Packt alles, was "Nexus lokal" braucht, nach apps/desktop/local/:
//   local/server   – Nexus-Server mit Produktions-Abhängigkeiten (flaches node_modules)
//   local/web      – gebaute Web-App
//   local/livekit  – LiveKit-Sprachserver für das Zielsystem
// Aufruf: node scripts/prepare-local.mjs [--platform win32|linux|darwin] [--skip-web]
import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const LIVEKIT_VERSION = "1.14.0";
const here = path.dirname(fileURLToPath(import.meta.url));
const desktop = path.resolve(here, "..");
const root = path.resolve(desktop, "../..");
const out = path.join(desktop, "local");
const arg = (n) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : undefined; };
const platform = arg("--platform") ?? process.platform;
const sh = (cmd, cwd = root) => { console.log("$", cmd); execSync(cmd, { cwd, stdio: "inherit" }); };

fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });

// 1) Web-App
if (!process.argv.includes("--skip-web")) sh("pnpm --filter @nexus/web build");
fs.cpSync(path.join(root, "apps/web/dist"), path.join(out, "web"), { recursive: true });

// 2) Server (flach, ohne Symlinks – so kann electron-builder ihn sauber einpacken)
sh(`pnpm --filter @nexus/server --config.node-linker=hoisted deploy --prod --legacy "${path.join(out, "server")}"`);
for (const junk of ["test", "node_modules/.bin", "tsconfig.json"]) fs.rmSync(path.join(out, "server", junk), { recursive: true, force: true });

// 3) LiveKit
const lk = { win32: `livekit_${LIVEKIT_VERSION}_windows_amd64.zip`, linux: `livekit_${LIVEKIT_VERSION}_linux_amd64.tar.gz`, darwin: `livekit_${LIVEKIT_VERSION}_darwin_arm64.tar.gz` }[platform];
if (lk) {
  const dir = path.join(out, "livekit");
  fs.mkdirSync(dir, { recursive: true });
  const url = `https://github.com/livekit/livekit/releases/download/v${LIVEKIT_VERSION}/${lk}`;
  console.log("Lade", url);
  const res = await fetch(url);
  if (!res.ok) throw new Error(`LiveKit-Download fehlgeschlagen: HTTP ${res.status}`);
  const file = path.join(dir, lk);
  fs.writeFileSync(file, Buffer.from(await res.arrayBuffer()));
  // Windows 10+ bringt bsdtar mit, das auch .zip entpackt
  sh(`tar -xf "${lk}"`, dir);
  fs.rmSync(file);
  for (const f of fs.readdirSync(dir)) if (!/^livekit-server(\.exe)?$/.test(f)) fs.rmSync(path.join(dir, f), { recursive: true, force: true });
  if (!fs.readdirSync(dir).length) throw new Error("livekit-server nicht im Archiv gefunden");
}

console.log("Fertig:", out);
