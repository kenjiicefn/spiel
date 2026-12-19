/** Typen der Anbieter-Registry (Konnektoren-Hub). Reine Typen – keine Laufzeit-Abhängigkeiten. */

export const CATEGORIES = [
  "Zahlungen", "Buchhaltung & Banking", "E-Commerce", "Versand & Logistik", "Social Media", "Marketing & Werbung", "CRM & Vertrieb",
  "Projekte & Produktivität", "Speicher & Dokumente", "Mail & Kalender", "Kommunikation & Video", "Support", "Formulare & Umfragen",
  "Automatisierung", "Analytics", "Entwicklung", "Musik & Medien", "KI", "Recht & Signatur", "HR & Personal",
] as const;
export type Category = (typeof CATEGORIES)[number];

/**
 * Signaturprüfung eingehender Webhooks.
 * - stripe/shopify/woocommerce/github/generic: fest eingebaute Verfahren (siehe signatures.ts)
 * - hmac: HMAC über den Rohinhalt (optional mit Zeitstempel-Header davor), Parameter in `spec`
 * - timestamped: Header „t=…,v1=…“ wie Stripe (Calendly, Paddle, Mux), Parameter in `spec`
 * - token: geheimer Wert in einem Header (GitLab, Telegram, Cloudflare)
 * - standard: „Standard Webhooks“/Svix (webhook-id, webhook-timestamp, webhook-signature)
 * - path: Dienst signiert nicht → geheimer Schlüssel im URL-Pfad
 */
export type SignatureKind = "stripe" | "shopify" | "woocommerce" | "github" | "generic" | "hmac" | "timestamped" | "token" | "standard" | "path";

export type SigSpec =
  | { scheme: "hmac"; header: string; algo?: "sha256" | "sha1"; encoding: "hex" | "base64"; prefix?: string; timestampHeader?: string; join?: string }
  | { scheme: "timestamped"; header: string; tsKey: string; sigKey: string; partSep: string; join: string; toleranceSec?: number }
  | { scheme: "token"; header: string }
  | { scheme: "standard" };

export interface Field { key: string; label: string; secret?: boolean; placeholder?: string; hint?: string; optional?: boolean; default?: string }

export interface OAuth2Auth {
  type: "oauth2";
  authorizeUrl: string;
  tokenUrl: string;
  scopes: string[];
  scopeSeparator?: string;
  pkce?: boolean;
  extraParams?: Record<string, string>;
  /** Wie client_id/secret beim Token-Abruf übertragen werden (Standard: body). */
  tokenAuth?: "body" | "basic";
  /** Format des Token-Requests (Standard: form). */
  tokenFormat?: "form" | "json";
  clientIdParam?: string;
  clientSecretParam?: string;
  /** Platzhalter in den URLs, z. B. {shop} oder {tenant} – werden in der App-Konfiguration abgefragt. */
  urlParams?: Field[];
  /** Kontoinfo nach dem Verbinden abrufen. Pfade sind Punkt-Pfade, erster Treffer gewinnt. */
  userInfo?: { url: string; name: string[]; id?: string[]; avatar?: string[]; authHeader?: "Bearer" | "OAuth" };
  accountFromToken?: { name?: string[]; id?: string[] };
}
export interface ApiKeyAuth {
  type: "apikey";
  fields: Field[];
  /** Optionaler Verbindungstest (GET). {feld} wird ersetzt; bei Host-Feldern wird „https://“ entfernt. */
  test?: { url: string; auth: "bearer" | "basic" | "header" | "none"; token?: string; user?: string; pass?: string; header?: string; name?: string[]; headers?: Record<string, string> };
}
export type Auth =
  | OAuth2Auth
  | ApiKeyAuth
  | { type: "webhook" }
  | { type: "mcp"; suggestedUrl?: string }
  | { type: "anthropic" }
  | { type: "custom_oauth2" };

/**
 * Ein Webhook-Ereignis. `msg` = Zeilen der Kanal-Nachricht als Vorlage:
 * `{pfad}` (Punkt-Pfad im JSON), Alternativen `{a,b}`, Filter `{betrag|money:waehrung}`, `{x|major:EUR}`, `{url|link:Text}`,
 * `{zeit|date}`, `{status|de}`, `{liste|count}`, `{liste|join:name}`, `{sha|short:7}`, `{text|quote}`, `{x|code}`, `$type`.
 * Die erste Zeile bleibt immer stehen, weitere Zeilen entfallen, wenn ein Platzhalter leer ist.
 */
export interface WebhookEvent { type: string; label: string; markPaid?: boolean; msg?: string[]; summary?: string }

export interface WebhookDef {
  signature: SignatureKind;
  spec?: SigSpec;
  events: WebhookEvent[];
  secretFrom: "provider" | "nexus";
  secretHint?: string;
  /** Woher der Ereignistyp kommt (sonst: Standard je Verfahren bzw. body.event / body.type). */
  event?: { header?: string; template?: string; keys?: string[] };
  /** Beispiel-Ereignis für „Testen“ und die Vorschau. */
  sample?: { type: string; body: any };
  /** Für „Rechnung als bezahlt markieren“ (Pfade im JSON). */
  payment?: { amount: string; currency: string; major?: boolean; invoice: string[] };
}

export interface ProviderDef {
  id: string;
  name: string;
  category: Category;
  color: string;
  /** Lucide-Icon-Name – nur für Nexus-eigene Bausteine (Webhook, OAuth2, MCP). Marken bekommen eine Monogramm-Kachel. */
  icon?: string;
  /** Eigene Initialen für die Kachel (sonst aus dem Namen). */
  mono?: string;
  description: string;
  capabilities: string[];
  auth: Auth;
  webhook?: WebhookDef;
  /** "user" = jede Person verbindet ihr eigenes Konto (z. B. Spotify „Hört gerade“). */
  scope?: "guild" | "user";
  docsUrl: string;
  setup: string[];
  verified: boolean;
  popular?: boolean;
  /** Social-Planer-Plattform, für die diese Verbindung relevant ist. */
  socialPlatforms?: string[];
  keywords?: string[];
}

/** Eingabeform in den Kategorie-Dateien: Kategorie kommt aus der Datei, Fähigkeiten werden ergänzt. */
export type ProviderInput = Omit<ProviderDef, "category" | "capabilities" | "verified"> & { capabilities?: string[]; verified?: boolean };
