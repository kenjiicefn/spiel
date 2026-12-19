import { describe, expect, it, beforeAll, afterAll } from "vitest";
import http from "node:http";
import crypto from "node:crypto";
import type { AddressInfo } from "node:net";
import {
  verifyStripe, signStripe, verifyBase64Hmac, signBase64, verifyGithub, signGithub, verifyGeneric, signGeneric, verifySignature, signHeaders, eventTypeOf,
} from "../src/modules/integrations/signatures.js";
import {
  pkcePair, pkceChallenge, newState, buildAuthorizeUrl, exchangeCode, refreshTokens, ensureFreshToken, needsRefresh, parseTokenResponse, fillUrl, resolveSpec, getPath,
} from "../src/modules/integrations/oauthCore.js";
import { PROVIDERS, providerById, publicProvider, type OAuth2Auth } from "../src/modules/integrations/providers.js";
import { formatEvent, money, sampleEvent, summarizeJson } from "../src/modules/integrations/format.js";
import { extractHashtags, topHashtags, countChars } from "../src/modules/integrations/social.js";
import { mapCurrentlyPlaying } from "../src/modules/integrations/spotify.js";

const raw = Buffer.from(JSON.stringify({ id: "evt_1", type: "invoice.paid", data: { object: { amount_paid: 1999 } } }));
const SECRET = "whsec_test_secret";

describe("Signaturen", () => {
  it("Stripe: gültig, falsches Secret, manipulierter Body, Zeitstempel-Toleranz", () => {
    const t = 1_700_000_000;
    const header = signStripe(raw, SECRET, t);
    expect(verifyStripe(raw, header, SECRET, 300, t + 10)).toEqual({ ok: true });
    expect(verifyStripe(raw, header, "anders", 300, t).ok).toBe(false);
    expect(verifyStripe(Buffer.from(raw.toString() + " "), header, SECRET, 300, t).ok).toBe(false);
    const old = verifyStripe(raw, header, SECRET, 300, t + 301);
    expect(old.ok).toBe(false);
    expect((old as any).reason).toMatch(/Toleranz/);
    expect(verifyStripe(raw, undefined, SECRET).ok).toBe(false);
    expect(verifyStripe(raw, "v1=abc", SECRET).ok).toBe(false);
  });
  it("Stripe: mehrere v1-Signaturen (Secret-Rotation) werden akzeptiert", () => {
    const t = 1_700_000_000;
    const good = signStripe(raw, SECRET, t).split(",")[1];
    expect(verifyStripe(raw, `t=${t},v1=${"0".repeat(64)},${good},v0=xyz`, SECRET, 300, t).ok).toBe(true);
  });
  it("Stripe: entspricht der dokumentierten Konstruktion", () => {
    const t = 1_712_345_678;
    const expected = crypto.createHmac("sha256", SECRET).update(`${t}.${raw.toString()}`).digest("hex");
    expect(signStripe(raw, SECRET, t)).toBe(`t=${t},v1=${expected}`);
  });
  it("Shopify/WooCommerce: base64-HMAC", () => {
    const sig = signBase64(raw, "shpss_x");
    expect(sig).toBe(crypto.createHmac("sha256", "shpss_x").update(raw).digest("base64"));
    expect(verifyBase64Hmac(raw, sig, "shpss_x", "X").ok).toBe(true);
    expect(verifyBase64Hmac(raw, sig, "falsch", "X").ok).toBe(false);
    expect(verifySignature("shopify", raw, { "x-shopify-hmac-sha256": sig }, "shpss_x").ok).toBe(true);
    expect(verifySignature("woocommerce", raw, { "x-wc-webhook-signature": sig }, "shpss_x").ok).toBe(true);
    expect(verifySignature("shopify", raw, {}, "shpss_x").ok).toBe(false);
  });
  it("GitHub: sha256=hex", () => {
    const sig = signGithub(raw, "gh");
    expect(sig.startsWith("sha256=")).toBe(true);
    expect(verifyGithub(raw, sig, "gh").ok).toBe(true);
    expect(verifyGithub(raw, sig.replace("sha256=", "sha1="), "gh").ok).toBe(false);
    expect(verifyGithub(raw, sig, "nope").ok).toBe(false);
  });
  it("Generisch: X-Nexus-Signature hex, mit/ohne Präfix, Groß-/Kleinschreibung", () => {
    const sig = signGeneric(raw, "s");
    expect(verifyGeneric(raw, sig, "s").ok).toBe(true);
    expect(verifyGeneric(raw, `sha256=${sig.toUpperCase()}`, "s").ok).toBe(true);
    expect(verifyGeneric(raw, sig.slice(0, -1) + "0", "s").ok).toBe(sig.endsWith("0"));
    expect(verifyGeneric(raw, "", "s").ok).toBe(false);
  });
  it("ohne Secret wird immer abgelehnt", () => {
    expect(verifySignature("generic", raw, { "x-nexus-signature": signGeneric(raw, "") }, "").ok).toBe(false);
  });
  it("signHeaders erzeugt prüfbare Header für jeden Typ", () => {
    for (const k of ["stripe", "shopify", "woocommerce", "github", "generic"] as const) {
      const body = JSON.stringify({ type: "x.y", hello: k });
      const headers = signHeaders(k, body, "geheim", "x.y");
      expect(verifySignature(k, Buffer.from(body), headers, "geheim").ok).toBe(true);
      expect(eventTypeOf(k, headers, JSON.parse(body))).toBe("x.y");
    }
  });
});

describe("OAuth2: State & PKCE", () => {
  it("PKCE S256 nach RFC 7636 (Testvektor)", () => {
    expect(pkceChallenge("dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk")).toBe("E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM");
    const p = pkcePair();
    expect(p.verifier.length).toBeGreaterThanOrEqual(43);
    expect(p.verifier.length).toBeLessThanOrEqual(128);
    expect(pkceChallenge(p.verifier)).toBe(p.challenge);
  });
  it("State ist zufällig und lang genug", () => {
    const a = newState(), b = newState();
    expect(a).not.toBe(b);
    expect(a.length).toBeGreaterThanOrEqual(40);
  });
  it("Autorisierungs-URL enthält alle Parameter", () => {
    const spec = providerById.get("spotify")!.auth as OAuth2Auth;
    const url = new URL(buildAuthorizeUrl(spec, { clientId: "cid", clientSecret: "s" }, { redirectUri: "https://n.example/api/integrations/oauth/callback", state: "st", codeChallenge: "ch" }));
    expect(url.origin + url.pathname).toBe("https://accounts.spotify.com/authorize");
    expect(url.searchParams.get("client_id")).toBe("cid");
    expect(url.searchParams.get("response_type")).toBe("code");
    expect(url.searchParams.get("state")).toBe("st");
    expect(url.searchParams.get("code_challenge")).toBe("ch");
    expect(url.searchParams.get("code_challenge_method")).toBe("S256");
    expect(url.searchParams.get("scope")).toBe("user-read-currently-playing user-read-playback-state");
  });
  it("Platzhalter (Shopify-Shop) werden ersetzt und gegen Host-Injektion geprüft", () => {
    const spec = providerById.get("shopify")!.auth as OAuth2Auth;
    const url = buildAuthorizeUrl(spec, { clientId: "c", clientSecret: "s", params: { shop: "demo.myshopify.com" } }, { redirectUri: "https://x/cb", state: "s" });
    expect(url.startsWith("https://demo.myshopify.com/admin/oauth/authorize?")).toBe(true);
    expect(new URL(url).searchParams.get("scope")).toBe("read_orders,read_products,read_customers");
    expect(() => fillUrl("https://{shop}/x", { shop: "evil.com/@x" })).toThrow();
    expect(() => fillUrl("https://{shop}/x", {})).toThrow(/fehlt/);
  });
  it("TikTok nutzt client_key", () => {
    const url = new URL(buildAuthorizeUrl(providerById.get("tiktok")!.auth as OAuth2Auth, { clientId: "ck", clientSecret: "s" }, { redirectUri: "https://x/cb", state: "s" }));
    expect(url.searchParams.get("client_key")).toBe("ck");
  });
  it("Eigener OAuth2-Dienst wird aufgelöst", () => {
    const spec = resolveSpec(providerById.get("oauth2")!, { clientId: "c", clientSecret: "s", custom: { authorizeUrl: "http://a/auth", tokenUrl: "http://a/token", scopes: "read, write" } });
    expect(spec.scopes).toEqual(["read", "write"]);
    expect(spec.pkce).toBe(true);
  });
  it("Token-Antworten: JSON, Formular, Fehler", () => {
    const t = parseTokenResponse('{"access_token":"a","refresh_token":"r","expires_in":3600,"scope":"x y"}', "application/json", 0);
    expect(t).toMatchObject({ access_token: "a", refresh_token: "r", scope: "x y", expires_at: new Date(3600_000).toISOString() });
    expect(parseTokenResponse("access_token=gho_1&scope=repo&token_type=bearer", "application/x-www-form-urlencoded").access_token).toBe("gho_1");
    expect(() => parseTokenResponse('{"error":"invalid_grant","error_description":"abgelaufen"}', "application/json")).toThrow(/invalid_grant: abgelaufen/);
    expect(() => parseTokenResponse('{"ok":false,"error":"bad_code"}', "application/json")).toThrow(/bad_code/);
    expect(getPath({ a: [{ b: 1 }] }, "a.0.b")).toBe(1);
  });
  it("needsRefresh mit Puffer", () => {
    const now = 1_000_000;
    expect(needsRefresh(null, now)).toBe(false);
    expect(needsRefresh(new Date(now + 60_000), now)).toBe(true);
    expect(needsRefresh(new Date(now + 600_000), now)).toBe(false);
  });
});

describe("OAuth2 gegen Mock-Server", () => {
  let server: http.Server; let base = "";
  const calls: { auth?: string; body: Record<string, string>; ct?: string }[] = [];
  let counter = 0;
  beforeAll(async () => {
    server = http.createServer((req, res) => {
      let data = "";
      req.on("data", (c) => (data += c));
      req.on("end", () => {
        const body = req.headers["content-type"]?.includes("json") ? JSON.parse(data || "{}") : Object.fromEntries(new URLSearchParams(data));
        calls.push({ auth: req.headers.authorization, body, ct: req.headers["content-type"] });
        const clientOk = body.client_id === "cid" && body.client_secret === "csecret" || req.headers.authorization === "Basic " + Buffer.from("cid:csecret").toString("base64");
        res.setHeader("content-type", "application/json");
        if (!clientOk) { res.statusCode = 401; return res.end(JSON.stringify({ error: "invalid_client" })); }
        if (body.grant_type === "authorization_code") {
          if (body.code !== "good-code") { res.statusCode = 400; return res.end(JSON.stringify({ error: "invalid_grant", error_description: "Code ungültig" })); }
          return res.end(JSON.stringify({ access_token: "at-1", refresh_token: "rt-1", expires_in: 3600, token_type: "Bearer", scope: "read" }));
        }
        if (body.grant_type === "refresh_token") {
          if (body.refresh_token !== "rt-1") { res.statusCode = 400; return res.end(JSON.stringify({ error: "invalid_grant" })); }
          counter++;
          // bewusst ohne neuen refresh_token (wie Google)
          return setTimeout(() => res.end(JSON.stringify({ access_token: `at-refreshed-${counter}`, expires_in: 3600 })), 30);
        }
        res.statusCode = 400; res.end(JSON.stringify({ error: "unsupported_grant_type" }));
      });
    });
    await new Promise<void>((r) => server.listen(0, "127.0.0.1", () => r()));
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });
  afterAll(() => new Promise<void>((r) => server.close(() => r())));

  const spec = (o: Partial<OAuth2Auth> = {}): OAuth2Auth => ({ type: "oauth2", authorizeUrl: `${base}/auth`, tokenUrl: `${base}/token`, scopes: ["read"], pkce: true, ...o });
  const app = { clientId: "cid", clientSecret: "csecret" };

  it("tauscht Code gegen Token (Formular, Secret im Body, mit PKCE-Verifier)", async () => {
    const pk = pkcePair();
    const t = await exchangeCode(spec(), app, { code: "good-code", redirectUri: "http://x/cb", codeVerifier: pk.verifier });
    expect(t.access_token).toBe("at-1");
    expect(t.refresh_token).toBe("rt-1");
    expect(new Date(t.expires_at!).getTime()).toBeGreaterThan(Date.now() + 3500_000);
    const last = calls.at(-1)!;
    expect(last.ct).toContain("x-www-form-urlencoded");
    expect(last.body).toMatchObject({ grant_type: "authorization_code", code: "good-code", redirect_uri: "http://x/cb", code_verifier: pk.verifier });
  });
  it("Basic-Auth + JSON-Body (Notion-Stil)", async () => {
    await exchangeCode(spec({ tokenAuth: "basic", tokenFormat: "json" }), app, { code: "good-code", redirectUri: "http://x/cb" });
    const last = calls.at(-1)!;
    expect(last.auth).toBe("Basic " + Buffer.from("cid:csecret").toString("base64"));
    expect(last.ct).toContain("json");
    expect(last.body.client_secret).toBeUndefined();
  });
  it("meldet Fehler des Anbieters verständlich", async () => {
    await expect(exchangeCode(spec(), app, { code: "bad", redirectUri: "http://x/cb" })).rejects.toThrow(/400.*Code ungültig/);
    await expect(exchangeCode(spec(), { clientId: "cid", clientSecret: "x" }, { code: "good-code", redirectUri: "http://x/cb" })).rejects.toThrow(/401/);
  });
  it("erneuert Token und behält den alten Refresh-Token", async () => {
    const t = await refreshTokens(spec(), app, "rt-1");
    expect(t.access_token).toMatch(/^at-refreshed-/);
    expect(t.refresh_token).toBe("rt-1");
  });
  it("ensureFreshToken: gültig → keine Anfrage; abgelaufen → genau eine Erneuerung bei parallelen Aufrufen", async () => {
    const before = calls.length;
    const saved: any[] = [];
    const common = { key: "conn-1", spec: spec(), app, tokens: { access_token: "old", refresh_token: "rt-1" }, save: async (t: any) => { saved.push(t); } };
    expect(await ensureFreshToken({ ...common, expiresAt: new Date(Date.now() + 3600_000) })).toBe("old");
    expect(calls.length).toBe(before);
    const [a, b] = await Promise.all([ensureFreshToken({ ...common, expiresAt: new Date(Date.now() - 1000) }), ensureFreshToken({ ...common, expiresAt: new Date(Date.now() - 1000) })]);
    expect(a).toBe(b);
    expect(a).toMatch(/^at-refreshed-/);
    expect(calls.length).toBe(before + 1);
    expect(saved).toHaveLength(1);
    expect(saved[0].refresh_token).toBe("rt-1");
  });
  it("ohne Refresh-Token: klare Fehlermeldung", async () => {
    await expect(ensureFreshToken({ key: "c2", spec: spec(), app, tokens: { access_token: "x" }, expiresAt: new Date(0), save: async () => {} })).rejects.toThrow(/neu verbinden/);
  });
});

describe("Registry", () => {
  it("enthält alle geforderten Anbieter mit Pflichtfeldern", () => {
    const need = ["stripe", "paypal", "shopify", "woocommerce", "spotify", "tiktok", "meta", "youtube", "x", "linkedin", "pinterest", "google", "microsoft", "notion", "slack", "github", "zapier", "make", "n8n", "mailchimp", "calendly", "lexoffice", "sevdesk", "webhook", "mcp", "anthropic"];
    for (const id of need) expect(providerById.has(id), id).toBe(true);
    for (const p of PROVIDERS) {
      expect(p.setup.length, p.id).toBeGreaterThan(0);
      expect(p.docsUrl.startsWith("https://"), p.id).toBe(true);
      expect(/^#[0-9a-f]{6}$/i.test(p.color), p.id).toBe(true);
      if (p.auth.type === "oauth2") { expect(p.auth.authorizeUrl.startsWith("https://")).toBe(true); expect(p.auth.tokenUrl.startsWith("https://")).toBe(true); }
    }
    expect(new Set(PROVIDERS.map((p) => p.id)).size).toBe(PROVIDERS.length);
    expect(providerById.get("spotify")!.scope).toBe("user");
  });
  it("öffentliche Sicht enthält keine Testkonfiguration", () => {
    const pub: any = publicProvider(providerById.get("stripe")!);
    expect(pub.test).toBeUndefined();
    expect(JSON.stringify(pub)).not.toContain("api.stripe.com/v1/balance");
  });
});

describe("Formatierung", () => {
  it("Stripe-Zahlung mit Rechnungsnummer", () => {
    const s = sampleEvent("stripe", "stripe");
    const f = formatEvent("stripe", "stripe", "Stripe", s.type, s.body);
    expect(f.message).toContain("💶 **Zahlung eingegangen**");
    expect(f.message).toContain("149,00");
    expect(f.payment).toEqual({ amountCents: 14900, currency: "eur", invoiceNumber: "TEST-0001" });
  });
  it("Shopify-Bestellung", () => {
    const s = sampleEvent("shopify", "shopify");
    const f = formatEvent("shopify", "shopify", "Shop", s.type, s.body);
    expect(f.message).toContain("🛒 **Neue Bestellung #1001**");
    expect(f.message).toContain("1× Hoodie (M)");
    expect(f.message).toContain("89,90");
  });
  it("Generisch: Titel, Text und Felder; Markdown wird entschärft", () => {
    const f = formatEvent("generic", "webhook", "Mein Hook", "lead.new", { title: "Neuer Lead", text: "Hallo", firma: "ACME *fett*", meta: { a: 1 } });
    expect(f.message).toContain("📨 **Neuer Lead**");
    expect(f.message).toContain("> Hallo");
    expect(f.message).toContain("ACME \\*fett\\*");
    expect(summarizeJson(Object.fromEntries(Array.from({ length: 20 }, (_, i) => [`k${i}`, i])))).toHaveLength(13);
  });
  it("Geld", () => {
    expect(money(123456, "eur")).toMatch(/1\.234,56\s€/);
    expect(money(500, "jpy")).toMatch(/500/);
  });
});

describe("Social-Planer-Logik", () => {
  it("Hashtags", () => {
    expect(extractHashtags("Neu! #Sommer #sommer #Kaffee2026 und a#b, #ü")).toEqual(["sommer", "kaffee2026"]);
    expect(topHashtags(["#aa #bb", "#aa", "#cc #aa #bb"], 2)).toEqual([{ tag: "aa", count: 3 }, { tag: "bb", count: 2 }]);
  });
  it("Zeichenzählung (Emoji als 1, X-Links als 23)", () => {
    expect(countChars("👍🏽ab", "instagram")).toBe(3);
    expect(countChars("Schau: https://example.com/ein/sehr/langer/pfad/der/laenger/ist", "x")).toBe(7 + 23);
  });
});

describe("Spotify", () => {
  it("bildet currently-playing ab", () => {
    const np = mapCurrentlyPlaying({ is_playing: true, progress_ms: 42000, currently_playing_type: "track",
      item: { name: "Song", duration_ms: 200000, artists: [{ name: "A" }, { name: "B" }], album: { name: "Alb", images: [{ url: "http://img" }] }, external_urls: { spotify: "http://open" } } }, 5);
    expect(np).toEqual({ connected: true, playing: true, track: { title: "Song", artists: "A, B", album: "Alb", cover: "http://img", url: "http://open", durationMs: 200000, progressMs: 42000, isPlaying: true, fetchedAt: 5 } });
    expect(mapCurrentlyPlaying({ is_playing: false })).toEqual({ connected: true, playing: false });
  });
});
