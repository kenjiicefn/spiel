/**
 * Team-Arbeit – reine Logik (ohne Datenbank/Prozesse, daher gut testbar):
 * Zustandsübergänge, Rechteprüfung für Übergabe/Start/Abschluss, Dateinamen-Normalisierung, Konflikterkennung, Text des Arbeitsauftrags.
 * Es werden ausschließlich Metadaten (Dateinamen) verglichen – nie Dateiinhalte.
 */
import { cleanRelPath, redact, HANDOVER_FILE } from "../../lib/codeChannelLogic.js";

export const WORK_STATES = ["handed_over", "working", "finished", "released"] as const;
export type WorkState = (typeof WORK_STATES)[number];
export const ACTIVE_STATES: WorkState[] = ["handed_over", "working"];
export const isActive = (s: string) => s === "handed_over" || s === "working";

export const STATE_LABEL: Record<WorkState, string> = { handed_over: "übergeben", working: "in Arbeit", finished: "abgeschlossen", released: "zurückgegeben" };

const NEXT: Record<WorkState, WorkState[]> = {
  handed_over: ["working", "finished", "released"],
  working: ["finished", "released", "working"],
  finished: ["handed_over", "working"],      // erneut öffnen
  released: ["handed_over", "working"],
};
export const canTransition = (from: WorkState | null, to: WorkState) => (from === null ? to === "handed_over" || to === "working" : NEXT[from].includes(to));

/** Dateien, die jede Person ändert (Übergabe-Datei) – sie würden ständig Fehlalarme auslösen. */
export const IGNORED_FILES = new Set<string>([HANDOVER_FILE]);

export function normalizeFiles(list: unknown, max = 500): string[] {
  if (!Array.isArray(list)) return [];
  const out = new Set<string>();
  for (const f of list) {
    if (typeof f !== "string") continue;
    let p = f.trim().replace(/\\/g, "/").replace(/^\.\//, "");
    try { p = cleanRelPath(p); } catch { continue; }
    if (IGNORED_FILES.has(p)) continue;
    out.add(p);
    if (out.size >= max) break;
  }
  return [...out].sort();
}

// ------------------------------------------------------------------ Rechte (Zuweisung)

export type Actor = { userId: string; isOwner: boolean; canWrite: boolean };
export type TaskLite = { assigneeId: string | null; status: string };

/** Wer darf die Aufgabe „an Claude übergeben“? Zugewiesene Person oder Besitzer, mit Schreibrecht, nur für offene Aufgaben. Gibt den Grund zurück, wenn nicht. */
export function handoverCheck(a: Actor, t: TaskLite): { ok: true; workerId: string } | { ok: false; reason: string } {
  if (!a.canWrite) return { ok: false, reason: "Du darfst hier keine Aufgaben bearbeiten." };
  if (t.status === "done" || t.status === "canceled") return { ok: false, reason: "Die Aufgabe ist schon abgeschlossen." };
  // Auch der Besitzer übergibt keine fremden Aufgaben: sie gehören dem Claude der zugewiesenen Person.
  if (t.assigneeId && t.assigneeId !== a.userId) return { ok: false, reason: "Die Aufgabe ist einer anderen Person zugewiesen – nur sie kann sie an ihr Claude übergeben (der Besitzer kann sie vorher neu zuweisen)." };
  // Ohne Zuweisung übernimmt die übergebende Person die Aufgabe selbst
  return { ok: true, workerId: t.assigneeId ?? a.userId };
}

/** Claude arbeitet nur an Aufgaben seiner Person: Start/Abschluss nur für die zugewiesene Person (auch der Besitzer übernimmt keine fremden Aufgaben). */
export function ownTaskCheck(userId: string, t: TaskLite): { ok: true } | { ok: false; reason: string } {
  if (t.assigneeId !== userId) return { ok: false, reason: t.assigneeId ? "Diese Aufgabe ist einer anderen Person zugewiesen – daran arbeitest du nicht." : "Diese Aufgabe ist niemandem zugewiesen – lass sie dir zuerst zuweisen." };
  if (t.status === "canceled") return { ok: false, reason: "Die Aufgabe wurde abgebrochen." };
  return { ok: true };
}

// ------------------------------------------------------------------ Konflikte

export type WorkEntry = { userId: string; taskId: string; taskKey: string; state: string; files: string[] };
export type Conflict = { file: string; userIds: string[]; taskIds: string[] };
export type TaskConflict = { taskId: string; userIds: string[] };

/** Dieselbe Datei bei zwei oder mehr verschiedenen Personen (nur aktive Aufgaben). Ergebnis: Dateiname + Personen, sortiert. */
export function detectConflicts(entries: WorkEntry[]): { files: Conflict[]; sameTask: TaskConflict[] } {
  const act = entries.filter((e) => isActive(e.state));
  const byFile = new Map<string, { users: Set<string>; tasks: Set<string> }>();
  for (const e of act) for (const f of new Set(e.files)) {
    const x = byFile.get(f) ?? { users: new Set(), tasks: new Set() };
    x.users.add(e.userId); x.tasks.add(e.taskId); byFile.set(f, x);
  }
  const files: Conflict[] = [];
  for (const [file, x] of byFile) if (x.users.size > 1) files.push({ file, userIds: [...x.users].sort(), taskIds: [...x.tasks].sort() });
  files.sort((a, b) => a.file.localeCompare(b.file));
  const byTask = new Map<string, Set<string>>();
  for (const e of act) { const s = byTask.get(e.taskId) ?? new Set(); s.add(e.userId); byTask.set(e.taskId, s); }
  const sameTask = [...byTask].filter(([, s]) => s.size > 1).map(([taskId, s]) => ({ taskId, userIds: [...s].sort() }));
  return { files, sameTask };
}

/** Nur Konflikte, an denen `userId` beteiligt ist (für die Warnung vor dem Pushen). */
export function conflictsFor(userId: string, c: { files: Conflict[]; sameTask: TaskConflict[] }) {
  return { files: c.files.filter((f) => f.userIds.includes(userId)), sameTask: c.sameTask.filter((t) => t.userIds.includes(userId)) };
}

// ------------------------------------------------------------------ Arbeitsauftrag

/** Akzeptanzkriterien: Checklisten-Zeilen der Beschreibung und Titel der Unteraufgaben. */
export function acceptanceCriteria(description: string, subtasks: { title: string; status?: string }[] = []): string[] {
  const out: string[] = [];
  for (const l of String(description ?? "").split("\n")) {
    const m = /^\s*[-*]\s+\[[ xX]\]\s+(.+)$/.exec(l);
    if (m) out.push(m[1].trim());
  }
  for (const s of subtasks) if (s.title) out.push(s.title.trim());
  return [...new Set(out)].slice(0, 30);
}

export function buildWorkOrder(o: { key: string; title: string; description: string; criteria: string[]; branch: string; base: string; note?: string; priority?: string | null; due?: string | null }): string {
  const crit = o.criteria.length ? o.criteria.map((c) => `- [ ] ${c}`).join("\n") : "- (keine festgelegt – frag nach, wenn etwas unklar ist)";
  const desc = String(o.description ?? "").trim();
  const text = `🧩 **Arbeitsauftrag ${o.key}: ${o.title}**

Arbeite an dieser Aufgabe im Repository auf deinem Arbeits-Branch \`${o.branch}\` (Basis: \`${o.base}\`).

**Beschreibung**
${desc ? desc.slice(0, 1800) : "(keine Beschreibung)"}

**Akzeptanzkriterien**
${crit}
${o.priority || o.due ? `\n**Rahmen:** ${[o.priority && `Priorität ${o.priority}`, o.due && `fällig ${o.due}`].filter(Boolean).join(" · ")}\n` : ""}${o.note ? `\n**Hinweis der Person:** ${o.note.slice(0, 1000)}\n` : ""}
**Ablauf**
1. Lies \`${HANDOVER_FILE}\` und rufe \`team_status\` auf – prüfe, ob jemand an denselben Dateien arbeitet.
2. Rufe \`start_task_work\` mit \`${o.key}\` auf, dann arbeite nur an dieser und deinen übrigen eigenen Aufgaben.
3. Committe sinnvolle Schritte, aktualisiere \`${HANDOVER_FILE}\`. Pushen übernimmt die Person über den Knopf „Pushen“.
4. Zum Schluss: \`finish_task_work\` mit dem letzten Commit.`;
  return redact(text).slice(0, 3900);
}

/** Zusatz für den System-Prompt von Claude im Code-Kanal. */
export const TEAM_PROMPT = `Team-Regeln: Arbeite nur an deinen eigenen, dir zugewiesenen Aufgaben (Werkzeug my_work_tasks) – übernimm nie die Aufgaben anderer und lies nie fremde Klone. Prüfe vor größeren Änderungen team_status (zeigt nur Metadaten: wer woran arbeitet, welche Dateien, mögliche Konflikte) und weiche bei Überschneidungen aus oder sag es der Person. Melde Beginn und Ende deiner Arbeit mit start_task_work / finish_task_work.`;

export const shortSha = (s: string | null | undefined) => (s ? s.slice(0, 7) : null);
export const isSha = (s: unknown): s is string => typeof s === "string" && /^[0-9a-f]{7,40}$/i.test(s);
