import { category, apiKey, bearer, headerKey, secret, plain, keySteps } from "./kit.js";

export default category("HR & Personal", [
  {
    id: "personio", name: "Personio", color: "#1f2937",
    description: "HR-Software aus München: Mitarbeitende, Abwesenheiten und Zeiten per API-Zugang.",
    auth: apiKey([plain("clientId", "Client-ID"), secret("clientSecret", "Client-Secret")]),
    docsUrl: "https://developer.personio.de/",
    setup: keySteps("Personio → Einstellungen → Integrationen → API-Zugangsdaten → neue Zugangsdaten mit Leserechten erzeugen."),
    keywords: ["hr", "personal", "urlaub", "abwesenheit"],
  },
  {
    id: "factorial", name: "Factorial", color: "#ff355e",
    description: "HR-Plattform: Mitarbeitende, Abwesenheiten und Zeiterfassung per API-Schlüssel.",
    auth: headerKey("API-Schlüssel", "x-api-key"),
    docsUrl: "https://apidoc.factorialhr.com/",
    setup: keySteps("Factorial → Einstellungen → Entwickler → API-Schlüssel erstellen (Admin)."),
    verified: false, keywords: ["hr", "personal", "urlaub"],
  },
  {
    id: "bamboohr", name: "BambooHR", color: "#73c41d",
    description: "Personalakten, Abwesenheiten und Organigramm per API-Schlüssel.",
    auth: apiKey([plain("subdomain", "Firmen-Subdomain", { placeholder: "meinefirma" }), secret("apiKey", "API-Schlüssel")],
      { url: "https://api.bamboohr.com/api/gateway.php/{subdomain}/v1/meta/users", auth: "basic", user: "{apiKey}", pass: "x" }),
    docsUrl: "https://documentation.bamboohr.com/docs/getting-started",
    setup: keySteps("BambooHR → Profilbild → API-Schlüssel → neuen Schlüssel hinzufügen."),
    verified: false, keywords: ["hr", "personal"],
  },
  {
    id: "join", name: "JOIN", color: "#2f4a9e",
    description: "Kostenlose Stellenanzeigen auf vielen Jobbörsen – Bewerbungen per API abrufen.",
    auth: bearer("API-Token"),
    docsUrl: "https://join.com/",
    setup: keySteps("JOIN → Einstellungen → Integrationen → API-Token erzeugen."),
    verified: false, keywords: ["recruiting", "bewerbung", "stellenanzeige"],
  },
  {
    id: "papershift", name: "Papershift", color: "#00a6e0",
    description: "Dienstplanung und Zeiterfassung aus Karlsruhe – Schichten per API-Token.",
    auth: bearer("API-Token"),
    docsUrl: "https://www.papershift.com/",
    setup: keySteps("Papershift → Einstellungen → API → Token erstellen."),
    verified: false, keywords: ["dienstplan", "schicht", "zeiterfassung"],
  },
]);
