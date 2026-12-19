/**
 * Anbieter-Registry für den Konnektoren-Hub. Einträge liegen je Kategorie unter ./providers/*.ts,
 * gemeinsame Bausteine in ./providers/kit.ts, Typen in ./providers/types.ts.
 * Endpunkte nach bestem Wissen (Stand Ende 2026). `verified: false` = URL/Version/Scope-Namen bitte beim Einrichten
 * gegen die Doku des Anbieters prüfen.
 */
import { CATEGORIES, type Auth, type ProviderDef } from "./providers/types.js";
import { sigLabel } from "./providers/kit.js";
import payments from "./providers/payments.js";
import accounting from "./providers/accounting.js";
import commerce from "./providers/commerce.js";
import shipping from "./providers/shipping.js";
import social from "./providers/social.js";
import marketing from "./providers/marketing.js";
import crm from "./providers/crm.js";
import productivity from "./providers/productivity.js";
import storage from "./providers/storage.js";
import calendar from "./providers/calendar.js";
import communication from "./providers/communication.js";
import support from "./providers/support.js";
import forms from "./providers/forms.js";
import automation from "./providers/automation.js";
import analytics from "./providers/analytics.js";
import dev from "./providers/dev.js";
import media from "./providers/media.js";
import ai from "./providers/ai.js";
import legal from "./providers/legal.js";
import hr from "./providers/hr.js";

export * from "./providers/types.js";

export const PROVIDERS: ProviderDef[] = [
  ...payments, ...accounting, ...commerce, ...shipping, ...social, ...marketing, ...crm, ...productivity, ...storage, ...calendar,
  ...communication, ...support, ...forms, ...automation, ...analytics, ...dev, ...media, ...ai, ...legal, ...hr,
];
export const CATEGORY_LIST = [...CATEGORIES];

export const providerById = new Map(PROVIDERS.map((p) => [p.id, p]));

/** Kachel-Initialen: eigene `mono` oder aus dem Namen („Google Drive“ → „GD“, „Stripe“ → „S“). */
export function monogram(p: Pick<ProviderDef, "name" | "mono">): string {
  if (p.mono) return p.mono;
  const words = p.name.replace(/\(.*?\)/g, "").split(/[\s\-–&.]+/).filter((w) => /^[\p{L}\d]/u.test(w));
  if (words.length >= 2 && words[1].length > 2) return (words[0][0] + words[1][0]).toUpperCase();
  return words[0]?.[0]?.toUpperCase() ?? "?";
}

/** Öffentliche Sicht (ohne interne Felder wie Testkonfiguration). */
export function publicProvider(p: ProviderDef) {
  const a: any = p.auth;
  return {
    id: p.id, name: p.name, category: p.category, color: p.color, icon: p.icon, mono: monogram(p), description: p.description, capabilities: p.capabilities,
    authType: a.type as Auth["type"], scope: p.scope ?? "guild", docsUrl: p.docsUrl, setup: p.setup, verified: p.verified, popular: !!p.popular,
    fields: a.type === "apikey" ? a.fields : undefined,
    urlParams: a.type === "oauth2" ? a.urlParams ?? [] : undefined,
    scopes: a.type === "oauth2" ? a.scopes : undefined,
    pkce: a.type === "oauth2" ? !!a.pkce : a.type === "custom_oauth2" ? true : undefined,
    hasTest: a.type === "apikey" ? !!a.test : undefined,
    webhook: p.webhook ? {
      signature: p.webhook.signature, events: p.webhook.events.map(({ type, label, markPaid }) => ({ type, label, ...(markPaid ? { markPaid } : {}) })),
      secretFrom: p.webhook.secretFrom, secretHint: p.webhook.secretHint, verifyLabel: sigLabel(p.webhook),
    } : undefined,
    socialPlatforms: p.socialPlatforms, keywords: p.keywords ?? [],
  };
}
