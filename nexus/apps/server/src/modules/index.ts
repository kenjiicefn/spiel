/** Registry der Business-Module. Jedes Modul exportiert `routes` (Fastify-Plugin) und `tools` (Claude-Werkzeuge). */
import * as work from "./work.js";
import * as crm from "./crm.js";
import * as calendar from "./calendar.js";
import * as integrations from "./integrations.js";
import * as team from "./team.js";
import * as search from "../routes/search.js";

export const MODULES = [work, crm, calendar, integrations, team, search];
