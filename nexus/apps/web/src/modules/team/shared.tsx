// Team-Arbeit: Typen und kleine Helfer (nur Metadaten – Dateinamen, Commit-Kennung; nie Inhalte).
import { t as tr, getLocale } from "../../i18n";
import { useEffect, useState } from "react";

export type WorkView = {
  taskId: string; key: string; title: string; state: "handed_over" | "working" | "finished" | "released"; branch: string; source: "clone" | "report";
  lastCommit: string | null; lastCommitSubject: string | null; files: string[]; claudeRunning: boolean; startedAt: string; lastActivityAt: string; finishedAt: string | null; finishedCommit: string | null;
};
export type Person = {
  id: string; name: string; avatar_url: string | null; accent_color: string | null; isMe: boolean; openTasks: number; current: WorkView | null; others: WorkView[]; lastFinished: WorkView | null;
  files: string[]; claudeRunning: boolean; lastActivityAt: string | null; conflictFiles: string[];
};
export type TeamStatus = {
  people: Person[];
  conflicts: { files: { file: string; people: { id: string; name: string }[]; tasks: string[] }[]; sameTask: { task: string; people: { id: string; name: string }[] }[] };
  reportEnabled: boolean; generatedAt: string;
};
export const STATE_TEXT: Record<WorkView["state"], string> = { handed_over: tr("teamshared.an_claude_uebergeben"), working: tr("teamshared.in_arbeit"), finished: "abgeschlossen", released: tr("teamshared.zurueckgegeben") };

export function relTime(d: string | null | undefined, now = Date.now()) {
  if (!d) return "—";
  const s = Math.max(0, (now - new Date(d).getTime()) / 1000);
  if (s < 45) return "gerade eben";
  if (s < 3600) return `vor ${Math.max(1, Math.floor(s / 60))} Min.`;
  if (s < 86400) return `vor ${Math.floor(s / 3600)} Std.`;
  if (s < 86400 * 7) return `vor ${Math.floor(s / 86400)} T.`;
  return new Date(d).toLocaleDateString(getLocale(), { day: "numeric", month: "short" });
}
/** Minütlich neu rendern, damit „vor 3 Min.“ stimmt. */
export function useNow(ms = 30_000) {
  const [n, setN] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setN(Date.now()), ms); return () => clearInterval(t); }, [ms]);
  return n;
}
