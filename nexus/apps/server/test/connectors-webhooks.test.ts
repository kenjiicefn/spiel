import { describe, expect, it } from "vitest";
import { PROVIDERS } from "../src/modules/integrations/providers.js";
import { verifySignature, signHeaders, verifyPathToken } from "../src/modules/integrations/signatures.js";
import { sampleEvent } from "../src/modules/integrations/format.js";

// Prüft für JEDEN Anbieter mit Webhook-Eingang: gültige Signatur wird akzeptiert, manipulierter Inhalt, falsches/leeres Secret und fehlende Header werden abgelehnt.
const withHooks = PROVIDERS.filter((p) => p.webhook);
describe("Webhook-Eingang: Signaturen aller Anbieter", () => {
  it("es gibt viele Webhook-Anbieter", () => expect(withHooks.length).toBeGreaterThan(30));
  for (const p of withHooks) {
    const w = p.webhook!;
    it(`${p.name}: Signatur gültig/ungültig`, () => {
      const kind = w.signature;
      const s = sampleEvent(p.id, kind);
      const raw = JSON.stringify(s.body);
      const secret = "geheim-" + p.id;
      if (kind === "path") {
        expect(verifyPathToken(secret, secret).ok).toBe(true);
        expect(verifyPathToken("falsch", secret).ok).toBe(false);
        expect(verifyPathToken(undefined, secret).ok).toBe(false);
        return;
      }
      const hdr = (sec: string, body = raw) => ({ "content-type": "application/json", ...(w.event?.header ? { [w.event.header.toLowerCase()]: s.type } : {}), ...signHeaders(kind, body, sec, s.type, w.spec) });
      expect(verifySignature(kind, Buffer.from(raw), hdr(secret), secret, undefined, w.spec).ok, "gültig").toBe(true);
      // Token-Verfahren (GitLab, Telegram, Cloudflare) senden nur ein geteiltes Geheimnis im Header – der Inhalt selbst ist dort nicht signiert
      if (w.spec?.scheme !== "token") expect(verifySignature(kind, Buffer.from(raw + " "), hdr(secret), secret, undefined, w.spec).ok, "manipulierter Inhalt").toBe(false);
      expect(verifySignature(kind, Buffer.from(raw), hdr("anderes-secret"), secret, undefined, w.spec).ok, "falsches Secret").toBe(false);
      expect(verifySignature(kind, Buffer.from(raw), hdr(secret), "", undefined, w.spec).ok, "leeres Secret").toBe(false);
      expect(verifySignature(kind, Buffer.from(raw), { "content-type": "application/json" }, secret, undefined, w.spec).ok, "ohne Signatur-Header").toBe(false);
    });
  }
});
