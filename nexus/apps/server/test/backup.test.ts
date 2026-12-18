import { describe, it, expect } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";
import { ZipWriter, ZipReader, ZipFormatError, sinkFromWritable, crc32, safeEntryName } from "../src/modules/backup/zip.js";
import { buildSchema, planScope, insertOrder, exportSelect, usersSelect, isSecretCol, isExcludedTable, importOverrides } from "../src/modules/backup/schema.js";
import { remapString, remapValue } from "../src/modules/backup/import.js";
import { scrubJson, scrubLine, entriesChecksum } from "../src/modules/backup/export.js";
import { nextRun, backupFileName, backupFileRe } from "../src/modules/backup/service.js";

const tmp = () => path.join(fs.mkdtempSync(path.join(os.tmpdir(), "nx-zip-")), "t.nexus");
async function write(file: string, fill: (z: ZipWriter) => Promise<void>, opts: { forceZip64?: boolean } = {}) {
  const z = new ZipWriter(sinkFromWritable(fs.createWriteStream(file)), opts); await fill(z); await z.finish();
}

describe("ZIP-Schreiber/-Leser ohne Zusatzpaket", () => {
  it("Rundreise mit mehreren Einträgen, Prüfsummen und Umlauten im Namen", async () => {
    const f = tmp(); const big = crypto.randomBytes(3_000_000); const text = "zeile\n".repeat(200_000);
    let r1: any, r2: any;
    await write(f, async (z) => { r1 = await z.addBuffer("tables/a.ndjson", text); r2 = await z.addBuffer("files/größe-ü.bin", big, { level: 0 }); await z.addBuffer("leer", ""); });
    const rd = await ZipReader.open(f);
    expect([...rd.entries.keys()].sort()).toEqual(["files/größe-ü.bin", "leer", "tables/a.ndjson"]);
    expect((await rd.readAll("files/größe-ü.bin", 1e8)).equals(big)).toBe(true);
    expect((await rd.readAll("tables/a.ndjson", 1e8)).toString()).toBe(text);
    expect((await rd.readAll("leer")).length).toBe(0);
    expect(r1.sha256).toBe(crypto.createHash("sha256").update(text).digest("hex")); expect(r2.crc32).toBe(crc32(big));
    expect(r1.compressedSize).toBeLessThan(r1.size / 10);
    let n = 0; for await (const l of rd.lines("tables/a.ndjson")) { n++; expect(l).toBe("zeile"); } expect(n).toBe(200_000);
    await rd.close();
  });
  it("ZIP64-Verzeichnis wird gelesen (erzwungen)", async () => {
    const f = tmp(); await write(f, async (z) => { await z.addBuffer("x/y.txt", "hallo"); await z.addBuffer("z.txt", "welt"); }, { forceZip64: true });
    const rd = await ZipReader.open(f); expect((await rd.readAll("x/y.txt")).toString()).toBe("hallo"); expect(rd.entries.size).toBe(2); await rd.close();
  });
  it("erkennt beschädigte Daten (CRC) und abgeschnittene Dateien", async () => {
    const f = tmp(); await write(f, async (z) => { await z.addBuffer("a.bin", crypto.randomBytes(5000), { level: 0 }); });
    const buf = fs.readFileSync(f); const bad = Buffer.from(buf); bad[200] ^= 0xff; const g = tmp(); fs.writeFileSync(g, bad);
    const rd = await ZipReader.open(g); await expect(rd.readAll("a.bin")).rejects.toThrow(ZipFormatError); await rd.close();
    const t = tmp(); fs.writeFileSync(t, buf.subarray(0, buf.length - 30)); await expect(ZipReader.open(t)).rejects.toThrow();
    const junk = tmp(); fs.writeFileSync(junk, "kein zip, nur text ".repeat(50)); await expect(ZipReader.open(junk)).rejects.toThrow(ZipFormatError);
  });
  it("lehnt unsichere Namen ab (Zip-Slip) und Doppelte", async () => {
    for (const n of ["../x", "/abs", "a/../b", "a\\b", "", "a//b", "x\u0000y"]) expect(safeEntryName(n)).toBe(false);
    expect(safeEntryName("tables/messages.ndjson")).toBe(true);
    const f = tmp(); await expect(write(f, async (z) => { await z.addBuffer("../evil", "x"); })).rejects.toThrow();
    await expect(write(tmp(), async (z) => { await z.addBuffer("a", "1"); await z.addBuffer("a", "2"); })).rejects.toThrow(/Doppelt/);
  });
  it("ZIP-Bombe: Eintrag größer als deklariert wird abgebrochen", async () => {
    const f = tmp(); await write(f, async (z) => { await z.addBuffer("b.txt", "a".repeat(100_000)); });
    const buf = fs.readFileSync(f); // usize im Zentralverzeichnis auf 10 setzen
    const idx = buf.lastIndexOf(Buffer.from([0x50, 0x4b, 0x01, 0x02])); buf.writeUInt32LE(10, idx + 24);
    const g = tmp(); fs.writeFileSync(g, buf); const rd = await ZipReader.open(g); await expect(rd.readAll("b.txt")).rejects.toThrow(/größer/); await rd.close();
  });
  it("Python-zipfile kann die Datei lesen (Kompatibilität)", async () => {
    const { spawnSync } = await import("node:child_process");
    const py = spawnSync("python3", ["-c", "print(1)"]); if (py.status !== 0) return;
    for (const z64 of [false, true]) {
      const f = tmp(); await write(f, async (z) => { await z.addBuffer("a.txt", "hallo"); await z.addBuffer("b/c.bin", crypto.randomBytes(70000), { level: 0 }); }, { forceZip64: z64 });
      const r = spawnSync("python3", ["-I", "-c", "import zipfile,sys;z=zipfile.ZipFile(sys.argv[1]);assert z.testzip() is None;print(sorted(z.namelist()), z.read('a.txt'))", f]);
      expect(r.stderr.toString()).toBe(""); expect(r.stdout.toString()).toContain("b'hallo'");
    }
  });
});

const T = (name: string, cols: [string, string, Partial<{ nn: boolean; def: boolean; ser: boolean; gen: boolean }>?][], pk: string[], fks: { cols: string[]; ref: string; refcols?: string[] }[] = []) =>
  ({ name, cols: cols.map(([c, u, o]) => ({ tbl: name, col: c, udt: u, not_null: !!o?.nn, has_def: !!o?.def, generated: !!o?.gen, serial: !!o?.ser })), pk, fks });
function mk(defs: ReturnType<typeof T>[]) {
  return buildSchema(defs.flatMap((d) => d.cols), defs.flatMap((d) => [{ tbl: d.name, kind: "p", ref: null, cols: d.pk, refcols: null }, ...d.fks.map((f) => ({ tbl: d.name, kind: "f", ref: f.ref, cols: f.cols, refcols: f.refcols ?? ["id"] }))]));
}
describe("Schema-Planung", () => {
  const schema = mk([
    T("guilds", [["id", "text", { nn: true }], ["owner_id", "text"]], ["id"]),
    T("users", [["id", "text", { nn: true }], ["password_hash", "text"]], ["id"]),
    T("channels", [["id", "text", { nn: true }], ["guild_id", "text"], ["parent_id", "text"]], ["id"], [{ cols: ["guild_id"], ref: "guilds" }, { cols: ["parent_id"], ref: "channels" }]),
    T("messages", [["id", "text", { nn: true }], ["channel_id", "text", { nn: true }], ["author_id", "text"], ["tsv", "tsvector", { gen: true }], ["size", "int8"]], ["id"], [{ cols: ["channel_id"], ref: "channels" }, { cols: ["author_id"], ref: "users" }]),
    T("reactions", [["message_id", "text", { nn: true }], ["user_id", "text", { nn: true }]], ["message_id", "user_id"], [{ cols: ["message_id"], ref: "messages" }, { cols: ["user_id"], ref: "users" }]),
    T("sessions", [["token", "text"], ["user_id", "text"]], ["token"], [{ cols: ["user_id"], ref: "users" }]),
    T("tokens_global", [["id", "text"]], ["id"]),
    T("automations", [["id", "text"], ["guild_id", "text"], ["token", "text", { nn: true }], ["enabled", "bool"]], ["id"], [{ cols: ["guild_id"], ref: "guilds" }]),
    T("backup_settings", [["guild_id", "text"]], ["guild_id"], [{ cols: ["guild_id"], ref: "guilds" }]),
    T("a", [["id", "text"], ["b_id", "text"]], ["id"], [{ cols: ["b_id"], ref: "b" }]),
    T("b", [["id", "text"], ["a_id", "text"], ["guild_id", "text"]], ["id"], [{ cols: ["a_id"], ref: "a" }, { cols: ["guild_id"], ref: "guilds" }]),
  ]);
  const plan = planScope(schema);
  it("erkennt Server-Tabellen per guild_id und per Fremdschlüsselkette", () => {
    expect([...plan.tables.keys()]).toEqual(expect.arrayContaining(["guilds", "channels", "messages", "reactions", "automations", "a", "b"]));
    expect(plan.tables.get("messages")!.scope).toContain("channels");
    expect(plan.tables.get("reactions")!.scope).toContain("messages");
  });
  it("schließt persönliche/flüchtige/eigene Tabellen aus", () => {
    for (const t of ["users", "sessions", "backup_settings"]) expect(plan.tables.has(t)).toBe(false);
    expect(plan.unscoped).toContain("tokens_global");
    expect(isExcludedTable("backup_runs")).toBe(true);
  });
  it("lässt Geheimnisse und generierte Spalten aus dem Export-SELECT", () => {
    const a = plan.tables.get("automations")!; expect(a.redacted).toEqual(["token"]); expect(exportSelect(a)).toContain("ARRAY['token']");
    const m = plan.tables.get("messages")!; expect(exportSelect(m)).toContain("'tsv'"); expect(exportSelect(m)).toContain(`'size', t."size"::text`);
    expect(usersSelect(plan)).toContain("author_id");
  });
  it("Geheimnis-Namen", () => {
    for (const c of ["token", "password_hash", "totp_secret", "token_enc", "webhook_token", "ip_hash", "secrets", "api_key"]) expect(isSecretCol(c)).toBe(true);
    for (const c of ["input_tokens", "storage_key", "title", "content", "tag_badge", "iban"]) expect(isSecretCol(c)).toBe(false);
  });
  it("Einfüge-Reihenfolge: Eltern zuerst, Zyklen und Selbstbezüge aufgeschoben", () => {
    const o = insertOrder(schema, ["messages", "channels", "guilds", "reactions", "a", "b"]);
    expect(o.order.indexOf("guilds")).toBeLessThan(o.order.indexOf("channels")); expect(o.order.indexOf("channels")).toBeLessThan(o.order.indexOf("messages"));
    expect(o.order.indexOf("messages")).toBeLessThan(o.order.indexOf("reactions"));
    expect(o.deferred.get("channels")).toEqual(new Set(["parent_id"]));
    expect(o.deferred.size).toBeGreaterThanOrEqual(2); expect(o.problems).toEqual([]);
  });
  it("Automationen werden beim Import ausgeschaltet", () => {
    expect(importOverrides(schema.get("automations")!)).toMatchObject({ enabled: false });
  });
});

describe("ID-Neuvergabe", () => {
  const map = new Map([["0mxq7m0x6000qbcfyc", "NEWGUILDID0000000x"], ["0mxq7m0va000lo8r5q", "NEWUSERID00000000y"]]);
  it("ersetzt ganze Werte und eingebettete IDs, lässt Fremdes unberührt", () => {
    expect(remapString("0mxq7m0x6000qbcfyc", map)).toBe("NEWGUILDID0000000x");
    expect(remapString("/api/files/0mxq7m0va000lo8r5q/x.png", map)).toBe("/api/files/NEWUSERID00000000y/x.png");
    expect(remapString("Hallo <@0mxq7m0va000lo8r5q>!", map)).toBe("Hallo <@NEWUSERID00000000y>!");
    expect(remapString("0mxq7m0va000lo8r5qq", map)).toBe("0mxq7m0va000lo8r5qq"); // länger → keine ID
    expect(remapString("verantwortungsvoll", map)).toBe("verantwortungsvoll");
  });
  it("arbeitet rekursiv in JSON inkl. Schlüsseln", () => {
    expect(remapValue({ a: ["0mxq7m0x6000qbcfyc", 3, null], "0mxq7m0va000lo8r5q": { n: true } }, map)).toEqual({ a: ["NEWGUILDID0000000x", 3, null], NEWUSERID00000000y: { n: true } });
  });
});

describe("Geheimnisse aus JSON entfernen", () => {
  it("entfernt geheime Schlüssel tief", () => {
    expect(scrubJson({ a: 1, apiKey: "x", nested: { password: "p", ok: [{ token: "t", v: 2 }] }, client_secret: "s" })).toEqual({ a: 1, nested: { ok: [{ v: 2 }] } });
  });
  it("scrubLine lässt harmlose Zeilen byte-identisch", () => {
    const l = JSON.stringify({ id: "x", title: "Hallo" }); expect(scrubLine(l)).toBe(l);
    expect(JSON.parse(scrubLine(JSON.stringify({ id: "x", config: { apiKey: "geheim" } })))).toEqual({ id: "x", config: {} });
  });
  it("Prüfsumme über Einträge ist reihenfolgeunabhängig und manipulationsempfindlich", () => {
    const a = [{ name: "a", size: 1, sha256: "x" }, { name: "b", size: 2, sha256: "y" }];
    expect(entriesChecksum(a)).toBe(entriesChecksum([...a].reverse()));
    expect(entriesChecksum(a)).not.toBe(entriesChecksum([a[0], { ...a[1], sha256: "z" }]));
  });
});

describe("Zeitplan", () => {
  it("täglich: heute noch, sonst morgen", () => {
    const from = new Date(2026, 11, 16, 2, 30); expect(nextRun(from, { frequency: "daily", hour: 3, weekday: 1 })).toEqual(new Date(2026, 11, 16, 3, 0));
    const late = new Date(2026, 11, 16, 3, 0, 1); expect(nextRun(late, { frequency: "daily", hour: 3, weekday: 1 })).toEqual(new Date(2026, 11, 17, 3, 0));
  });
  it("wöchentlich: nächster passender Wochentag (Mo=1)", () => {
    const wed = new Date(2026, 11, 16, 10, 0); const r = nextRun(wed, { frequency: "weekly", hour: 4, weekday: 1 });
    expect(r.getDay()).toBe(1); expect(r > wed).toBe(true); expect(r.getTime() - wed.getTime()).toBeLessThanOrEqual(7 * 864e5);
    const sameDay = new Date(2026, 11, 14, 1, 0); expect(nextRun(sameDay, { frequency: "weekly", hour: 4, weekday: 1 })).toEqual(new Date(2026, 11, 14, 4, 0));
  });
  it("Dateinamen passen zum Muster und nur zur eigenen Gilde", () => {
    const n = backupFileName("abc123", "auto"); expect(backupFileRe("abc123").test(n)).toBe(true); expect(backupFileRe("other").test(n)).toBe(false);
    expect(backupFileRe("abc123").test("../etc/passwd")).toBe(false); expect(backupFileRe("abc123").test(n.replace(".nexus", ".zip"))).toBe(false);
  });
});
