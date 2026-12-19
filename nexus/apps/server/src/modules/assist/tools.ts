/** Claude-Werkzeuge für Assist: nur lesend (Katalog). Die Aktionen selbst startet immer ein Mensch per Klick – Claude startet kein Claude. */
import type { ToolDef } from "../../lib/tools.js";
import { ACTIONS } from "./actions.js";

export const tools: ToolDef[] = [
  {
    name: "assist_list_actions",
    description: "Listet die Claude-Schnellaktionen („Assist“), die die Person in Nexus per Klick direkt in den Modulen auslösen kann (Rechnungsentwurf, Zahlungserinnerung, Antwortentwurf, Aufgaben aus Protokoll …). Zum Erklären, wo was zu finden ist – du kannst sie nicht selbst starten.",
    input_schema: { type: "object", properties: {} },
    run: async () => ({ aktionen: ACTIONS.map((a) => ({ id: a.id, modul: a.module, name: a.label, beschreibung: a.description, mit_uebernahme: !!a.apply })) }),
  },
];
