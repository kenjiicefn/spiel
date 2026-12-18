/** Business-Modul „team“: Team-Arbeit (Aufgabe ↔ Code-Kanal/Branch, Team-Stand, Konflikt-Warnung) und Team-Stand (Feed, Anwesenheit, Claude-Aktivität, Rückblick, Übergabe). Code in ./team/. */
import type { ToolDef } from "../lib/tools.js";
import { tools as workTools } from "./team/tools.js";
import { standTools } from "./team/standTools.js";
export { routes } from "./team/routes.js";
export const tools: ToolDef[] = [...workTools, ...standTools];
