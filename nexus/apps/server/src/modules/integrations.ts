/** Business-Modul „integrations“ – Routen + Claude-Werkzeuge. Wird vom Modul-Agenten gefüllt. */
import type { FastifyInstance } from "fastify";
import type { ToolDef } from "../lib/tools.js";

export async function routes(_app: FastifyInstance) {}
export const tools: ToolDef[] = [];
