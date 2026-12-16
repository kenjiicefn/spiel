/** REST-Routen der Berichte. Jede Route prüft Mitgliedschaft/Rechte (makeCtx); Kennzahlen werden mit den Rechten der Person gerechnet. */
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { requireUser } from "../../lib/auth.js";
import { HttpError } from "../../lib/access.js";
import * as dash from "./dashboards.js";
import { makeCtx, runMetrics } from "./service.js";
import { METRICS, METRIC_BY_ID, GROUP_LABEL, PRESETS, isPreset, kindsFor, resolveRange, resultToCsvRows, toCsv, rangeText, type MetricResult, type Preset } from "./logic.js";

const rangeInput = z.object({
  preset: z.string().max(20).default("30d"),
  from: z.string().max(10).optional(),
  to: z.string().max(10).optional(),
});
export function parseRange(b: { preset: string; from?: string; to?: string }) {
  const preset: Preset = isPreset(b.preset) ? b.preset : "30d";
  try { return resolveRange(preset, { from: b.from, to: b.to }); }
  catch (e) { throw new HttpError(400, (e as Error).message); }
}
const queryInput = rangeInput.extend({ metrics: z.array(z.string().max(60)).min(1).max(30) });

// Einfache Drossel je Person: die Berechnung ist aufwendiger als normale Lesezugriffe
const hits = new Map<string, number[]>();
function throttle(uid: string, max = 120, bucket = "query") {
  const key = `${bucket}:${uid}`;
  const now = Date.now(), arr = (hits.get(key) ?? []).filter((t) => now - t < 60_000);
  if (arr.length >= max) throw new HttpError(429, "Zu viele Abfragen – bitte warte einen Moment.");
  arr.push(now); hits.set(key, arr);
  if (hits.size > 5000) for (const [k, v] of hits) if (!v.some((t) => now - t < 60_000)) hits.delete(k);
}

export async function routes(app: FastifyInstance) {
  dash.startScheduler();
  const P = "/api/guilds/:gid/reports";
  const who = async (req: any) => { const uid = await requireUser(req); return { uid, gid: (req.params as any).gid as string }; };

  app.get(`${P}/metrics`, async (req) => {
    const { uid, gid } = await who(req);
    await makeCtx(uid, gid);
    return { metrics: METRICS.map((m) => ({ ...m, kinds: kindsFor(m), groupLabel: GROUP_LABEL[m.group] })), presets: PRESETS };
  });

  app.post(`${P}/query`, async (req) => {
    const { uid, gid } = await who(req);
    throttle(uid);
    const b = queryInput.parse(req.body ?? {});
    const ctx = await makeCtx(uid, gid);
    const range = parseRange(b);
    return { range, results: await runMetrics(ctx, b.metrics, range) };
  });

  /** CSV-Export (Semikolon, UTF-8 mit BOM) – dieselben Rechte wie die Abfrage. */
  app.post(`${P}/export`, async (req) => {
    const { uid, gid } = await who(req);
    throttle(uid, 30, "export");
    const b = queryInput.parse(req.body ?? {});
    const ctx = await makeCtx(uid, gid);
    const range = parseRange(b);
    const res = await runMetrics(ctx, b.metrics, range);
    const rows: (string | number | null)[][] = [["Bericht", rangeText(range)], []];
    for (const id of [...new Set(b.metrics)]) {
      const def = METRIC_BY_ID.get(id), r = res[id] as MetricResult | undefined;
      if (!def || !r || !("total" in r)) continue;
      rows.push([def.label], ...resultToCsvRows(def, r), []);
    }
    return { filename: `bericht-${range.from}_${range.to}.csv`, csv: toCsv(rows) };
  });

  // Dashboards
  app.get(`${P}/dashboards`, async (req) => { const { uid, gid } = await who(req); return dash.listDashboards(uid, gid); });
  app.post(`${P}/dashboards`, async (req) => { const { uid, gid } = await who(req); return dash.createDashboard(uid, gid, req.body); });
  app.get(`${P}/dashboards/:did`, async (req) => { const { uid, gid } = await who(req); return dash.getDashboard(uid, gid, (req.params as any).did); });
  app.patch(`${P}/dashboards/:did`, async (req) => { const { uid, gid } = await who(req); return dash.updateDashboard(uid, gid, (req.params as any).did, req.body); });
  app.delete(`${P}/dashboards/:did`, async (req) => { const { uid, gid } = await who(req); return dash.deleteDashboard(uid, gid, (req.params as any).did); });
  app.post(`${P}/dashboards/:did/duplicate`, async (req) => { const { uid, gid } = await who(req); return dash.duplicateDashboard(uid, gid, (req.params as any).did); });

  // Geplanter Versand
  app.get(`${P}/schedules`, async (req) => { const { uid, gid } = await who(req); return dash.listSchedules(uid, gid); });
  app.post(`${P}/schedules`, async (req) => { const { uid, gid } = await who(req); return dash.createSchedule(uid, gid, req.body); });
  app.patch(`${P}/schedules/:sid`, async (req) => { const { uid, gid } = await who(req); return dash.updateSchedule(uid, gid, (req.params as any).sid, req.body); });
  app.delete(`${P}/schedules/:sid`, async (req) => { const { uid, gid } = await who(req); return dash.deleteSchedule(uid, gid, (req.params as any).sid); });
  app.post(`${P}/schedules/:sid/run`, async (req) => {
    const { uid, gid } = await who(req);
    throttle(uid, 10, "run");
    const s = (await dash.listSchedules(uid, gid)).find((x) => x.id === (req.params as any).sid);
    if (!s) throw new HttpError(404, "Versandplan nicht gefunden");
    if (s.created_by !== uid) throw new HttpError(403, "Nur die Person, die den Plan angelegt hat, kann ihn jetzt auslösen");
    const r = await dash.deliverSchedule(s.id);
    if (!r.ok) throw new HttpError(400, r.error ?? "Versand fehlgeschlagen");
    return { ok: true };
  });
}
