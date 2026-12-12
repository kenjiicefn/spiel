/**
 * Anbieter-Registry für den Konnektoren-Hub.
 * Endpunkte nach bestem Wissen (Stand Ende 2026). `verified: false` = URL/Version/Scope-Namen bitte beim Einrichten
 * gegen die Doku des Anbieters prüfen (z. B. versionierte Graph-API, Domainwechsel twitter.com → x.com).
 */

export type Category = "Zahlungen" | "Shop" | "Social Media" | "Musik" | "Kalender & Mail" | "Produktivität" | "Entwickler" | "Automatisierung" | "KI";
export const CATEGORIES: Category[] = ["Zahlungen", "Shop", "Social Media", "Musik", "Kalender & Mail", "Produktivität", "Entwickler", "Automatisierung", "KI"];

export type SignatureKind = "stripe" | "shopify" | "woocommerce" | "github" | "generic";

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
  /** Optionaler Verbindungstest. {feld} wird ersetzt. */
  test?: { url: string; auth: "bearer" | "basic" | "header"; token?: string; user?: string; pass?: string; header?: string; name?: string[] };
}
export type Auth =
  | OAuth2Auth
  | ApiKeyAuth
  | { type: "webhook" }
  | { type: "mcp"; suggestedUrl?: string }
  | { type: "anthropic" }
  | { type: "custom_oauth2" };

export interface ProviderDef {
  id: string;
  name: string;
  category: Category;
  color: string;
  /** Lucide-Icon-Name (Web mappt ihn), sonst Initiale. */
  icon?: string;
  description: string;
  capabilities: string[];
  auth: Auth;
  /** Eingehende Webhooks mit Signaturprüfung. */
  webhook?: { signature: SignatureKind; events: { type: string; label: string; markPaid?: boolean }[]; secretFrom: "provider" | "nexus"; secretHint?: string };
  /** "user" = jede Person verbindet ihr eigenes Konto (z. B. Spotify „Hört gerade“). */
  scope?: "guild" | "user";
  docsUrl: string;
  setup: string[];
  verified: boolean;
  /** Social-Planer-Plattform, für die diese Verbindung relevant ist. */
  socialPlatforms?: string[];
  keywords?: string[];
}

const GOOGLE_AUTH = "https://accounts.google.com/o/oauth2/v2/auth";
const GOOGLE_TOKEN = "https://oauth2.googleapis.com/token";
const REDIRECT_STEP = "Trage die unten angezeigte Weiterleitungs-URL (Redirect-URI) exakt so beim Anbieter ein.";

export const PROVIDERS: ProviderDef[] = [
  // ---------------------------------------------------------------- Zahlungen
  {
    id: "stripe", name: "Stripe", category: "Zahlungen", color: "#635bff", icon: "CreditCard",
    description: "Zahlungseingänge in Echtzeit im Chat und Rechnungen automatisch als bezahlt markieren.",
    capabilities: ["Zahlungseingänge in einen Kanal posten", "Rechnungen als bezahlt markieren (Rechnungsnummer in metadata.invoice_number)", "Signaturprüfung (Stripe-Signature)"],
    auth: { type: "apikey", fields: [{ key: "secretKey", label: "Secret Key oder Restricted Key", secret: true, placeholder: "rk_live_… oder sk_live_…", hint: "Nur Lesezugriff nötig" }],
      test: { url: "https://api.stripe.com/v1/balance", auth: "bearer", token: "{secretKey}" } },
    webhook: { signature: "stripe", secretFrom: "provider", secretHint: "Signatur-Secret des Endpunkts (whsec_…) aus dem Stripe-Dashboard",
      events: [
        { type: "checkout.session.completed", label: "Checkout abgeschlossen", markPaid: true },
        { type: "invoice.paid", label: "Rechnung bezahlt", markPaid: true },
        { type: "payment_intent.succeeded", label: "Zahlung erfolgreich", markPaid: true },
        { type: "charge.refunded", label: "Rückerstattung" },
      ] },
    docsUrl: "https://dashboard.stripe.com/webhooks",
    setup: [
      "Öffne im Stripe-Dashboard Entwickler → Webhooks → „Endpunkt hinzufügen“.",
      "Füge die Webhook-URL von Nexus ein und wähle die Ereignisse checkout.session.completed, invoice.paid und payment_intent.succeeded.",
      "Kopiere das Signatur-Secret (whsec_…) und trage es hier beim Webhook ein.",
      "Optional: Lege unter Entwickler → API-Schlüssel einen eingeschränkten Schlüssel (nur Lesen) an und hinterlege ihn.",
      "Damit Rechnungen automatisch als bezahlt markiert werden, gib beim Erstellen der Zahlung metadata.invoice_number = Rechnungsnummer mit.",
    ],
    verified: true, keywords: ["zahlung", "payment", "kreditkarte"],
  },
  {
    id: "paypal", name: "PayPal", category: "Zahlungen", color: "#003087", icon: "Wallet",
    description: "PayPal-REST-App hinterlegen, um Zahlungen und Transaktionen abzufragen.",
    capabilities: ["REST-API-Zugang (Client-Credentials)", "Webhooks über „Generischer Webhook“ empfangen"],
    auth: { type: "apikey", fields: [
      { key: "clientId", label: "Client-ID", placeholder: "AX…" },
      { key: "clientSecret", label: "Secret", secret: true },
      { key: "mode", label: "Umgebung", placeholder: "live oder sandbox", default: "live" },
    ] },
    docsUrl: "https://developer.paypal.com/dashboard/applications",
    setup: [
      "Öffne das PayPal Developer Dashboard → Apps & Credentials.",
      "Lege eine App an (Live oder Sandbox) und kopiere Client-ID und Secret.",
      "Trage beides hier ein. Für Zahlungs-Benachrichtigungen kannst du zusätzlich einen generischen Webhook anlegen.",
    ],
    verified: true,
  },
  // ---------------------------------------------------------------- Shop
  {
    id: "shopify", name: "Shopify", category: "Shop", color: "#5e8e3e", icon: "ShoppingBag",
    description: "Neue Bestellungen sofort im Team-Chat, Zugriff auf Produkte und Kunden.",
    capabilities: ["Neue Bestellungen in einen Kanal posten", "Bestellungen, Produkte und Kunden lesen (OAuth)", "Signaturprüfung (X-Shopify-Hmac-Sha256)"],
    auth: { type: "oauth2", authorizeUrl: "https://{shop}/admin/oauth/authorize", tokenUrl: "https://{shop}/admin/oauth/access_token",
      scopes: ["read_orders", "read_products", "read_customers"], scopeSeparator: ",", tokenFormat: "json",
      urlParams: [{ key: "shop", label: "Shop-Domain", placeholder: "mein-shop.myshopify.com" }] },
    webhook: { signature: "shopify", secretFrom: "provider", secretHint: "Client-Secret der App bzw. Webhook-Signaturschlüssel aus dem Shopify-Admin",
      events: [{ type: "orders/create", label: "Neue Bestellung" }, { type: "orders/paid", label: "Bestellung bezahlt" }, { type: "refunds/create", label: "Rückerstattung" }] },
    docsUrl: "https://partners.shopify.com/",
    setup: [
      "Erstelle im Shopify Partner Dashboard (oder im Dev Dashboard) eine App.",
      REDIRECT_STEP,
      "Kopiere Client-ID und Client-Secret und trage sie zusammen mit deiner Shop-Domain hier ein.",
      "Klicke auf „Verbinden“ und bestätige die Installation im Shop.",
      "Für Bestell-Benachrichtigungen: Einstellungen → Benachrichtigungen → Webhooks → orders/create an die Webhook-URL von Nexus senden.",
    ],
    verified: true,
  },
  {
    id: "woocommerce", name: "WooCommerce", category: "Shop", color: "#7f54b3", icon: "Store",
    description: "Bestellungen aus deinem WordPress-Shop im Chat und per REST-API.",
    capabilities: ["Neue Bestellungen in einen Kanal posten", "REST-API-Zugang (Consumer Key/Secret)", "Signaturprüfung (X-WC-Webhook-Signature)"],
    auth: { type: "apikey", fields: [
      { key: "storeUrl", label: "Shop-URL", placeholder: "https://mein-shop.de" },
      { key: "consumerKey", label: "Consumer Key", placeholder: "ck_…" },
      { key: "consumerSecret", label: "Consumer Secret", secret: true, placeholder: "cs_…" },
    ] },
    webhook: { signature: "woocommerce", secretFrom: "nexus", events: [{ type: "order.created", label: "Neue Bestellung" }, { type: "order.updated", label: "Bestellung geändert" }] },
    docsUrl: "https://woocommerce.com/document/woocommerce-rest-api/",
    setup: [
      "WordPress-Admin → WooCommerce → Einstellungen → Erweitert → REST-API → Schlüssel hinzufügen (Lesen).",
      "Trage Shop-URL, Consumer Key und Consumer Secret hier ein.",
      "Unter Erweitert → Webhooks einen Webhook „Bestellung erstellt“ mit der Nexus-Webhook-URL und dem angezeigten Secret anlegen.",
    ],
    verified: true,
  },
  // ---------------------------------------------------------------- Social Media
  {
    id: "meta", name: "Instagram & Facebook", category: "Social Media", color: "#0866ff", icon: "Camera",
    description: "Meta-Business-Konto verbinden: Seiten und Instagram-Business-Profile.",
    capabilities: ["Seiten & Instagram-Konten lesen", "Grundlage für Veröffentlichen aus dem Social-Planer (noch nicht freigeschaltet)"],
    auth: { type: "oauth2", authorizeUrl: "https://www.facebook.com/v21.0/dialog/oauth", tokenUrl: "https://graph.facebook.com/v21.0/oauth/access_token",
      scopes: ["pages_show_list", "pages_read_engagement", "instagram_basic", "instagram_content_publish", "business_management"], scopeSeparator: ",",
      userInfo: { url: "https://graph.facebook.com/me?fields=id,name", name: ["name"], id: ["id"] } },
    docsUrl: "https://developers.facebook.com/apps/",
    setup: [
      "Lege unter developers.facebook.com eine App vom Typ „Business“ an.",
      "Füge die Produkte „Facebook Login for Business“ und „Instagram“ hinzu.",
      REDIRECT_STEP,
      "Trage App-ID (Client-ID) und App-Secret hier ein und klicke auf „Verbinden“.",
      "Für Veröffentlichungen verlangt Meta eine App-Prüfung der Berechtigungen.",
    ],
    verified: false, socialPlatforms: ["instagram", "facebook"], keywords: ["instagram", "facebook", "meta"],
  },
  {
    id: "tiktok", name: "TikTok", category: "Social Media", color: "#ff0050", icon: "Music2",
    description: "TikTok-Konto verbinden (Login Kit / Content Posting API).",
    capabilities: ["Profil lesen", "Grundlage für Video-Uploads aus dem Social-Planer (noch nicht freigeschaltet)"],
    auth: { type: "oauth2", authorizeUrl: "https://www.tiktok.com/v2/auth/authorize/", tokenUrl: "https://open.tiktokapis.com/v2/oauth/token/",
      scopes: ["user.info.basic", "video.upload"], scopeSeparator: ",", clientIdParam: "client_key",
      userInfo: { url: "https://open.tiktokapis.com/v2/user/info/?fields=open_id,display_name,avatar_url", name: ["data.user.display_name"], id: ["data.user.open_id"], avatar: ["data.user.avatar_url"] } },
    docsUrl: "https://developers.tiktok.com/apps/",
    setup: [
      "Registriere eine App im TikTok for Developers Portal und aktiviere Login Kit (und Content Posting API).",
      REDIRECT_STEP,
      "Trage Client-Key (als Client-ID) und Client-Secret hier ein.",
      "Klicke auf „Verbinden“ und melde dich mit dem TikTok-Konto an.",
    ],
    verified: false, socialPlatforms: ["tiktok"],
  },
  {
    id: "youtube", name: "YouTube", category: "Social Media", color: "#ff0000", icon: "Clapperboard",
    description: "YouTube-Kanal verbinden – Kanaldaten lesen, Uploads vorbereiten.",
    capabilities: ["Kanal lesen", "Grundlage für Uploads aus dem Social-Planer (noch nicht freigeschaltet)"],
    auth: { type: "oauth2", authorizeUrl: GOOGLE_AUTH, tokenUrl: GOOGLE_TOKEN, pkce: true,
      scopes: ["https://www.googleapis.com/auth/youtube.readonly", "https://www.googleapis.com/auth/youtube.upload"],
      extraParams: { access_type: "offline", prompt: "consent", include_granted_scopes: "true" },
      userInfo: { url: "https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true", name: ["items.0.snippet.title"], id: ["items.0.id"], avatar: ["items.0.snippet.thumbnails.default.url"] } },
    docsUrl: "https://console.cloud.google.com/apis/credentials",
    setup: [
      "Google Cloud Console → Projekt anlegen → „YouTube Data API v3“ aktivieren.",
      "OAuth-Zustimmungsbildschirm einrichten, dann Anmeldedaten → OAuth-Client-ID (Webanwendung) erstellen.",
      REDIRECT_STEP,
      "Client-ID und Client-Secret hier eintragen und verbinden.",
    ],
    verified: true, socialPlatforms: ["youtube"],
  },
  {
    id: "x", name: "X (Twitter)", category: "Social Media", color: "#2b2b2b", icon: "AtSign",
    description: "X-Konto per OAuth 2.0 verbinden.",
    capabilities: ["Profil lesen", "Grundlage für Posts aus dem Social-Planer (noch nicht freigeschaltet)"],
    auth: { type: "oauth2", authorizeUrl: "https://x.com/i/oauth2/authorize", tokenUrl: "https://api.x.com/2/oauth2/token", pkce: true, tokenAuth: "basic",
      scopes: ["tweet.read", "tweet.write", "users.read", "offline.access"],
      userInfo: { url: "https://api.x.com/2/users/me", name: ["data.username"], id: ["data.id"] } },
    docsUrl: "https://developer.x.com/en/portal/dashboard",
    setup: [
      "Lege im X Developer Portal ein Projekt und eine App an.",
      "Aktiviere „User authentication settings“ mit OAuth 2.0, Typ „Web App“ (vertraulicher Client).",
      REDIRECT_STEP,
      "Client-ID und Client-Secret hier eintragen und verbinden.",
    ],
    verified: false, socialPlatforms: ["x"], keywords: ["twitter"],
  },
  {
    id: "linkedin", name: "LinkedIn", category: "Social Media", color: "#0a66c2", icon: "Briefcase",
    description: "LinkedIn-Profil verbinden (Sign In with LinkedIn + Share on LinkedIn).",
    capabilities: ["Profil lesen", "Grundlage für Beiträge aus dem Social-Planer (noch nicht freigeschaltet)"],
    auth: { type: "oauth2", authorizeUrl: "https://www.linkedin.com/oauth/v2/authorization", tokenUrl: "https://www.linkedin.com/oauth/v2/accessToken",
      scopes: ["openid", "profile", "email", "w_member_social"],
      userInfo: { url: "https://api.linkedin.com/v2/userinfo", name: ["name", "email"], id: ["sub"], avatar: ["picture"] } },
    docsUrl: "https://www.linkedin.com/developers/apps",
    setup: [
      "Erstelle unter linkedin.com/developers eine App und verknüpfe sie mit deiner Unternehmensseite.",
      "Füge die Produkte „Sign In with LinkedIn using OpenID Connect“ und „Share on LinkedIn“ hinzu.",
      REDIRECT_STEP + " (Reiter „Auth“)",
      "Client-ID und Primary Client Secret hier eintragen und verbinden.",
    ],
    verified: true, socialPlatforms: ["linkedin"],
  },
  {
    id: "pinterest", name: "Pinterest", category: "Social Media", color: "#e60023", icon: "Pin",
    description: "Pinterest-Business-Konto verbinden: Boards und Pins.",
    capabilities: ["Boards & Pins lesen", "Grundlage für Pins aus dem Social-Planer (noch nicht freigeschaltet)"],
    auth: { type: "oauth2", authorizeUrl: "https://www.pinterest.com/oauth/", tokenUrl: "https://api.pinterest.com/v5/oauth/token", tokenAuth: "basic",
      scopes: ["boards:read", "pins:read", "pins:write", "user_accounts:read"], scopeSeparator: ",",
      userInfo: { url: "https://api.pinterest.com/v5/user_account", name: ["username"], avatar: ["profile_image"] } },
    docsUrl: "https://developers.pinterest.com/apps/",
    setup: ["Lege unter developers.pinterest.com eine App an.", REDIRECT_STEP, "App-ID und App-Secret hier eintragen und verbinden."],
    verified: true, socialPlatforms: ["pinterest"],
  },
  // ---------------------------------------------------------------- Musik
  {
    id: "spotify", name: "Spotify", category: "Musik", color: "#1db954", icon: "Music",
    description: "Jede Person verbindet ihr eigenes Konto – dein Profil zeigt, was du gerade hörst.",
    capabilities: ["„Hört gerade“ im Profil und in der Nutzerleiste", "Persönliche Verbindung pro Person"],
    auth: { type: "oauth2", authorizeUrl: "https://accounts.spotify.com/authorize", tokenUrl: "https://accounts.spotify.com/api/token", tokenAuth: "basic", pkce: true,
      scopes: ["user-read-currently-playing", "user-read-playback-state"],
      userInfo: { url: "https://api.spotify.com/v1/me", name: ["display_name", "id"], id: ["id"], avatar: ["images.0.url"] } },
    scope: "user",
    docsUrl: "https://developer.spotify.com/dashboard",
    setup: [
      "Ein Admin legt im Spotify Developer Dashboard eine App an (Web API).",
      REDIRECT_STEP,
      "Client-ID und Client-Secret hier hinterlegen. Im Entwicklungsmodus müssen Nutzer unter „User Management“ freigeschaltet werden.",
      "Danach kann jedes Mitglied mit „Mein Spotify verbinden“ das eigene Konto verknüpfen.",
    ],
    verified: true,
  },
  // ---------------------------------------------------------------- Kalender & Mail
  {
    id: "google", name: "Google Workspace", category: "Kalender & Mail", color: "#4285f4", icon: "Mail",
    description: "Google Kalender, Gmail und Drive mit einem Login verbinden.",
    capabilities: ["Kalender lesen & schreiben", "Gmail lesen & Entwürfe", "Drive-Dateien, die Nexus anlegt"],
    auth: { type: "oauth2", authorizeUrl: GOOGLE_AUTH, tokenUrl: GOOGLE_TOKEN, pkce: true,
      scopes: ["openid", "email", "profile", "https://www.googleapis.com/auth/calendar", "https://www.googleapis.com/auth/gmail.modify", "https://www.googleapis.com/auth/drive.file"],
      extraParams: { access_type: "offline", prompt: "consent", include_granted_scopes: "true" },
      userInfo: { url: "https://openidconnect.googleapis.com/v1/userinfo", name: ["email", "name"], id: ["sub"], avatar: ["picture"] } },
    docsUrl: "https://console.cloud.google.com/apis/credentials",
    setup: [
      "Google Cloud Console → Projekt anlegen → Calendar API, Gmail API und Drive API aktivieren.",
      "OAuth-Zustimmungsbildschirm einrichten (intern, wenn ihr Workspace nutzt).",
      "Anmeldedaten → OAuth-Client-ID (Webanwendung). " + REDIRECT_STEP,
      "Client-ID und Client-Secret hier eintragen und verbinden.",
    ],
    verified: true, keywords: ["gmail", "kalender", "drive", "calendar"],
  },
  {
    id: "microsoft", name: "Microsoft 365", category: "Kalender & Mail", color: "#0078d4", icon: "LayoutGrid",
    description: "Outlook-Mail, Kalender und OneDrive über Microsoft Graph.",
    capabilities: ["Outlook-Kalender & Mail", "OneDrive-Dateien", "Automatische Token-Erneuerung"],
    auth: { type: "oauth2", authorizeUrl: "https://login.microsoftonline.com/{tenant}/oauth2/v2.0/authorize", tokenUrl: "https://login.microsoftonline.com/{tenant}/oauth2/v2.0/token", pkce: true,
      scopes: ["offline_access", "User.Read", "Mail.ReadWrite", "Calendars.ReadWrite", "Files.ReadWrite"],
      urlParams: [{ key: "tenant", label: "Mandant (Tenant)", placeholder: "common", default: "common", hint: "„common“ oder deine Tenant-ID" }],
      userInfo: { url: "https://graph.microsoft.com/v1.0/me", name: ["displayName", "userPrincipalName"], id: ["id"] } },
    docsUrl: "https://entra.microsoft.com/#view/Microsoft_AAD_RegisteredApps/ApplicationsListBlade",
    setup: [
      "Microsoft Entra Admin Center → App-Registrierungen → Neue Registrierung (Web).",
      REDIRECT_STEP,
      "Unter „Zertifikate & Geheimnisse“ einen geheimen Clientschlüssel erstellen.",
      "Anwendungs-ID (Client-ID), Secret und ggf. Tenant-ID hier eintragen und verbinden.",
    ],
    verified: true, keywords: ["outlook", "office", "onedrive", "teams"],
  },
  {
    id: "calendly", name: "Calendly", category: "Kalender & Mail", color: "#006bff", icon: "CalendarCheck",
    description: "Gebuchte Termine abrufen – per persönlichem Zugriffstoken.",
    capabilities: ["Termine & Event-Typen lesen", "Buchungen über „Generischer Webhook“ empfangen"],
    auth: { type: "apikey", fields: [{ key: "token", label: "Personal Access Token", secret: true }],
      test: { url: "https://api.calendly.com/users/me", auth: "bearer", token: "{token}", name: ["resource.name"] } },
    docsUrl: "https://calendly.com/integrations/api_webhooks",
    setup: ["Calendly → Integrationen → API & Webhooks → Personal Access Token erstellen.", "Token hier eintragen und speichern."],
    verified: true,
  },
  {
    id: "mailchimp", name: "Mailchimp", category: "Kalender & Mail", color: "#ffe01b", icon: "Send",
    description: "Newsletter-Listen und Kampagnen per API-Schlüssel.",
    capabilities: ["Zielgruppen & Kampagnen lesen", "Kontakte hinzufügen (über Claude-Werkzeuge vorbereitet)"],
    auth: { type: "apikey", fields: [{ key: "apiKey", label: "API-Schlüssel", secret: true, placeholder: "…-us21", hint: "Endung = Rechenzentrum" }] },
    docsUrl: "https://mailchimp.com/developer/marketing/guides/quick-start/",
    setup: ["Mailchimp → Profil → Extras → API-Schlüssel → Schlüssel erstellen.", "Schlüssel hier eintragen und speichern."],
    verified: true, keywords: ["newsletter"],
  },
  // ---------------------------------------------------------------- Produktivität
  {
    id: "notion", name: "Notion", category: "Produktivität", color: "#37352f", icon: "BookOpen",
    description: "Notion-Workspace verbinden: Seiten und Datenbanken.",
    capabilities: ["Freigegebene Seiten & Datenbanken lesen", "Alternativ: Notion-MCP-Server als Konnektor"],
    auth: { type: "oauth2", authorizeUrl: "https://api.notion.com/v1/oauth/authorize", tokenUrl: "https://api.notion.com/v1/oauth/token", tokenAuth: "basic", tokenFormat: "json",
      scopes: [], extraParams: { owner: "user" }, accountFromToken: { name: ["workspace_name"], id: ["workspace_id"] } },
    docsUrl: "https://www.notion.so/profile/integrations",
    setup: ["Notion → Einstellungen → Integrationen → Neue Integration (Typ „Öffentlich“).", REDIRECT_STEP, "OAuth-Client-ID und -Secret hier eintragen und verbinden."],
    verified: true,
  },
  {
    id: "slack", name: "Slack", category: "Produktivität", color: "#4a154b", icon: "Hash",
    description: "Slack-Workspace verbinden, um Nachrichten zu senden.",
    capabilities: ["Nachrichten in Slack-Kanäle senden", "Kanäle lesen"],
    auth: { type: "oauth2", authorizeUrl: "https://slack.com/oauth/v2/authorize", tokenUrl: "https://slack.com/api/oauth.v2.access",
      scopes: ["chat:write", "channels:read"], scopeSeparator: ",", accountFromToken: { name: ["team.name"], id: ["team.id"] } },
    docsUrl: "https://api.slack.com/apps",
    setup: ["api.slack.com/apps → Create New App.", "OAuth & Permissions: " + REDIRECT_STEP, "Client-ID und Client-Secret (Basic Information) hier eintragen und verbinden."],
    verified: true,
  },
  {
    id: "lexoffice", name: "Lexware Office", category: "Produktivität", color: "#1e9e6a", icon: "FileSpreadsheet",
    description: "Buchhaltung (ehemals lexoffice): Belege und Kontakte per API-Schlüssel.",
    capabilities: ["Kontakte & Rechnungen lesen", "Belege übertragen (vorbereitet)"],
    auth: { type: "apikey", fields: [{ key: "apiKey", label: "API-Schlüssel", secret: true }],
      test: { url: "https://api.lexoffice.io/v1/profile", auth: "bearer", token: "{apiKey}", name: ["companyName"] } },
    docsUrl: "https://app.lexoffice.de/addons/public-api",
    setup: ["In Lexware Office → Erweiterungen → Public API einen Schlüssel erzeugen.", "Schlüssel hier eintragen und speichern."],
    verified: false, keywords: ["lexoffice", "buchhaltung"],
  },
  {
    id: "sevdesk", name: "sevDesk", category: "Produktivität", color: "#e3001b", icon: "Calculator",
    description: "Buchhaltung: Rechnungen und Kontakte per API-Token.",
    capabilities: ["Kontakte & Rechnungen lesen", "Belege übertragen (vorbereitet)"],
    auth: { type: "apikey", fields: [{ key: "apiKey", label: "API-Token", secret: true }],
      test: { url: "https://my.sevdesk.de/api/v1/Contact?limit=1", auth: "header", header: "Authorization", token: "{apiKey}" } },
    docsUrl: "https://my.sevdesk.de/#/admin/userManagement",
    setup: ["sevDesk → Einstellungen → Benutzer → API-Token kopieren.", "Token hier eintragen und speichern."],
    verified: true, keywords: ["buchhaltung"],
  },
  // ---------------------------------------------------------------- Entwickler
  {
    id: "github", name: "GitHub", category: "Entwickler", color: "#24292f", icon: "GitPullRequest",
    description: "Pushes, Pull Requests und Issues als Nachrichten – plus API-Zugang.",
    capabilities: ["Push / PR / Issue / Release in einen Kanal posten", "Repositories lesen (OAuth)", "Signaturprüfung (X-Hub-Signature-256)"],
    auth: { type: "oauth2", authorizeUrl: "https://github.com/login/oauth/authorize", tokenUrl: "https://github.com/login/oauth/access_token",
      scopes: ["repo", "read:user"], userInfo: { url: "https://api.github.com/user", name: ["login"], id: ["id"], avatar: ["avatar_url"] } },
    webhook: { signature: "github", secretFrom: "nexus",
      events: [{ type: "push", label: "Push" }, { type: "pull_request", label: "Pull Request" }, { type: "issues", label: "Issue" }, { type: "release", label: "Release" }, { type: "ping", label: "Ping" }] },
    docsUrl: "https://github.com/settings/developers",
    setup: [
      "Für Benachrichtigungen: Repository → Settings → Webhooks → Add webhook, Content type application/json, URL und Secret von Nexus eintragen.",
      "Für API-Zugang: Settings → Developer settings → OAuth Apps → New OAuth App.",
      REDIRECT_STEP + " (Authorization callback URL)",
      "Client-ID und Client-Secret hier eintragen und verbinden.",
    ],
    verified: true,
  },
  {
    id: "webhook", name: "Generischer Webhook", category: "Entwickler", color: "#0a84ff", icon: "Webhook",
    description: "Eigene URL, an die jedes System JSON schicken kann – landet hübsch formatiert im Kanal.",
    capabilities: ["Eingehend: JSON → Nachricht im Kanal", "HMAC-SHA256-Signatur (X-Nexus-Signature)", "Ausgehend: Nexus-Ereignisse an eine URL senden"],
    auth: { type: "webhook" },
    webhook: { signature: "generic", secretFrom: "nexus", events: [] },
    docsUrl: "https://en.wikipedia.org/wiki/Webhook",
    setup: [
      "Lege einen Webhook an und wähle den Kanal, in den gepostet wird.",
      "Kopiere URL und Secret in das sendende System.",
      "Signiere den Request-Body mit HMAC-SHA256 (Secret) und sende den Hex-Wert im Header X-Nexus-Signature.",
      "Optional: Ereignisname im Header X-Nexus-Event oder im Feld „event“/„type“ mitschicken.",
    ],
    verified: true, keywords: ["http", "json", "api", "eingehend", "ausgehend"],
  },
  {
    id: "oauth2", name: "Eigener OAuth2-Dienst", category: "Entwickler", color: "#5e5ce6", icon: "KeyRound",
    description: "Beliebigen OAuth2-Anbieter anbinden – du gibst Autorisierungs- und Token-URL selbst an.",
    capabilities: ["Authorization Code mit PKCE", "Automatische Token-Erneuerung", "Für eigene Dienste und Anbieter ohne Vorlage"],
    auth: { type: "custom_oauth2" },
    docsUrl: "https://oauth.net/2/",
    setup: ["Registriere beim Anbieter eine OAuth-App (Authorization Code Flow).", REDIRECT_STEP, "Autorisierungs-URL, Token-URL, Scopes, Client-ID und Secret hier eintragen und verbinden."],
    verified: true,
  },
  {
    id: "mcp", name: "Generischer MCP-Server", category: "KI", color: "#bf5af2", icon: "Blocks",
    description: "Beliebigen Remote-MCP-Server (Streamable HTTP) als Werkzeugkasten für Claude.",
    capabilities: ["Werkzeuge des Servers stehen Claude zur Verfügung", "Optional: jede Aktion braucht eine Freigabe im Chat"],
    auth: { type: "mcp", suggestedUrl: "https://mcp.example.com/mcp" },
    docsUrl: "https://modelcontextprotocol.io/",
    setup: ["Trage Name und URL des MCP-Servers ein (Streamable HTTP).", "Falls nötig: Authorization-Header angeben.", "Nexus prüft die Verbindung und listet die Werkzeuge."],
    verified: true, keywords: ["model context protocol", "werkzeuge", "tools"],
  },
  // ---------------------------------------------------------------- Automatisierung
  {
    id: "zapier", name: "Zapier", category: "Automatisierung", color: "#ff4f00", icon: "Zap",
    description: "Zaps lösen Nachrichten in Nexus aus – und Nexus-Ereignisse starten Zaps.",
    capabilities: ["„Webhooks by Zapier“ → Nexus-Kanal", "Nexus-Ereignisse → Zap (ausgehender Webhook)"],
    auth: { type: "webhook" }, webhook: { signature: "generic", secretFrom: "nexus", events: [] },
    docsUrl: "https://zapier.com/apps/webhook/integrations",
    setup: ["In Zapier eine Aktion „Webhooks by Zapier → POST“ anlegen.", "Nexus-Webhook-URL eintragen, Payload-Typ JSON.", "Signatur: Zapier kann keinen HMAC bilden – aktiviere dafür bei diesem Webhook „Ohne Signatur annehmen“ (URL geheim halten)."],
    verified: true,
  },
  {
    id: "make", name: "Make", category: "Automatisierung", color: "#6d00cc", icon: "Workflow",
    description: "Make-Szenarien senden Daten an Nexus-Kanäle.",
    capabilities: ["HTTP-Modul → Nexus-Kanal", "Nexus-Ereignisse → Make (ausgehender Webhook)"],
    auth: { type: "webhook" }, webhook: { signature: "generic", secretFrom: "nexus", events: [] },
    docsUrl: "https://www.make.com/en/help/tools/http",
    setup: ["Im Szenario ein HTTP-Modul „Make a request“ (POST, JSON) hinzufügen.", "Nexus-Webhook-URL eintragen.", "Optional HMAC-Signatur im Header X-Nexus-Signature mitschicken, sonst „Ohne Signatur annehmen“ aktivieren."],
    verified: true,
  },
  {
    id: "n8n", name: "n8n", category: "Automatisierung", color: "#ea4b71", icon: "GitBranch",
    description: "Selbst gehostete Workflows mit Nexus verknüpfen.",
    capabilities: ["HTTP-Request-Node → Nexus-Kanal (mit HMAC über Crypto-Node)", "Nexus-Ereignisse → n8n-Webhook-Trigger"],
    auth: { type: "webhook" }, webhook: { signature: "generic", secretFrom: "nexus", events: [] },
    docsUrl: "https://docs.n8n.io/integrations/builtin/core-nodes/n8n-nodes-base.httprequest/",
    setup: ["Crypto-Node: HMAC-SHA256 des JSON-Bodys mit dem Nexus-Secret (hex).", "HTTP-Request-Node: POST an die Nexus-Webhook-URL, Header X-Nexus-Signature = Ergebnis.", "Für die Gegenrichtung einen ausgehenden Webhook mit der n8n-Webhook-URL anlegen."],
    verified: true,
  },
  {
    id: "anthropic", name: "Anthropic", category: "KI", color: "#d97757", icon: "Sparkles",
    description: "Eigener Anthropic-API-Schlüssel für Claude in diesem Server.",
    capabilities: ["Claude antwortet im Chat und führt Automationen aus", "Modell wählbar"],
    auth: { type: "anthropic" },
    docsUrl: "https://console.anthropic.com/settings/keys",
    setup: ["Anthropic Console → API Keys → Create Key.", "Schlüssel hier eintragen. Er wird verschlüsselt gespeichert und nie wieder angezeigt."],
    verified: true, keywords: ["claude", "ki", "ai"],
  },
];

export const providerById = new Map(PROVIDERS.map((p) => [p.id, p]));

/** Öffentliche Sicht (ohne interne Felder wie Testkonfiguration). */
export function publicProvider(p: ProviderDef) {
  const a: any = p.auth;
  return {
    id: p.id, name: p.name, category: p.category, color: p.color, icon: p.icon, description: p.description, capabilities: p.capabilities,
    authType: a.type as Auth["type"], scope: p.scope ?? "guild", docsUrl: p.docsUrl, setup: p.setup, verified: p.verified,
    fields: a.type === "apikey" ? a.fields : undefined,
    urlParams: a.type === "oauth2" ? a.urlParams ?? [] : undefined,
    scopes: a.type === "oauth2" ? a.scopes : undefined,
    pkce: a.type === "oauth2" ? !!a.pkce : a.type === "custom_oauth2" ? true : undefined,
    hasTest: a.type === "apikey" ? !!a.test : undefined,
    webhook: p.webhook ? { signature: p.webhook.signature, events: p.webhook.events, secretFrom: p.webhook.secretFrom, secretHint: p.webhook.secretHint } : undefined,
    socialPlatforms: p.socialPlatforms, keywords: p.keywords ?? [],
  };
}
