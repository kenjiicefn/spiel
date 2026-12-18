/** Globale Suche: GET /api/guilds/:gid/search?q=&types=&limit= + Claude-Werkzeug `search_workspace`. */
import type { FastifyInstance } from "fastify";
import { requireUser } from "../lib/auth.js";
import { HttpError, bad } from "../lib/access.js";
import { searchGuild, type SearchHit } from "../lib/search.js";
import { SEARCH_RATE, SEARCH_TYPES } from "../lib/searchLogic.js";
import { AttemptLimiter } from "../lib/authSecurity.js";
import type { ToolDef } from "../lib/tools.js";

/** Pro Nutzer begrenzt (zusätzlich zum globalen Limit des Servers): jede Anfrage zählt. */
export const searchLimiter = new AttemptLimiter({ user: { ...SEARCH_RATE } });
export function takeSearchSlot(userId: string) {
  const wait = searchLimiter.check({ user: userId });
  if (wait > 0) throw new HttpError(429, `Zu viele Suchanfragen – bitte warte ${wait} Sekunden.`);
  searchLimiter.fail({ user: userId });
}

export async function routes(app: FastifyInstance) {
  app.get("/api/guilds/:gid/search", async (req, reply) => {
    const uid = await requireUser(req);
    const { gid } = req.params as { gid: string };
    const q = req.query as { q?: string; types?: string; limit?: string };
    if (typeof q.q === "string" && q.q.length > 500) throw bad("Suchbegriff zu lang");
    takeSearchSlot(uid);
    reply.header("Cache-Control", "private, no-store");
    return searchGuild(uid, gid, { q: q.q, types: q.types, limit: q.limit });
  });
}

const text = (segs: { t: string }[]) => segs.map((s) => s.t).join("");
const slim = (h: SearchHit) => ({
  type: h.type, id: h.id, title: text(h.title), subtitle: h.subtitle, snippet: text(h.snippet) || undefined, at: h.at ?? undefined,
  open: h.nav,
});

export const tools: ToolDef[] = [
  {
    name: "search_workspace",
    description: "Durchsucht den ganzen Server auf einmal (nur Lesen, mit den Rechten des Nutzers): Nachrichten, Aufgaben, Firmen, Kontakte, Deals, Angebote/Rechnungen, Termine, Wiki-Seiten, Dateien (Name + Textinhalt), Datenbankzeilen, Mitglieder und Kanäle. Mehrere Wörter werden UND-verknüpft. Mit `types` auf Bereiche einschränken (z. B. \"task,kunden\").",
    input_schema: {
      type: "object",
      properties: {
        query: { type: "string", description: "Suchbegriff(e)" },
        types: { type: "string", description: `Optional, kommagetrennt: ${SEARCH_TYPES.join(", ")} (auch deutsch: aufgaben, kunden, rechnungen, termine, dateien …)` },
        limit: { type: "number", description: "Treffer pro Bereich (1–50, Standard 6; bei einem einzelnen Bereich 25)" },
        guild_id: { type: "string", description: "Server-ID (optional, Standard: aktueller Server)" },
      },
      required: ["query"],
    },
    run: async (ctx, i) => {
      const gid = (i.guild_id ?? ctx.guildId) as string | undefined;
      if (!gid) throw bad("guild_id fehlt");
      takeSearchSlot(ctx.userId);
      const r = await searchGuild(ctx.userId, gid, { q: i.query, types: i.types, limit: i.limit });
      return { query: r.q, total: r.results.length, counts: r.counts, results: r.results.map(slim), ...(r.skipped.length ? { hinweis: `Bereiche ohne Berechtigung übersprungen: ${r.skipped.join(", ")}` } : {}) };
    },
  },
];
