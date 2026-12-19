import { BASE } from "../../api";
import { getLang } from "../../i18n";

export interface ImportAnalysis {
  ok: boolean; errors: string[]; warnings: string[]; archiveBytes: number; uncompressedBytes: number;
  manifest: { formatVersion: number; createdAt: string; app: { name: string; version: string }; guild: { name: string; description: string | null; ownerUsername: string | null }; files: { count: number; bytes: number; missing: string[] }; reconnect: { table: string; label: string; count: number }[]; notices: string[]; checksum: string };
  tables: { name: string; rows: number; known: boolean }[];
  users: { total: number; matched: { sourceUsername: string; displayName: string }[]; placeholders: { username: string; displayName: string }[] };
}
export interface ImportProgress { phase: string; name?: string; done: number; total?: number }
export interface ImportResult { guildId: string | null; counts: Record<string, number>; files: { count: number; bytes: number }; users: { matched: number; placeholders: number }; warnings: string[]; durationMs: number; verified: { entries: number; bytes: number } }
export interface ImportJob { id: string | null; state: "uploaded" | "dry-running" | "dry-ok" | "running" | "done" | "failed" | "rejected"; analysis: ImportAnalysis; progress: ImportProgress | null; dry: ImportResult | null; result: ImportResult | null; error: string | null }

/** Lädt die .nexus-Datei als rohen Strom hoch (XHR wegen Fortschrittsanzeige; der Browser streamt aus der Datei, nichts liegt im RAM). */
export function uploadArchive(file: File, onProgress: (loaded: number, total: number) => void, signal?: AbortSignal): Promise<ImportJob> {
  return new Promise((resolve, reject) => {
    const x = new XMLHttpRequest();
    x.open("POST", `${BASE}/api/backup/imports`);
    x.withCredentials = true; x.responseType = "json";
    x.setRequestHeader("Content-Type", "application/octet-stream"); x.setRequestHeader("Accept-Language", getLang());
    x.upload.onprogress = (e) => e.lengthComputable && onProgress(e.loaded, e.total);
    x.onload = () => (x.status >= 200 && x.status < 300 ? resolve(x.response as ImportJob) : reject(new Error((x.response as any)?.error ?? `Fehler ${x.status}`)));
    x.onerror = () => reject(new Error("Netzwerkfehler beim Hochladen"));
    x.onabort = () => reject(new Error("Abgebrochen"));
    signal?.addEventListener("abort", () => x.abort());
    x.send(file);
  });
}
