// Nexus lokal: startet Datenbank (eingebettetes PostgreSQL), Sprachserver (LiveKit) und den
// Nexus-Server direkt auf diesem PC. Kein Docker, kein Internet nötig. Alle Daten liegen im
// Benutzerordner der App (…/AppData/Roaming/Nexus/local unter Windows).
const { spawn } = require("node:child_process");
const crypto = require("node:crypto");
const fs = require("node:fs");
const net = require("node:net");
const path = require("node:path");

const procs = [];
let pg = null;
let logStream = null;

function log(...a) {
  const line = `[${new Date().toISOString()}] ${a.join(" ")}\n`;
  try { logStream?.write(line); } catch {}
  if (!process.env.NEXUS_QUIET) process.stdout.write(line);
}

/** Freien TCP-Port ab `start` suchen (nur 127.0.0.1). */
function freePort(start) {
  return new Promise((resolve) => {
    const tryPort = (p) => {
      const s = net.createServer();
      s.once("error", () => tryPort(p + 1));
      s.listen(p, "127.0.0.1", () => s.close(() => resolve(p)));
    };
    tryPort(start);
  });
}

/** Geheimnisse einmalig zufällig erzeugen und nur lokal speichern (nie im Repo). */
function secrets(dir) {
  const file = path.join(dir, "secrets.json");
  try { return JSON.parse(fs.readFileSync(file, "utf8")); } catch {}
  const rnd = (n) => crypto.randomBytes(n).toString("hex");
  const s = { secretKey: rnd(32), pgPassword: rnd(16), livekitKey: "nexus" + rnd(4), livekitSecret: rnd(24) };
  fs.writeFileSync(file, JSON.stringify(s, null, 2), { mode: 0o600 });
  return s;
}

async function waitFor(url, ms, isAlive) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    if (isAlive && !isAlive()) throw new Error("Prozess wurde beendet");
    try { const r = await fetch(url, { signal: AbortSignal.timeout(2000) }); if (r.ok) return; } catch {}
    await new Promise((r) => setTimeout(r, 400));
  }
  throw new Error("Zeitüberschreitung beim Warten auf " + url);
}

function run(name, cmd, args, opts) {
  log(`starte ${name}`);
  const p = spawn(cmd, args, { ...opts, windowsHide: true, stdio: ["ignore", "pipe", "pipe"] });
  const out = (d) => { for (const l of String(d).split(/\r?\n/)) if (l.trim()) log(`[${name}] ${l}`); };
  p.stdout.on("data", out); p.stderr.on("data", out);
  p.on("exit", (code) => log(`${name} beendet (Code ${code})`));
  procs.push(p);
  return p;
}

const alive = (pid) => { try { process.kill(pid, 0); return true; } catch { return false; } };
// Nur eigene Prozesse beenden (Schutz, falls Windows die PID inzwischen neu vergeben hat)
function isOurs(pid) {
  try {
    const name = process.platform === "win32"
      ? require("node:child_process").execFileSync("tasklist", ["/FI", `PID eq ${pid}`, "/FO", "CSV", "/NH"], { encoding: "utf8", windowsHide: true })
      : fs.readFileSync(`/proc/${pid}/cmdline`, "utf8");
    return /postgres|livekit|nexus|electron|node/i.test(name);
  } catch { return false; }
}
async function killPid(pid) {
  if (!pid || pid === process.pid || !alive(pid) || !isOurs(pid)) return;
  log("beende übrig gebliebenen Prozess", pid);
  try { process.kill(pid); } catch {}
  for (let i = 0; i < 25 && alive(pid); i++) await new Promise((r) => setTimeout(r, 200));
  if (alive(pid)) { try { process.kill(pid, "SIGKILL"); } catch {} }
}
async function killLeftovers(base, dbDir) {
  const pidFile = path.join(base, "pids.json");
  try { for (const pid of JSON.parse(fs.readFileSync(pidFile, "utf8"))) await killPid(pid); } catch {}
  try { fs.unlinkSync(pidFile); } catch {}
  const pm = path.join(dbDir, "postmaster.pid");
  try {
    const pid = Number(fs.readFileSync(pm, "utf8").split(/\r?\n/)[0]);
    await killPid(pid);
    if (!alive(pid) || !isOurs(pid)) fs.unlinkSync(pm);
  } catch {}
}
function rememberPids(base) {
  try { fs.writeFileSync(path.join(base, "pids.json"), JSON.stringify(procs.map((p) => p.pid).filter(Boolean))); } catch {}
}

/**
 * Startet alles und gibt die Adresse zurück, z. B. http://127.0.0.1:3717
 * @param {{ userData: string, resources: string, onStatus?: (s: string) => void }} o
 */
async function startLocal({ userData, resources, onStatus = () => {} }) {
  const base = path.join(userData, "local");
  fs.mkdirSync(base, { recursive: true });
  logStream = fs.createWriteStream(path.join(base, "nexus.log"), { flags: "a" });
  const s = secrets(base);
  const res = path.join(resources, "local");
  if (!fs.existsSync(path.join(res, "server"))) throw new Error("Lokale Server-Dateien fehlen in " + res);

  // 1) Datenbank
  onStatus("Datenbank wird gestartet …");
  const { default: EmbeddedPostgres } = await import("embedded-postgres");
  const dbDir = path.join(base, "db");
  const fresh = !fs.existsSync(path.join(dbDir, "PG_VERSION"));
  const pgPort = await freePort(54329);
  pg = new EmbeddedPostgres({
    databaseDir: dbDir, user: "nexus", password: s.pgPassword, port: pgPort, persistent: true, autoRehydrateSymlinks: true,
    createPostgresUser: process.getuid?.() === 0,
    postgresFlags: ["-c", "listen_addresses=127.0.0.1"],
    onLog: (m) => log("[db]", String(m).trim()), onError: (m) => log("[db!]", String(m).trim()),
  });
  if (fresh) { onStatus("Datenbank wird eingerichtet (nur beim ersten Start) …"); await pg.initialise(); }
  // Reste eines abgestürzten Laufs beenden bzw. entfernen
  await killLeftovers(base, dbDir);
  await pg.start();
  if (fresh) await pg.createDatabase("nexus");
  else { try { await pg.createDatabase("nexus"); } catch {} }

  // 2) Sprachserver (optional – ohne ihn funktionieren Chat & Business-Module trotzdem)
  const lkBin = path.join(res, "livekit", process.platform === "win32" ? "livekit-server.exe" : "livekit-server");
  let livekitUrl = "";
  if (fs.existsSync(lkBin)) {
    onStatus("Sprachserver wird gestartet …");
    const lkPort = await freePort(7880);
    const rtcTcp = await freePort(lkPort + 1);
    const cfg = path.join(base, "livekit.yaml");
    fs.writeFileSync(cfg, [
      `port: ${lkPort}`,
      `bind_addresses: ["127.0.0.1"]`,
      "log_level: warn",
      "rtc:",
      `  tcp_port: ${rtcTcp}`,
      "  port_range_start: 50000",
      "  port_range_end: 50100",
      "  use_external_ip: false",
      "  node_ip: 127.0.0.1",
      "keys:",
      `  ${s.livekitKey}: ${s.livekitSecret}`,
      "",
    ].join("\n"), { mode: 0o600 });
    try { fs.chmodSync(lkBin, 0o755); } catch {}
    run("livekit", lkBin, ["--config", cfg]);
    livekitUrl = `ws://127.0.0.1:${lkPort}`;
  } else log("LiveKit nicht gefunden – Sprach-/Videoanrufe sind lokal deaktiviert.");

  // 3) Nexus-Server (läuft mit dem in Electron eingebauten Node.js)
  onStatus("Nexus wird gestartet …");
  const port = await freePort(3717);
  const url = `http://127.0.0.1:${port}`;
  const serverDir = path.join(res, "server");
  const dataDir = path.join(base, "data");
  fs.mkdirSync(dataDir, { recursive: true });
  const server = run("server", process.execPath, ["--import", "tsx", "src/index.ts"], {
    cwd: serverDir,
    env: {
      ...process.env,
      ELECTRON_RUN_AS_NODE: "1",
      NODE_ENV: "production",
      LOG_LEVEL: "warn",
      PORT: String(port),
      HOST: "127.0.0.1",
      DATABASE_URL: `postgres://nexus:${s.pgPassword}@127.0.0.1:${pgPort}/nexus`,
      DATA_DIR: dataDir,
      WEB_DIST: path.join(res, "web"),
      SECRET_KEY: s.secretKey,
      PUBLIC_URL: url,
      LIVEKIT_URL: livekitUrl || "ws://127.0.0.1:1",
      LIVEKIT_API_KEY: s.livekitKey,
      LIVEKIT_API_SECRET: s.livekitSecret,
      NEXUS_LOCAL: "1",
    },
  });
  let serverUp = true, exitCode = null;
  server.on("exit", (code) => { serverUp = false; exitCode = code; });
  rememberPids(base);
  try { await waitFor(url + "/api/health", 90_000, () => serverUp); }
  catch (e) { throw new Error(serverUp ? e.message : `Der Nexus-Server wurde beendet (Code ${exitCode}).`); }
  log("Nexus lokal bereit unter", url);
  return url;
}

/** Letzte Zeilen des Protokolls (für die Fehlermeldung in der App). */
function logTail(userData, n = 12) {
  try {
    const lines = fs.readFileSync(path.join(userData, "local", "nexus.log"), "utf8").split(/\r?\n/).filter((l) => l.trim() && !l.includes("[db] ") );
    return lines.slice(-n).map((l) => l.replace(/^\[[^\]]+\] /, "")).join("\n");
  } catch { return ""; }
}

async function stopLocal() {
  for (const p of procs.splice(0)) { try { p.kill(); } catch {} }
  if (pg) { try { await pg.stop(); } catch {} pg = null; }
  try { logStream?.end(); } catch {}
}

module.exports = { startLocal, stopLocal, logTail };
