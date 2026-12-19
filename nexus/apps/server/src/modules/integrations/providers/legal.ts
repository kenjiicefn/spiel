import { category, apiKey, bearer, headerKey, secret, plain, keySteps, oauth, oauthSteps, hmacHook, ev } from "./kit.js";

const subject = "{data.envelopeSummary.emailSubject,data.envelopeId}";

export default category("Recht & Signatur", [
  {
    id: "docusign", name: "DocuSign", color: "#4c00ff",
    description: "Verträge digital unterschreiben lassen – versendete und unterschriebene Umschläge im Chat.",
    auth: oauth({ authorizeUrl: "https://account.docusign.com/oauth/auth", tokenUrl: "https://account.docusign.com/oauth/token", tokenAuth: "basic",
      scopes: ["signature", "extended"], userInfo: { url: "https://account.docusign.com/oauth/userinfo", name: ["name", "email"], id: ["sub"] } }),
    webhook: hmacHook({ header: "X-DocuSign-Signature-1", encoding: "base64" }, [
      ev("envelope-sent", "Zur Unterschrift gesendet", `📤 **Zur Unterschrift gesendet** · ${subject}`),
      ev("recipient-completed", "Empfänger hat unterschrieben", `✍️ **Ein Empfänger hat unterschrieben** · ${subject}`),
      ev("envelope-completed", "Vollständig unterschrieben", `✅ **Vertrag vollständig unterschrieben** · ${subject}`),
      ev("envelope-declined", "Abgelehnt", `❌ **Unterschrift abgelehnt** · ${subject}`),
    ], { secretHint: "HMAC-Schlüssel aus DocuSign Admin → Connect → Connect-Schlüssel", event: { template: "{event}" },
      sample: { type: "envelope-completed", body: { event: "envelope-completed", data: { envelopeId: "e1", envelopeSummary: { emailSubject: "Rahmenvertrag Bäckerei Krume" } } } } }),
    docsUrl: "https://admindemo.docusign.com/apps-and-keys",
    setup: oauthSteps("DocuSign Admin → Apps und Schlüssel → App hinzufügen (Authorization Code Grant).", "Hinweis: Entwicklungs-Apps laufen über account-d.docusign.com – für die Demo-Umgebung den eigenen OAuth2-Dienst nutzen.", "Für Benachrichtigungen: Connect-Konfiguration mit der Nexus-URL anlegen, HMAC aktivieren und den Schlüssel hier beim Webhook eintragen."),
    keywords: ["e-signatur", "vertrag", "unterschrift"],
  },
  {
    id: "yousign", name: "Yousign", color: "#6b4eff",
    description: "Europäische E-Signatur (eIDAS): Signaturanfragen und Unterschriften im Chat.",
    auth: bearer("API-Schlüssel"),
    webhook: hmacHook({ header: "X-Yousign-Signature-256", encoding: "hex", prefix: "sha256=" }, [
      ev("signature_request.activated", "Versendet", "📤 **Signaturanfrage versendet** · {data.signature_request.name}"),
      ev("signer.done", "Unterzeichner fertig", "✍️ **{data.signer.info.first_name} {data.signer.info.last_name} hat unterschrieben** · {data.signature_request.name}"),
      ev("signature_request.done", "Vollständig unterschrieben", "✅ **Alle haben unterschrieben** · {data.signature_request.name}"),
      ev("signature_request.declined", "Abgelehnt", "❌ **Signatur abgelehnt** · {data.signature_request.name}"),
    ], { secretHint: "Secret des Webhooks aus der Yousign-App (Entwickler → Webhooks)", event: { template: "{event_name}" },
      sample: { type: "signature_request.done", body: { event_name: "signature_request.done", data: { signature_request: { name: "Arbeitsvertrag Mia Muster" } } } } }),
    docsUrl: "https://developers.yousign.com/",
    setup: keySteps("Yousign-App → Entwickler → API-Schlüssel erstellen (Sandbox oder Produktion).", "Entwickler → Webhooks → Nexus-URL eintragen und das Secret hier beim Webhook hinterlegen."),
    verified: false, keywords: ["e-signatur", "eidas", "vertrag"],
  },
  {
    id: "skribble", name: "Skribble", color: "#00b2a9",
    description: "E-Signatur aus der Schweiz (ZertES/eIDAS) – Signaturanfragen per API.",
    auth: apiKey([plain("username", "API-Benutzername"), secret("apiKey", "API-Schlüssel")]),
    docsUrl: "https://api-doc.skribble.com/",
    setup: keySteps("Skribble Business → Einstellungen → API-Schlüssel erstellen."),
    verified: false, keywords: ["e-signatur", "schweiz", "zertes"],
  },
  {
    id: "dropbox-sign", name: "Dropbox Sign", color: "#2b6cff",
    description: "E-Signatur (ehemals HelloSign): Signaturanfragen und Vorlagen per API-Schlüssel.",
    auth: apiKey([secret("apiKey", "API-Schlüssel")], { url: "https://api.hellosign.com/v3/account", auth: "basic", user: "{apiKey}", pass: "", name: ["account.email_address"] }),
    docsUrl: "https://app.hellosign.com/home/myAccount#api",
    setup: keySteps("Dropbox Sign → Einstellungen → API → API-Schlüssel erzeugen."),
    keywords: ["hellosign", "e-signatur", "vertrag"],
  },
  {
    id: "pandadoc", name: "PandaDoc", color: "#24b47e",
    description: "Angebote und Verträge erstellen, versenden und unterschreiben lassen.",
    auth: headerKey("API-Schlüssel", "Authorization", "https://api.pandadoc.com/public/v1/members/current/", ["first_name", "email"], "API-Key "),
    docsUrl: "https://app.pandadoc.com/a/#/settings/api-dashboard/configuration",
    setup: keySteps("PandaDoc → Einstellungen → API-Dashboard → Konfiguration → API-Schlüssel erzeugen."),
    keywords: ["angebot", "vertrag", "e-signatur"],
  },
  {
    id: "erecht24", name: "eRecht24", color: "#004b93",
    description: "Impressum und Datenschutzerklärung immer aktuell – Rechtstexte per API abrufen.",
    auth: headerKey("API-Schlüssel", "eRecht24-api-key"),
    docsUrl: "https://www.e-recht24.de/",
    setup: keySteps("eRecht24 Projekt Manager → Projekt → API-Schlüssel für das Projekt erzeugen (Premium)."),
    verified: false, keywords: ["impressum", "datenschutz", "dsgvo", "rechtstexte"],
  },
]);
