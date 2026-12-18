/** Registry der Business-Module. Jedes Modul exportiert `routes` (Fastify-Plugin) und `tools` (Claude-Werkzeuge). */
import * as work from "./work.js";
import * as crm from "./crm.js";
import * as calendar from "./calendar.js";
import * as integrations from "./integrations.js";
import * as team from "./team.js";
import * as forms from "./forms.js";
import * as reports from "./reports.js";
import * as automations from "./automations.js";
import * as backup from "./backup.js";
import * as mail from "./mail.js";
import * as meetings from "./meetings.js";
import * as agents from "./agents.js";
import * as assist from "./assist.js";
import * as goals from "./goals.js";
import * as collab from "./collab.js";
import * as search from "../routes/search.js";

export const MODULES = [work, crm, calendar, integrations, team, forms, reports, automations, backup, mail, meetings, agents, search, assist, goals, collab];
