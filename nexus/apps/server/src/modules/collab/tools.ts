/** Claude-Werkzeug der Live-Zusammenarbeit: wer arbeitet gerade an einer Seite/Tabelle? Läuft mit den Rechten der fragenden Person. */
import type { ToolDef } from "../../lib/tools.js";
import { bad } from "../../lib/access.js";
import { authorize, peersOf } from "./rooms.js";

export const tools: ToolDef[] = [
  {
    name: "collab_who_is_here",
    description: "Zeigt, wer gerade (live) in einer Wiki-Seite oder Datenbank-Tabelle ist und wer dort bearbeitet (inkl. Abschnitt). Hilfreich, bevor du etwas änderst, damit du niemandem in die Quere kommst. Nur für Personen mit Leserecht.",
    input_schema: { type: "object", properties: { doc_id: { type: "string", description: "ID der Wiki-Seite" }, table_id: { type: "string", description: "ID der Tabelle" } } },
    run: async (ctx, i) => {
      const kind = i?.doc_id ? "doc" : i?.table_id ? "table" : null;
      if (!kind) throw bad("doc_id oder table_id fehlt");
      const id = String(i.doc_id ?? i.table_id);
      await authorize(ctx.userId, kind, id);
      const byUser = new Map<string, { name: string; editing: boolean; section: string | null }>();
      for (const p of peersOf(kind, id)) {
        const cur = byUser.get(p.userId);
        byUser.set(p.userId, { name: p.name, editing: (cur?.editing ?? false) || p.editing, section: p.section ?? cur?.section ?? null });
      }
      return { kind, id, people: [...byUser.values()] };
    },
  },
];
