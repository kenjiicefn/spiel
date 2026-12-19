/**
 * Connectors: any remote MCP server (Notion, Slack, Shopify, Gmail bridges, your own …), outgoing webhooks,
 * and the workspace's Anthropic API key. Secrets are encrypted at rest.
 */
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { sql } from "./db.js";
import { encrypt, decrypt } from "./crypto.js";
import type { ToolDef } from "./tools.js";
import { config } from "./config.js";

export interface McpConfig { url: string; headers?: Record<string, string>; requireApproval?: boolean }
export interface WebhookOutConfig { url: string; events: string[]; secret?: string }

export async function saveConnector(cid: string, guildId: string, kind: string, name: string, cfg: unknown) {
  await sql`INSERT INTO connectors (id, guild_id, kind, name, config) VALUES (${cid}, ${guildId}, ${kind}, ${name}, ${encrypt(JSON.stringify(cfg))})
    ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, config = EXCLUDED.config`;
  clients.delete(cid);
}

export async function listConnectors(guildId: string) {
  const rows = await sql`SELECT * FROM connectors WHERE guild_id = ${guildId} ORDER BY created_at`;
  return rows.map((r) => {
    const cfg = JSON.parse(decrypt(r.config));
    // never send secrets back to the browser
    const safe = r.kind === "mcp" ? { url: cfg.url, requireApproval: !!cfg.requireApproval, hasHeaders: !!cfg.headers && Object.keys(cfg.headers).length > 0 }
      : r.kind === "webhook_out" ? { url: cfg.url, events: cfg.events }
      : r.kind === "anthropic" ? { configured: true, model: cfg.model ?? config.claudeModel } : {};
    return { id: r.id, kind: r.kind, name: r.name, config: safe, created_at: r.created_at };
  });
}

export async function connectorConfig<T>(guildId: string, kind: string): Promise<{ id: string; name: string; cfg: T }[]> {
  const rows = await sql`SELECT * FROM connectors WHERE guild_id = ${guildId} AND kind = ${kind}`;
  return rows.map((r) => ({ id: r.id, name: r.name, cfg: JSON.parse(decrypt(r.config)) as T }));
}

export async function anthropicSettings(guildId: string): Promise<{ apiKey: string; model: string } | null> {
  const [c] = await connectorConfig<{ apiKey: string; model?: string }>(guildId, "anthropic");
  const apiKey = c?.cfg.apiKey || config.anthropicApiKey;
  return apiKey ? { apiKey, model: c?.cfg.model || config.claudeModel } : null;
}

const clients = new Map<string, { client: Client; at: number }>();

async function mcpClient(id: string, cfg: McpConfig): Promise<Client> {
  const cached = clients.get(id);
  if (cached && Date.now() - cached.at < 10 * 60_000) return cached.client;
  const client = new Client({ name: "nexus", version: "0.1.0" });
  const transport = new StreamableHTTPClientTransport(new URL(cfg.url), { requestInit: { headers: cfg.headers ?? {} } });
  await client.connect(transport);
  clients.set(id, { client, at: Date.now() });
  return client;
}

const safeName = (s: string) => s.replace(/[^a-zA-Z0-9_-]/g, "_");

/** Tools exposed by all MCP connectors of a guild, namespaced as <connector>__<tool>. */
export async function connectorTools(guildId: string): Promise<ToolDef[]> {
  const out: ToolDef[] = [];
  for (const c of await connectorConfig<McpConfig>(guildId, "mcp")) {
    try {
      const client = await mcpClient(c.id, c.cfg);
      const { tools } = await client.listTools();
      for (const t of tools) {
        out.push({
          name: `${safeName(c.name).slice(0, 20)}__${safeName(t.name)}`.slice(0, 64),
          description: `[Konnektor ${c.name}] ${t.description ?? ""}`.slice(0, 1000),
          input_schema: (t.inputSchema as any) ?? { type: "object", properties: {} },
          needsApproval: !!c.cfg.requireApproval,
          run: async (_ctx, input) => {
            const r = await client.callTool({ name: t.name, arguments: input });
            return r.content;
          },
        });
      }
    } catch (e) {
      console.warn(`MCP-Konnektor ${c.name} nicht erreichbar:`, (e as Error).message);
    }
  }
  return out;
}

export async function testMcp(cfg: McpConfig) {
  const client = new Client({ name: "nexus-test", version: "0.1.0" });
  await client.connect(new StreamableHTTPClientTransport(new URL(cfg.url), { requestInit: { headers: cfg.headers ?? {} } }));
  const { tools } = await client.listTools();
  await client.close();
  return tools.map((t) => t.name);
}

/** Fire outgoing webhooks for workspace events (message.create, row.create …). */
export async function fireWebhooks(guildId: string, event: string, payload: unknown) {
  for (const c of await connectorConfig<WebhookOutConfig>(guildId, "webhook_out")) {
    if (!c.cfg.events.includes(event) && !c.cfg.events.includes("*")) continue;
    fetch(c.cfg.url, {
      method: "POST", headers: { "Content-Type": "application/json", ...(c.cfg.secret ? { "X-Nexus-Secret": c.cfg.secret } : {}) },
      body: JSON.stringify({ event, guildId, payload, at: new Date().toISOString() }),
    }).catch((e) => console.warn("Webhook fehlgeschlagen:", e.message));
  }
}
