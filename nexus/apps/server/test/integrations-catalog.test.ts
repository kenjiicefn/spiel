import { describe, expect, it } from "vitest";
import crypto from "node:crypto";
import { PROVIDERS, CATEGORIES, providerById, publicProvider, monogram, type OAuth2Auth } from "../src/modules/integrations/providers.js";
import { formatEvent, sampleEvent, renderLine, renderTemplate } from "../src/modules/integrations/format.js";
import { verifySignature, signHeaders, eventTypeOf, verifyStandard, verifyPathToken } from "../src/modules/integrations/signatures.js";
import { buildAuthorizeUrl } from "../src/modules/integrations/oauthCore.js";
import { defaultActions, parseMultipart } from "../src/modules/integrations/hooks.js";

describe("Katalog: Umfang und Pflichtfelder", () => {
  it("mindestens 150 Dienste mit eindeutigen IDs", () => {
    expect(PROVIDERS.length).toBeGreaterThanOrEqual(150);
    expect(new Set(PROVIDERS.map((p) => p.id)).size).toBe(PROVIDERS.length);
    expect(new Set(PROVIDERS.map((p) => p.name.toLowerCase())).size).toBe(PROVIDERS.length);
  });
  it("jede Kategorie ist gültig und hat mindestens 4 Einträge", () => {
    for (const p of PROVIDERS) expect(CATEGORIES, p.id).toContain(p.category);
    for (const c of CATEGORIES) expect(PROVIDERS.filter((p) => p.category === c).length, c).toBeGreaterThanOrEqual(4);
  });
  it("jeder Eintrag hat gültige Felder", () => {
    for (const p of PROVIDERS) {
      expect(p.id, p.id).toMatch(/^[a-z0-9][a-z0-9-]*$/);
      expect(p.name.trim().length, p.id).toBeGreaterThan(0);
      expect(p.color, p.id).toMatch(/^#[0-9a-f]{6}$/i);
      expect(p.description.length, p.id).toBeGreaterThan(20);
      expect(p.description.length, p.id).toBeLessThan(160);
      expect(p.docsUrl, p.id).toMatch(/^https:\/\/[^\s]+$/);
      expect(p.setup.length, p.id).toBeGreaterThanOrEqual(2);
      expect(p.setup.length, p.id).toBeLessThanOrEqual(7);
      for (const s of p.setup) expect(s.trim().length, p.id).toBeGreaterThan(5);
      expect(p.capabilities.length, p.id).toBeGreaterThan(0);
      expect(monogram(p).length, p.id).toBeLessThanOrEqual(3);
      if (p.auth.type === "oauth2") {
        expect(p.auth.authorizeUrl, p.id).toMatch(/^https:\/\//);
        expect(p.auth.tokenUrl, p.id).toMatch(/^https:\/\//);
        expect(Array.isArray(p.auth.scopes), p.id).toBe(true);
        const params = Object.fromEntries((p.auth.urlParams ?? []).map((u) => [u.key, u.default ?? "beispiel.de"]));
        const url = new URL(buildAuthorizeUrl(p.auth, { clientId: "c", clientSecret: "s", params }, { redirectUri: "https://n/cb", state: "st" }));
        expect(url.protocol, p.id).toBe("https:");
      }
      if (p.auth.type === "apikey") {
        expect(p.auth.fields.length, p.id).toBeGreaterThan(0);
        expect(p.auth.fields.some((f) => f.secret), p.id).toBe(true);
        expect(new Set(p.auth.fields.map((f) => f.key)).size, p.id).toBe(p.auth.fields.length);
        if (p.auth.test) {
          expect(p.auth.test.url, p.id).toMatch(/^https:\/\//);
          const keys = new Set(p.auth.fields.map((f) => f.key));
          for (const m of JSON.stringify(p.auth.test).matchAll(/\{(\w+)\}/g)) expect(keys.has(m[1]), `${p.id}: {${m[1]}}`).toBe(true);
        }
      }
      if (p.webhook) {
        const w = p.webhook;
        expect(new Set(w.events.map((e) => e.type)).size, p.id).toBe(w.events.length);
        if (["hmac", "timestamped", "token"].includes(w.signature)) expect(w.spec?.scheme, p.id).toBe(w.signature);
        if (w.signature === "path") expect(w.secretFrom, p.id).toBe("nexus");
        if (w.events.some((e) => e.markPaid) && !["stripe"].includes(w.signature)) expect(w.payment, p.id).toBeTruthy();
      }
    }
  });
  it("Beliebte Dienste und Kernanbieter sind vorhanden", () => {
    expect(PROVIDERS.filter((p) => p.popular).length).toBeGreaterThanOrEqual(15);
    for (const id of ["stripe", "paypal", "mollie", "shopify", "woocommerce", "shopware", "etsy", "dhl", "sendcloud", "instagram", "tiktok", "whatsapp", "mailchimp", "brevo", "hubspot", "pipedrive", "asana", "jira", "dropbox", "calcom", "zoom", "zendesk", "typeform", "plausible", "gitlab", "openai", "deepl", "docusign", "personio", "datev", "lexoffice", "sevdesk"])
      expect(providerById.has(id), id).toBe(true);
  });
  it("öffentliche Sicht enthält Monogramm und keine Testkonfiguration", () => {
    for (const p of PROVIDERS) {
      const pub: any = publicProvider(p);
      expect(pub.test).toBeUndefined();
      expect(pub.mono.length).toBeGreaterThan(0);
      if (pub.webhook) expect(pub.webhook.verifyLabel).toBeTruthy();
    }
    expect(monogram({ name: "Google Drive" })).toBe("GD");
    expect(monogram({ name: "Stripe" })).toBe("S");
  });
});

describe("Webhook-Formatierer", () => {
  it("jeder Webhook-Anbieter liefert Text für sein Beispiel", () => {
    for (const p of PROVIDERS.filter((x) => x.webhook)) {
      const s = sampleEvent(p.id, p.webhook!.signature);
      const f = formatEvent(p.webhook!.signature, p.id, p.name, s.type, s.body);
      expect(f.message.trim().length, p.id).toBeGreaterThan(5);
      expect(f.summary.trim().length, p.id).toBeGreaterThan(0);
      expect(f.message, p.id).not.toMatch(/\{[\w.,[\]$]+(\|[^}]*)?\}/);
      expect(f.message, p.id).not.toContain("undefined");
      if (p.webhook!.sample) {
        const ev = p.webhook!.events.find((e) => e.type === s.type);
        if (p.webhook!.events.length) expect(ev, `${p.id}: Beispiel-Typ ${s.type} ist kein deklariertes Ereignis`).toBeTruthy();
      }
    }
  });
  it("jede Ereignis-Vorlage ergibt eine Kopfzeile (auch mit leerem Body)", () => {
    for (const p of PROVIDERS) for (const e of p.webhook?.events ?? []) {
      if (!e.msg) continue;
      const r = renderTemplate(e, {});
      expect(r.message.length, `${p.id}/${e.type}`).toBeGreaterThan(2);
      expect(r.summary.length, `${p.id}/${e.type}`).toBeGreaterThan(0);
    }
  });
  it("Ereignistyp-Erkennung passt zum Beispiel", () => {
    for (const p of PROVIDERS.filter((x) => x.webhook?.sample && x.webhook.event && !x.webhook.event.header)) {
      expect(eventTypeOf(p.webhook!.signature, {}, p.webhook!.sample!.body, p.webhook!.event), p.id).toBe(p.webhook!.sample!.type);
    }
  });
  it("Vorlagen: Filter, Alternativen und Entfallen leerer Zeilen", () => {
    const body = { a: { total: 14900, cur: "eur" }, price: "9.90", when: 1_765_000_000, list: [{ n: "x" }, { n: "y" }], url: "https://ex.com/a", txt: "Hi *du*", st: "delivered" };
    expect(renderLine("{a.total|money:a.cur}", body).text).toMatch(/149,00\s€/);
    expect(renderLine("{price|major:EUR}", body).text).toMatch(/9,90\s€/);
    expect(renderLine("{missing,txt}", body).text).toBe("Hi \\*du\\*");
    expect(renderLine("{list|join:n}", body).text).toBe("x, y");
    expect(renderLine("{list|count}", body).text).toBe("2");
    expect(renderLine("{url|link:Öffnen}", body).text).toBe("[Öffnen](https://ex.com/a)");
    expect(renderLine("{st|de}", body).text).toBe("zugestellt");
    expect(renderLine("{nope}", body).missing).toBe(true);
    const r = renderTemplate({ type: "t", label: "L", msg: ["🛒 **Bestellung {id}** · {a.total|money:a.cur}", "Kunde: {kunde}", "Zeit: {when|date}"] }, body);
    expect(r.message.split("\n")).toHaveLength(2);
    expect(r.message).not.toContain("Kunde");
    expect(r.summary).toMatch(/^Bestellung/);
  });
  it("PayPal / Paddle / Lemon Squeezy liefern Zahlungsdaten für „Rechnung bezahlt“", () => {
    for (const id of ["paypal", "paddle", "lemonsqueezy"]) {
      const p = providerById.get(id)!;
      const s = sampleEvent(id, p.webhook!.signature);
      const f = formatEvent(p.webhook!.signature, id, p.name, s.type, s.body);
      expect(f.payment, id).toBeTruthy();
      expect(f.payment!.invoiceNumber, id).toBe("TEST-0001");
      expect(f.payment!.amountCents, id).toBeGreaterThan(0);
    }
    expect(defaultActions("paypal").events!["PAYMENT.CAPTURE.COMPLETED"]).toEqual({ post: true, markPaid: true });
  });
});

describe("Signaturverfahren aus der Registry", () => {
  it("signHeaders → verifySignature für jeden Anbieter mit Webhook", () => {
    for (const p of PROVIDERS.filter((x) => x.webhook && x.webhook.signature !== "path")) {
      const w = p.webhook!;
      const secret = w.signature === "standard" ? "whsec_" + Buffer.from("geheim-geheim").toString("base64") : "geheim";
      const raw = JSON.stringify(sampleEvent(p.id, w.signature).body);
      const headers = signHeaders(w.signature, raw, secret, "x", w.spec);
      expect(verifySignature(w.signature, Buffer.from(raw), headers, secret, undefined, w.spec).ok, p.id).toBe(true);
      expect(verifySignature(w.signature, Buffer.from(raw + " "), headers, secret, undefined, w.spec).ok && w.signature !== "token", p.id).toBe(false);
      expect(verifySignature(w.signature, Buffer.from(raw), headers, "anders", undefined, w.spec).ok, p.id).toBe(false);
    }
  });
  it("Pfad-Schlüssel", () => {
    expect(verifyPathToken("abc", "abc").ok).toBe(true);
    expect(verifyPathToken(undefined, "abc").ok).toBe(false);
    expect(verifyPathToken("abd", "abc").ok).toBe(false);
    expect(verifySignature("path", Buffer.from("{}"), {}, "abc", undefined, undefined, "abc").ok).toBe(true);
  });
  it("Standard Webhooks entspricht der Spezifikation (Beispielvektor)", () => {
    // Testvektor aus github.com/standard-webhooks/standard-webhooks
    const secret = "whsec_MfKQ9r8GKYqrTwjUPD8ILPZIo2LaLaSw";
    const id = "msg_p5jXN8AQM9LWM0D4loKWxJek", ts = "1614265330";
    const raw = Buffer.from('{"test": 2432232314}');
    const sig = "v1,g0hM9SsE+OTPJTGt/tmIKtSyZlE3uFJELVlNIOLJ1OE=";
    expect(verifyStandard(raw, { "webhook-id": id, "webhook-timestamp": ts, "webhook-signature": sig }, secret, Number(ts)).ok).toBe(true);
    expect(verifyStandard(raw, { "webhook-id": id, "webhook-timestamp": ts, "webhook-signature": sig }, secret, Number(ts) + 600).ok).toBe(false);
  });
  it("Paddle-Format ts=…;h1=… und Zendesk (Zeitstempel + Body, base64)", () => {
    const paddle = providerById.get("paddle")!.webhook!;
    const raw = '{"a":1}', t = Math.floor(Date.now() / 1000);
    const h1 = crypto.createHmac("sha256", "pdl").update(`${t}:${raw}`).digest("hex");
    expect(verifySignature("timestamped", Buffer.from(raw), { "paddle-signature": `ts=${t};h1=${h1}` }, "pdl", undefined, paddle.spec).ok).toBe(true);
    const zd = providerById.get("zendesk")!.webhook!;
    const zsig = crypto.createHmac("sha256", "zs").update(`2026-01-01T00:00:00Z${raw}`).digest("base64");
    expect(verifySignature("hmac", Buffer.from(raw), { "x-zendesk-webhook-signature": zsig, "x-zendesk-webhook-signature-timestamp": "2026-01-01T00:00:00Z" }, "zs", undefined, zd.spec).ok).toBe(true);
  });
  it("GitLab-Token und Ereignis aus Header", () => {
    const gl = providerById.get("gitlab")!.webhook!;
    expect(verifySignature("token", Buffer.from("{}"), { "x-gitlab-token": "tok" }, "tok", undefined, gl.spec).ok).toBe(true);
    expect(eventTypeOf("token", { "x-gitlab-event": "Push Hook" }, {}, gl.event)).toBe("Push Hook");
  });
  it("multipart/form-data (Jotform)", () => {
    const b = "XyZ";
    const text = `--${b}\r\nContent-Disposition: form-data; name="formTitle"\r\n\r\nAnmeldung\r\n--${b}\r\nContent-Disposition: form-data; name="pretty"\r\n\r\nName:Mia\r\n--${b}--\r\n`;
    expect(parseMultipart(text, `multipart/form-data; boundary=${b}`)).toEqual({ formTitle: "Anmeldung", pretty: "Name:Mia" });
  });
  it("OAuth-Platzhalter mit Standardwerten (GitLab-Host, Zoho-Rechenzentrum)", () => {
    const gl = providerById.get("gitlab")!.auth as OAuth2Auth;
    expect(buildAuthorizeUrl(gl, { clientId: "c", clientSecret: "s", params: { host: "gitlab.com" } }, { redirectUri: "https://x/cb", state: "s" })).toMatch(/^https:\/\/gitlab\.com\/oauth\/authorize\?/);
    const z = providerById.get("zoho-crm")!.auth as OAuth2Auth;
    expect(buildAuthorizeUrl(z, { clientId: "c", clientSecret: "s", params: { dc: "eu" } }, { redirectUri: "https://x/cb", state: "s" })).toMatch(/^https:\/\/accounts\.zoho\.eu\//);
  });
});
