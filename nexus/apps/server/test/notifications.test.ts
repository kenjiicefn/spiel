import { describe, expect, it } from "vitest";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  categoryOf, cleanLink, decideDelivery, defaultPrefs, digestDue, digestText, inQuietHours, isHHMM, localParts, normalizePrefs, pushPayload, describeLink, CATEGORIES,
} from "../src/lib/notifyLogic.js";
import { encryptPayload, generateVapid, vapidAuthHeader, validateSubscription } from "../src/lib/notifyPush.js";

const b64u = (b: Buffer) => b.toString("base64url");
const fromB64u = (s: string) => Buffer.from(s, "base64url");

describe("Kategorien", () => {
  it("ordnet Typen den Filtern zu", () => {
    expect(categoryOf("mention")).toBe("mentions");
    expect(categoryOf("assignment")).toBe("assignments");
    expect(categoryOf("due")).toBe("due");
    expect(categoryOf("invoice")).toBe("due");
    expect(categoryOf("reminder")).toBe("due");
    expect(categoryOf("invite")).toBe("commitments");
    expect(categoryOf("rsvp")).toBe("commitments");
    expect(categoryOf("approval")).toBe("approvals");
    expect(categoryOf("digest")).toBe("system");
    expect(categoryOf("irgendwas")).toBe("system");
    expect(CATEGORIES).toHaveLength(6);
  });
});

describe("Einstellungen", () => {
  it("füllt Lücken mit Standardwerten und bereinigt Müll", () => {
    const p = normalizePrefs({ types: { mention: { push: false }, due: { inApp: false } }, dnd: { enabled: true, from: "25:00", to: "07:30", days: [1, 1, 9, "x", 5] }, tz: "Kein/Ort" });
    expect(p.types.mention).toEqual({ inApp: true, push: false, sound: true });
    expect(p.types.due.inApp).toBe(false);
    expect(p.dnd).toEqual({ enabled: true, from: "22:00", to: "07:30", days: [1, 5] });
    expect(p.tz).toBe("Europe/Berlin");
    expect(normalizePrefs(null)).toEqual(defaultPrefs());
    expect(normalizePrefs("quatsch")).toEqual(defaultPrefs());
  });
  it("prüft Uhrzeiten", () => {
    expect(isHHMM("07:05")).toBe(true);
    expect(isHHMM("7:05")).toBe(false);
    expect(isHHMM("24:00")).toBe(false);
  });
});

describe("Ruhezeiten", () => {
  const dnd = (o: object = {}) => ({ enabled: true, from: "22:00", to: "07:00", days: [] as number[], ...o });
  const at = (iso: string) => new Date(iso); // Berlin im Winter: UTC+1
  it("erkennt Fenster über Mitternacht", () => {
    expect(inQuietHours(dnd(), at("2026-01-14T22:30:00+01:00"), "Europe/Berlin")).toBe(true);
    expect(inQuietHours(dnd(), at("2026-01-15T06:59:00+01:00"), "Europe/Berlin")).toBe(true);
    expect(inQuietHours(dnd(), at("2026-01-15T07:00:00+01:00"), "Europe/Berlin")).toBe(false);
    expect(inQuietHours(dnd(), at("2026-01-15T12:00:00+01:00"), "Europe/Berlin")).toBe(false);
  });
  it("Fenster am gleichen Tag und deaktiviert", () => {
    expect(inQuietHours(dnd({ from: "12:00", to: "13:00" }), at("2026-01-15T12:30:00+01:00"), "Europe/Berlin")).toBe(true);
    expect(inQuietHours(dnd({ enabled: false }), at("2026-01-15T23:00:00+01:00"), "Europe/Berlin")).toBe(false);
    expect(inQuietHours(dnd({ from: "08:00", to: "08:00" }), at("2026-01-15T15:00:00+01:00"), "Europe/Berlin")).toBe(true);
  });
  it("Wochentage: Nacht nach Samstag gehört noch zum Samstag", () => {
    const sat = dnd({ days: [6] });
    expect(inQuietHours(sat, at("2026-01-17T23:00:00+01:00"), "Europe/Berlin")).toBe(true);  // Samstag 23:00
    expect(inQuietHours(sat, at("2026-01-18T03:00:00+01:00"), "Europe/Berlin")).toBe(true);  // Sonntag 03:00 (Fenster vom Samstag)
    expect(inQuietHours(sat, at("2026-01-18T23:00:00+01:00"), "Europe/Berlin")).toBe(false); // Sonntag 23:00
    expect(inQuietHours(sat, at("2026-01-16T23:00:00+01:00"), "Europe/Berlin")).toBe(false); // Freitag
  });
  it("rechnet in der Zeitzone der Person", () => {
    expect(localParts(at("2026-01-15T22:30:00Z"), "Europe/Berlin").minutes).toBe(23 * 60 + 30);
    expect(localParts(at("2026-01-15T22:30:00Z"), "America/New_York").minutes).toBe(17 * 60 + 30);
  });
});

describe("Zustellung", () => {
  const now = new Date("2026-01-15T12:00:00+01:00");
  it("Standard: alles an", () => {
    expect(decideDelivery(defaultPrefs(), "mention", now, null)).toEqual({ inApp: true, push: true, sound: true, silentReason: null });
  });
  it("Typ abgeschaltet: nichts gespeichert", () => {
    const p = defaultPrefs(); p.types.due.inApp = false;
    expect(decideDelivery(p, "due", now, null).inApp).toBe(false);
  });
  it("Push/Ton je Typ", () => {
    const p = defaultPrefs(); p.types.assignment = { inApp: true, push: false, sound: false };
    expect(decideDelivery(p, "assignment", now, null)).toEqual({ inApp: true, push: false, sound: false, silentReason: null });
  });
  it("Ruhezeit und Fokus unterdrücken Push und Ton, nicht den Posteingang", () => {
    const p = defaultPrefs(); p.dnd.enabled = true;
    expect(decideDelivery(p, "mention", new Date("2026-01-15T23:00:00+01:00"), null)).toEqual({ inApp: true, push: false, sound: false, silentReason: "dnd" });
    const f = new Date(now.getTime() + 60_000);
    expect(decideDelivery(defaultPrefs(), "due", now, f).silentReason).toBe("focus");
    expect(decideDelivery(defaultPrefs(), "due", now, new Date(now.getTime() - 1)).silentReason).toBeNull(); // Fokus abgelaufen
  });
  it("Fokus kann Erwähnungen durchlassen", () => {
    const p = defaultPrefs(); p.focus.allowMentions = true;
    const f = new Date(now.getTime() + 60_000);
    expect(decideDelivery(p, "mention", now, f).push).toBe(true);
    expect(decideDelivery(p, "due", now, f).push).toBe(false);
  });
});

describe("Inhalte", () => {
  it("Links behalten nur bekannte Felder", () => {
    expect(cleanLink({ guildId: "g1", hub: "tasks", taskId: "t1", evil: "x", channelId: 5 })).toEqual({ guildId: "g1", hub: "tasks", taskId: "t1" });
    expect(cleanLink(null)).toEqual({});
    expect(describeLink({ taskId: "t1" })).toBe("Aufgabe t1");
  });
  it("Push enthält nur Titel und Typ, gekürzt", () => {
    const p = pushPayload({ id: "n1", type: "mention", title: "x".repeat(300) });
    expect(Object.keys(p).sort()).toEqual(["id", "tag", "title", "type"]);
    expect(p.title.length).toBe(80);
  });
  it("Tageszusammenfassung", () => {
    expect(digestText({ unread: {}, dueToday: 0, overdue: 0 })).toBeNull();
    const d = digestText({ unread: { mentions: 2, approvals: 1 }, dueToday: 3, overdue: 1 })!;
    expect(d.body).toBe("1 überfällige Aufgabe · 3 heute fällig · 2 Erwähnungen · 1 Freigaben");
  });
  it("Zusammenfassung ist einmal pro Tag und erst ab der Uhrzeit fällig", () => {
    const p = defaultPrefs(); p.digest = { enabled: true, time: "08:00" };
    expect(digestDue(p, new Date("2026-01-15T07:59:00+01:00"), null)).toBe(false);
    expect(digestDue(p, new Date("2026-01-15T08:00:00+01:00"), null)).toBe(true);
    expect(digestDue(p, new Date("2026-01-15T09:00:00+01:00"), "2026-01-15")).toBe(false);
    expect(digestDue(p, new Date("2026-01-16T09:00:00+01:00"), "2026-01-15")).toBe(true);
    p.digest.enabled = false;
    expect(digestDue(p, new Date("2026-01-16T09:00:00+01:00"), null)).toBe(false);
  });
});

describe("Web-Push-Verschlüsselung (RFC 8291)", () => {
  it("entspricht dem Testvektor aus dem RFC", () => {
    const as = crypto.createECDH("prime256v1");
    as.setPrivateKey(fromB64u("yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw"));
    const out = encryptPayload(Buffer.from("When I grow up, I want to be a watermelon"),
      fromB64u("BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4"), fromB64u("BTBZMqHH6r4Tts7J_aSIgg"),
      { salt: fromB64u("DGv6ra1nlYgDCS1FRnbzlw"), asKeys: as });
    expect(b64u(out)).toBe("DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN");
  });
  it("lässt sich vom Empfänger entschlüsseln", () => {
    const ua = crypto.createECDH("prime256v1"); ua.generateKeys();
    const auth = crypto.randomBytes(16);
    const msg = encryptPayload(Buffer.from('{"title":"Hallo ä"}'), ua.getPublicKey(), auth);
    const salt = msg.subarray(0, 16), idlen = msg[20], asPub = msg.subarray(21, 21 + idlen), body = msg.subarray(21 + idlen);
    const shared = ua.computeSecret(asPub);
    const ikm = Buffer.from(crypto.hkdfSync("sha256", shared, auth, Buffer.concat([Buffer.from("WebPush: info\0"), ua.getPublicKey(), asPub]), 32));
    const cek = Buffer.from(crypto.hkdfSync("sha256", ikm, salt, Buffer.from("Content-Encoding: aes128gcm\0"), 16));
    const nonce = Buffer.from(crypto.hkdfSync("sha256", ikm, salt, Buffer.from("Content-Encoding: nonce\0"), 12));
    const d = crypto.createDecipheriv("aes-128-gcm", cek, nonce);
    d.setAuthTag(body.subarray(body.length - 16));
    const plain = Buffer.concat([d.update(body.subarray(0, body.length - 16)), d.final()]);
    expect(plain.at(-1)).toBe(2);
    expect(plain.subarray(0, -1).toString("utf8")).toBe('{"title":"Hallo ä"}');
  });
  it("lehnt kaputte Schlüssel ab", () => {
    expect(() => encryptPayload(Buffer.from("x"), Buffer.alloc(10), Buffer.alloc(16))).toThrow();
    expect(() => encryptPayload(Buffer.from("x"), Buffer.concat([Buffer.from([4]), Buffer.alloc(64)]), Buffer.alloc(5))).toThrow();
  });
});

describe("VAPID", () => {
  it("signiert gültige ES256-Token mit passender Audience", () => {
    const k = generateVapid();
    const h = vapidAuthHeader("https://fcm.googleapis.com/fcm/send/abc", k, 1_800_000_000_000);
    const m = h.match(/^vapid t=([\w-]+)\.([\w-]+)\.([\w-]+), k=([\w-]+)$/)!;
    expect(m).toBeTruthy();
    expect(m[4]).toBe(k.publicKey);
    expect(fromB64u(k.publicKey)).toHaveLength(65);
    const claims = JSON.parse(fromB64u(m[2]).toString());
    expect(claims.aud).toBe("https://fcm.googleapis.com");
    expect(claims.exp).toBe(1_800_000_000 + 12 * 3600);
    const pub = crypto.createPublicKey({ key: { kty: "EC", crv: "P-256", x: b64u(fromB64u(k.publicKey).subarray(1, 33)), y: b64u(fromB64u(k.publicKey).subarray(33)) }, format: "jwk" });
    expect(crypto.verify("sha256", Buffer.from(`${m[1]}.${m[2]}`), { key: pub, dsaEncoding: "ieee-p1363" }, fromB64u(m[3]))).toBe(true);
  });
  it("speichert den Schlüssel verschlüsselt außerhalb des Repos und lädt ihn wieder", async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "nx-vapid-"));
    const { config } = await import("../src/lib/config.js");
    const old = config.dataDir; config.dataDir = dir;
    const m = await import("../src/lib/notifyPush.js");
    m._resetVapidCache();
    const a = m.getVapid();
    const raw = fs.readFileSync(path.join(dir, "vapid.enc"), "utf8");
    expect(raw).not.toContain(a.privateJwk.d);
    expect(raw).not.toContain(a.publicKey);
    expect(fs.statSync(path.join(dir, "vapid.enc")).mode & 0o077).toBe(0);
    m._resetVapidCache();
    expect(m.getVapid().publicKey).toBe(a.publicKey);
    config.dataDir = old; m._resetVapidCache();
    fs.rmSync(dir, { recursive: true, force: true });
  });
});

describe("Abo-Prüfung", () => {
  const ua = crypto.createECDH("prime256v1"); ua.generateKeys();
  const keys = { p256dh: b64u(ua.getPublicKey()), auth: b64u(crypto.randomBytes(16)) };
  it("akzeptiert gültige Abos", () => {
    expect(validateSubscription({ endpoint: "https://fcm.googleapis.com/fcm/send/abc", keys }).endpoint).toContain("fcm");
  });
  it("blockiert interne Ziele und kaputte Schlüssel", () => {
    expect(() => validateSubscription({ endpoint: "http://127.0.0.1:8080/x", keys })).toThrow();
    expect(() => validateSubscription({ endpoint: "https://localhost/x", keys })).toThrow();
    expect(() => validateSubscription({ endpoint: "https://10.0.0.5/x", keys })).toThrow();
    expect(() => validateSubscription({ endpoint: "file:///etc/passwd", keys })).toThrow();
    expect(() => validateSubscription({ endpoint: "https://fcm.googleapis.com/x", keys: { p256dh: "AAAA", auth: keys.auth } })).toThrow();
    expect(() => validateSubscription({ endpoint: "", keys })).toThrow();
  });
});
