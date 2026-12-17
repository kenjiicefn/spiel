/**
 * /mcp-agent: Werkzeug-Zugang eines laufenden Agenten-Auftrags (nur im Speicher gültig, gleiches Geheimnis wie /mcp).
 * Der Agent sieht nur die Werkzeuge, die sein Admin freigegeben hat; jedes läuft mit den Rechten der auslösenden Person
 * (nie mehr), nur in diesem Server, mit Freigabepflicht für Außenwirkung und Eintrag im Aktionslog des Agenten.
 */
import type { FastifyInstance } from "fastify";
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { ListToolsRequestSchema, CallToolRequestSchema } from "@modelcontextprotocol/sdk/types.js";
import { sql } from "../../lib/db.js";
import { aboMcpAuth } from "../../lib/claudeAbo.js";
import type { ToolCtx, ToolDef } from "../../lib/tools.js";
import { toolAllowed, requiresApproval, NOTE_MAX } from "./logic.js";
import * as svc from "./service.js";

const OWN_TOOLS: ToolDef[] = [
  {
    name: "agent_remember",
    description: `Merkt dir dauerhaft eine kurze Notiz (max. ${NOTE_MAX} Zeichen) in deinem Gedächtnis. Menschen können sie einsehen, ändern und löschen. Keine Passwörter, Zugangsdaten oder sensiblen Personendaten.`,
    input_schema: { type: "object", properties: { text: { type: "string", description: "Die Notiz, ein bis zwei Sätze" } }, required: ["text"] },
    run: async () => null,
  },
  {
    name: "agent_forget",
    description: "Löscht eine Notiz aus deinem Gedächtnis (Nummer wie in der Liste „Dein Gedächtnis“).",
    input_schema: { type: "object", properties: { number: { type: "number", description: "Nummer der Notiz (1 = erste)" } }, required: ["number"] },
    run: async () => null,
  },
];

/** Eingaben, die auf einen anderen Server zeigen, werden abgelehnt (der Agent arbeitet nur in seinem Server). */
async function sameGuild(guildId: string, input: any) {
  if (input?.guild_id && String(input.guild_id) !== guildId) throw new Error("Dieser Agent arbeitet nur im eigenen Server");
  for (const k of ["channel_id", "table_id"] as const) {
    const v = input?.[k];
    if (typeof v !== "string" || !v) continue;
    if (k === "channel_id") { const [c] = await sql`SELECT guild_id FROM channels WHERE id = ${v}`; if (c && c.guild_id !== guildId) throw new Error("Dieser Kanal gehört zu einem anderen Server"); }
    else { const [t] = await sql`SELECT guild_id FROM db_tables WHERE id = ${v}`.catch(() => [undefined]); if (t && t.guild_id && t.guild_id !== guildId) throw new Error("Diese Tabelle gehört zu einem anderen Server"); }
  }
}

function build(a: svc.AgentRow, userId: string, job: { guildId: string | null; channelId: string; toolCalls: number; runId?: string }, all: ToolDef[]) {
  const cfg = { access: a.access, denied: a.denied_tools };
  const allowed = all.filter((t) => toolAllowed(cfg, t.name));
  const own = a.memory_enabled ? OWN_TOOLS : [];
  const byName = new Map([...allowed, ...own].map((t) => [t.name, t]));
  const server = new Server({ name: "nexus", version: "0.1.0" }, { capabilities: { tools: {} } });
  server.setRequestHandler(ListToolsRequestSchema, async () => ({ tools: [...byName.values()].map((t) => ({ name: t.name, description: t.description, inputSchema: t.input_schema })) }));
  server.setRequestHandler(CallToolRequestSchema, async (req) => {
    const name = req.params.name;
    const args: any = req.params.arguments ?? {};
    const fail = (text: string) => ({ isError: true, content: [{ type: "text" as const, text }] });
    const tool = byName.get(name);
    if (!tool) { await svc.log(a.id, { kind: "blocked", runId: job.runId, userId, channelId: job.channelId, tool: name, ok: false, summary: `Nicht freigegebenes Werkzeug abgelehnt: ${name}` }); return fail(`Das Werkzeug ${name} ist für diesen Agenten nicht freigegeben`); }
    const { checkToolInput } = await import("../../lib/tools.js");
    const bad = checkToolInput(tool, args);
    if (bad) return fail(bad);
    job.toolCalls++;
    const ctx: ToolCtx = { userId, actorId: a.user_id, guildId: job.guildId ?? undefined, channelId: job.channelId, viaAgent: true };
    try {
      if (name === "agent_remember") {
        const nid = await svc.addNote(a, String(args.text), { userId, agent: true, channelId: job.channelId });
        await svc.log(a.id, { kind: "memory", runId: job.runId, userId, channelId: job.channelId, summary: `Gemerkt: ${String(args.text).trim().slice(0, 160)}` });
        return { content: [{ type: "text" as const, text: JSON.stringify({ ok: true, id: nid }) }] };
      }
      if (name === "agent_forget") {
        const notes = (await svc.visibleNotes(userId, a, false, true));
        const n = notes[Math.round(Number(args.number)) - 1];
        if (!n) return fail("Diese Nummer gibt es nicht in deinem Gedächtnis");
        await sql`DELETE FROM agent_memory WHERE id = ${n.id}`;
        await svc.log(a.id, { kind: "memory", runId: job.runId, userId, channelId: job.channelId, summary: `Vergessen: ${n.text.slice(0, 160)}` });
        return { content: [{ type: "text" as const, text: JSON.stringify({ ok: true, removed: n.text }) }] };
      }
      await sameGuild(a.guild_id, args);
      let out: unknown;
      if (requiresApproval({ requireApproval: a.require_approval }, tool)) out = await svc.requestAgentApproval(a, ctx, tool, args, job.runId);
      else {
        out = await tool.run(ctx, args);
        await svc.log(a.id, { kind: "tool", runId: job.runId, userId, channelId: job.channelId, tool: name, summary: svc.summarizeInput(args) });
      }
      return { content: [{ type: "text" as const, text: JSON.stringify(out, null, 2) }] };
    } catch (e) {
      const msg = (e as Error).message;
      await svc.log(a.id, { kind: "tool", runId: job.runId, userId, channelId: job.channelId, tool: name, ok: false, summary: `${svc.summarizeInput(args)} → ${msg}` });
      return fail(msg);
    }
  });
  return server;
}

export async function mcpRoutes(app: FastifyInstance) {
  const handler = async (req: any, reply: any) => {
    const auth = req.headers.authorization as string | undefined;
    const raw = auth?.startsWith("Bearer ") ? auth.slice(7) : undefined;
    const abo = aboMcpAuth(raw);
    if (!abo?.job.agentId || !abo.job.guildId) { reply.code(401).header("WWW-Authenticate", "Bearer").send({ error: "Zugang ungültig oder abgelaufen" }); return; }
    const a = await svc.getAgent(abo.job.agentId).catch(() => null);
    if (!a || !a.enabled || a.guild_id !== abo.job.guildId) { reply.code(401).send({ error: "Agent nicht verfügbar" }); return; }
    const { tools } = await import("../../lib/tools.js");
    const server = build(a, abo.userId, abo.job, tools);
    const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
    reply.hijack();
    reply.raw.on("close", () => { transport.close(); server.close(); });
    await server.connect(transport);
    await transport.handleRequest(req.raw, reply.raw, req.body);
  };
  app.post("/mcp-agent", handler);
  app.get("/mcp-agent", handler);
  app.delete("/mcp-agent", handler);
}
