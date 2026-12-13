/** Bausteine für die Kategorie-Dateien – hält 150+ Einträge kurz und einheitlich. */
import type { ApiKeyAuth, Category, Field, OAuth2Auth, ProviderDef, ProviderInput, SigSpec, WebhookDef, WebhookEvent } from "./types.js";

export const REDIRECT_STEP = "Trage die unten angezeigte Weiterleitungs-URL (Redirect-URI) exakt so beim Anbieter ein.";
export const CLIENT_STEP = "Client-ID und Client-Secret hier eintragen und auf „Verbinden“ klicken.";

// ------------------------------------------------------------------ Felder
/** Geheimes Feld (wird verschlüsselt gespeichert, nie zurückgegeben). */
export const secret = (key: string, label: string, o: Partial<Field> = {}): Field => ({ key, label, secret: true, ...o });
/** Sichtbares Feld (z. B. Shop-URL, Konto-ID). */
export const plain = (key: string, label: string, o: Partial<Field> = {}): Field => ({ key, label, ...o });

// ------------------------------------------------------------------ Verbindungsarten
export function apiKey(fields: Field[], test?: ApiKeyAuth["test"]): ApiKeyAuth {
  return { type: "apikey", fields, test };
}
/** Häufigster Fall: ein Token als „Authorization: Bearer …“, optional mit GET-Test. */
export function bearer(label: string, testUrl?: string, name?: string[], o: Partial<Field> = {}): ApiKeyAuth {
  return apiKey([secret("apiKey", label, o)], testUrl ? { url: testUrl, auth: "bearer", token: "{apiKey}", name } : undefined);
}
/** Token in einem eigenen Header (z. B. „X-Api-Key“). */
export function headerKey(label: string, header: string, testUrl?: string, name?: string[], prefix = "", o: Partial<Field> = {}): ApiKeyAuth {
  return apiKey([secret("apiKey", label, o)], testUrl ? { url: testUrl, auth: "header", header, token: `${prefix}{apiKey}`, name } : undefined);
}
export const oauth = (o: Omit<OAuth2Auth, "type">): OAuth2Auth => ({ type: "oauth2", ...o });

const GOOGLE_AUTH = "https://accounts.google.com/o/oauth2/v2/auth";
const GOOGLE_TOKEN = "https://oauth2.googleapis.com/token";
/** Google-OAuth (Offline-Zugriff, PKCE, Kontoname aus OpenID). */
export function google(scopes: string[], userInfo?: OAuth2Auth["userInfo"]): OAuth2Auth {
  return oauth({
    authorizeUrl: GOOGLE_AUTH, tokenUrl: GOOGLE_TOKEN, pkce: true,
    scopes: ["openid", "email", ...scopes.map((s) => (s.startsWith("https://") || s === "profile" ? s : `https://www.googleapis.com/auth/${s}`))],
    extraParams: { access_type: "offline", prompt: "consent", include_granted_scopes: "true" },
    userInfo: userInfo ?? { url: "https://openidconnect.googleapis.com/v1/userinfo", name: ["email", "name"], id: ["sub"], avatar: ["picture"] },
  });
}
export const googleSteps = (apis: string) => [
  `Google Cloud Console → Projekt anlegen → ${apis} aktivieren.`,
  "OAuth-Zustimmungsbildschirm einrichten (intern, wenn ihr Google Workspace nutzt).",
  "Anmeldedaten → OAuth-Client-ID (Webanwendung) erstellen. " + REDIRECT_STEP,
  CLIENT_STEP,
];

/** Microsoft Entra / Graph (Mandant wählbar). */
export function microsoft(scopes: string[]): OAuth2Auth {
  return oauth({
    authorizeUrl: "https://login.microsoftonline.com/{tenant}/oauth2/v2.0/authorize", tokenUrl: "https://login.microsoftonline.com/{tenant}/oauth2/v2.0/token", pkce: true,
    scopes: ["offline_access", "User.Read", ...scopes],
    urlParams: [plain("tenant", "Mandant (Tenant)", { placeholder: "common", default: "common", hint: "„common“ oder deine Tenant-ID" })],
    userInfo: { url: "https://graph.microsoft.com/v1.0/me", name: ["displayName", "userPrincipalName"], id: ["id"] },
  });
}
export const microsoftSteps = (perms: string) => [
  "Microsoft Entra Admin Center → App-Registrierungen → Neue Registrierung (Plattform „Web“).",
  REDIRECT_STEP,
  `Unter „API-Berechtigungen“ Microsoft Graph → delegiert: ${perms} hinzufügen.`,
  "Unter „Zertifikate & Geheimnisse“ einen geheimen Clientschlüssel erstellen.",
  "Anwendungs-ID (Client-ID), Secret und ggf. Tenant-ID hier eintragen und verbinden.",
];

const META_VERSION = "v21.0";
/** Meta (Facebook Login for Business). */
export function meta(scopes: string[]): OAuth2Auth {
  return oauth({
    authorizeUrl: `https://www.facebook.com/${META_VERSION}/dialog/oauth`, tokenUrl: `https://graph.facebook.com/${META_VERSION}/oauth/access_token`,
    scopes, scopeSeparator: ",", userInfo: { url: "https://graph.facebook.com/me?fields=id,name", name: ["name"], id: ["id"] },
  });
}

/** Standard-Schritte für OAuth-Apps. */
export const oauthSteps = (create: string, ...extra: string[]) => [create, REDIRECT_STEP, CLIENT_STEP, ...extra];
/** Standard-Schritte für API-Schlüssel. */
export const keySteps = (where: string, ...extra: string[]) => [where, ...extra, "Hier eintragen und speichern – der Schlüssel wird verschlüsselt abgelegt."];

// ------------------------------------------------------------------ Webhooks
type HookOpts = Partial<Omit<WebhookDef, "signature" | "spec" | "events">>;
/** Dienst signiert nicht: geheimer Schlüssel steckt im URL-Pfad. */
export const pathHook = (events: WebhookEvent[], o: HookOpts = {}): WebhookDef => ({ signature: "path", secretFrom: "nexus", events, ...o });
/** HMAC über den Rohinhalt. */
export const hmacHook = (spec: Omit<Extract<SigSpec, { scheme: "hmac" }>, "scheme">, events: WebhookEvent[], o: HookOpts = {}): WebhookDef =>
  ({ signature: "hmac", spec: { scheme: "hmac", ...spec }, secretFrom: "provider", events, ...o });
export const tokenHook = (header: string, events: WebhookEvent[], o: HookOpts = {}): WebhookDef =>
  ({ signature: "token", spec: { scheme: "token", header }, secretFrom: "nexus", events, ...o });
export const standardHook = (events: WebhookEvent[], o: HookOpts = {}): WebhookDef =>
  ({ signature: "standard", spec: { scheme: "standard" }, secretFrom: "provider", secretHint: "Signatur-Secret (whsec_…) aus dem Dashboard des Anbieters", events, ...o });
export const timestampedHook = (spec: Omit<Extract<SigSpec, { scheme: "timestamped" }>, "scheme">, events: WebhookEvent[], o: HookOpts = {}): WebhookDef =>
  ({ signature: "timestamped", spec: { scheme: "timestamped", ...spec }, secretFrom: "provider", events, ...o });

/** Kurzform für ein Ereignis: ev("order.created", "Neue Bestellung", "🛒 **Neue Bestellung {id}**", "Kunde: {email}") */
export const ev = (type: string, label: string, ...msg: string[]): WebhookEvent => ({ type, label, ...(msg.length ? { msg } : {}) });

export const hookStepsPath = (where: string) => [
  "Lege unten einen Webhook an und wähle den Kanal, in den gepostet wird.",
  `${where} – dort die Nexus-Webhook-URL als Ziel eintragen.`,
  "Die URL enthält einen geheimen Schlüssel: behandle sie wie ein Passwort.",
];

// ------------------------------------------------------------------ Kategorie-Datei → fertige Einträge
const AUTH_CAP: Record<string, string> = {
  oauth2: "Anmeldung per OAuth2 mit automatischer Token-Erneuerung",
  apikey: "Zugang per API-Schlüssel (verschlüsselt gespeichert)",
  webhook: "Eingehende Ereignisse als Nachricht im Kanal",
};
const SIG_CAP: Record<string, string> = {
  stripe: "Signaturprüfung (Stripe-Signature)",
  shopify: "Signaturprüfung (X-Shopify-Hmac-Sha256)",
  woocommerce: "Signaturprüfung (X-WC-Webhook-Signature)",
  github: "Signaturprüfung (X-Hub-Signature-256)",
  generic: "HMAC-SHA256-Signatur (X-Nexus-Signature)",
  standard: "Signaturprüfung nach „Standard Webhooks“",
  path: "Geheimer Schlüssel in der Webhook-URL",
};
export function sigLabel(w: WebhookDef): string {
  const s = w.spec;
  if (s?.scheme === "hmac") return `Signaturprüfung (HMAC-${(s.algo ?? "sha256").toUpperCase()}, ${s.header})`;
  if (s?.scheme === "timestamped") return `Signaturprüfung mit Zeitstempel (${s.header})`;
  if (s?.scheme === "token") return `Geheimer Token im Header ${s.header}`;
  return SIG_CAP[w.signature] ?? "Signaturprüfung";
}

/** Ergänzt Kategorie, abgeleitete Fähigkeiten und Standardwerte. */
export function category(cat: Category, list: ProviderInput[]): ProviderDef[] {
  return list.map((p) => {
    const caps = [...(p.capabilities ?? [])];
    const auto = AUTH_CAP[p.auth.type];
    if (auto && !caps.length) caps.push(auto);
    if (p.webhook) {
      const ev = p.webhook.events.slice(0, 4).map((e) => e.label);
      if (ev.length && !caps.some((c) => /Ereignis|Benachrichtig|posten/i.test(c))) caps.push(`Ereignisse im Kanal: ${ev.join(", ")}${p.webhook.events.length > 4 ? " …" : ""}`);
      if (p.webhook.events.some((e) => e.markPaid) && !caps.some((c) => /bezahlt/.test(c))) caps.push("Rechnungen automatisch als bezahlt markieren");
      const sl = sigLabel(p.webhook);
      if (!caps.some((c) => c.includes("Signatur") || c.includes("Schlüssel in der"))) caps.push(sl);
    }
    return { ...p, category: cat, capabilities: caps, verified: p.verified ?? true };
  });
}
