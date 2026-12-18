/**
 * Metrik-Katalog für automatische Key Results. Jede Kennzahl verweist auf eine bestehende Kennzahl der Berichte (reports/service.ts → runMetric),
 * die ihrerseits die Zahlen der Module Rechnungen, CRM und Aufgaben liefert – hier steht keine eigene Abfrage-Logik (Ausnahme: `customers`, siehe service.ts).
 */
export type KrUnit = "count" | "cents";
export interface KrMetric {
  id: string; label: string; description: string; unit: KrUnit;
  /** period = Summe im Zeitraum des Ziels; snapshot = aktueller Stand (unabhängig vom Zeitraum) */
  mode: "period" | "snapshot";
  /** Kennzahl-ID in den Berichten; null = eigene Zählung (siehe service) */
  report: string | null;
  group: "finance" | "crm" | "tasks";
}

export const KR_METRICS: KrMetric[] = [
  { id: "revenue_paid", label: "Umsatz (bezahlte Rechnungen)", description: "Netto-Summe der im Zeitraum bezahlten Rechnungen", unit: "cents", mode: "period", report: "revenue", group: "finance" },
  { id: "outstanding", label: "Offene Posten", description: "Aktuell offene, versendete Rechnungen (brutto)", unit: "cents", mode: "snapshot", report: "outstanding_by_customer", group: "finance" },
  { id: "deals_won_value", label: "Gewonnene Deals (Wert)", description: "Wert der im Zeitraum gewonnenen Deals", unit: "cents", mode: "period", report: "deals_won_value", group: "crm" },
  { id: "deals_won_count", label: "Gewonnene Deals (Anzahl)", description: "Anzahl der im Zeitraum gewonnenen Deals", unit: "count", mode: "period", report: "deals_won", group: "crm" },
  { id: "pipeline_open", label: "Pipeline (offen)", description: "Summe aller offenen Deals – aktueller Stand", unit: "cents", mode: "snapshot", report: "pipeline_by_stage", group: "crm" },
  { id: "pipeline_weighted", label: "Pipeline (gewichtet)", description: "Offene Deals, gewichtet mit der Abschlusswahrscheinlichkeit – aktueller Stand", unit: "cents", mode: "snapshot", report: "pipeline_weighted", group: "crm" },
  { id: "customers", label: "Kundenzahl", description: "Anzahl der Firmen im CRM – aktueller Stand", unit: "count", mode: "snapshot", report: null, group: "crm" },
  { id: "tasks_done", label: "Aufgaben erledigt", description: "Im Zeitraum erledigte Aufgaben", unit: "count", mode: "period", report: "tasks_done", group: "tasks" },
  { id: "tasks_open", label: "Offene Aufgaben", description: "Aktuell offene Aufgaben – aktueller Stand", unit: "count", mode: "snapshot", report: "tasks_open_by_status", group: "tasks" },
  { id: "tasks_overdue", label: "Überfällige Aufgaben", description: "Aktuell überfällige Aufgaben – aktueller Stand", unit: "count", mode: "snapshot", report: "tasks_overdue_by_assignee", group: "tasks" },
];
export const KR_METRIC_BY_ID = new Map(KR_METRICS.map((m) => [m.id, m]));
