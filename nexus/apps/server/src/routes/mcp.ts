/**
 * Remote MCP endpoint: lets Claude Code / claude.ai sessions of every team member work directly
 * in the workspace (messages, tables, files, docs). Auth: "Authorization: Bearer nx_…" API token.
 */
import type { FastifyInstance } from "fastify";
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { ListToolsRequestSchema, CallToolRequestSchema } from "@modelcontextprotocol/sdk/types.js";
import { userFromToken } from "../lib/auth.js";
import { tools, toolByName, checkToolInput } from "../lib/tools.js";

function buildServer(userId: string) {
  const server = new Server({ name: "nexus", version: "0.1.0" }, { capabilities: { tools: {} } });
  server.setRequestHandler(ListToolsRequestSchema, async () => ({
    tools: tools.map((t) => ({ name: t.name, description: t.description, inputSchema: t.input_schema })),
  }));
  server.setRequestHandler(CallToolRequestSchema, async (req) => {
    const tool = toolByName.get(req.params.name);
    if (!tool) return { isError: true, content: [{ type: "text", text: `Unbekanntes Werkzeug ${req.params.name}` }] };
    const bad = checkToolInput(tool, req.params.arguments ?? {});
    if (bad) return { isError: true, content: [{ type: "text", text: bad }] };
    try {
      const out = await tool.run({ userId, actorId: userId, viaAgent: false }, req.params.arguments ?? {});
      return { content: [{ type: "text", text: JSON.stringify(out, null, 2) }] };
    } catch (e) {
      return { isError: true, content: [{ type: "text", text: (e as Error).message }] };
    }
  });
  return server;
}

export default async function mcpRoutes(app: FastifyInstance) {
  const handler = async (req: any, reply: any) => {
    const auth = req.headers.authorization as string | undefined;
    const uid = await userFromToken(auth?.startsWith("Bearer ") ? auth.slice(7) : (req.query as any)?.token);
    if (!uid) { reply.code(401).header("WWW-Authenticate", "Bearer").send({ error: "API-Token fehlt oder ungültig" }); return; }
    const server = buildServer(uid);
    const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
    reply.hijack();
    reply.raw.on("close", () => { transport.close(); server.close(); });
    await server.connect(transport);
    await transport.handleRequest(req.raw, reply.raw, req.body);
  };
  app.post("/mcp", handler);
  app.get("/mcp", handler);
  app.delete("/mcp", handler);
}
