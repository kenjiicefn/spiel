import { t } from "./i18n";
import { api, BASE } from "./api";
import { create } from "zustand";

export interface UploadJob {
  key: string; name: string; size: number; sent: number; speed: number; state: "running" | "paused" | "done" | "error";
  error?: string; fileId?: string;
}

interface UploadStore { jobs: Record<string, UploadJob>; set: (j: UploadJob) => void; remove: (k: string) => void }
export const useUploads = create<UploadStore>((set) => ({
  jobs: {},
  set: (j) => set((s) => ({ jobs: { ...s.jobs, [j.key]: j } })),
  remove: (k) => set((s) => { const { [k]: _, ...rest } = s.jobs; return { jobs: rest }; }),
}));

const controllers = new Map<string, AbortController>();
const pending = new Map<string, { file: File; opts: UploadOpts; resolve: (v: any) => void; reject: (e: any) => void }>();
interface UploadOpts { guildId?: string | null; channelId?: string | null; folder?: string; asset?: boolean }

const resumeKey = (f: File, o: UploadOpts) => `nexus.up:${o.guildId ?? ""}:${o.folder ?? ""}:${f.name}:${f.size}:${f.lastModified}`;

/**
 * Resumable chunked upload (default 64 MB chunks, up to 50 GB).
 * The upload id is remembered in localStorage, so re-selecting the same file after a crash or reload continues where it stopped.
 */
export function uploadFile(file: File, opts: UploadOpts = {}): Promise<{ id: string; name: string; size: number; mime: string }> {
  return new Promise((resolve, reject) => {
    const key = resumeKey(file, opts);
    pending.set(key, { file, opts, resolve, reject });
    run(key);
  });
}

export function pauseUpload(key: string) { controllers.get(key)?.abort(); }
export function resumeUpload(key: string) { if (pending.has(key)) run(key); }
/** Bricht einen Upload ab (auch pausierte): Promise wird mit „Upload abgebrochen“ abgelehnt. */
export function cancelUpload(key: string) {
  controllers.get(key)?.abort();
  const p = pending.get(key);
  pending.delete(key);
  localStorage.removeItem(key);
  useUploads.getState().remove(key);
  p?.reject(new Error(t("upload.upload_abgebrochen")));
}

async function run(key: string) {
  const p = pending.get(key)!;
  const { file, opts } = p;
  const st = useUploads.getState();
  const job: UploadJob = { key, name: file.name, size: file.size, sent: 0, speed: 0, state: "running" };
  st.set(job);
  const ctrl = new AbortController();
  controllers.set(key, ctrl);
  try {
    let info: { id: string; received: number; chunkSize: number } | null = null;
    const saved = localStorage.getItem(key);
    if (saved) info = await api(`/uploads/${saved}`).catch(() => null);
    if (!info) {
      info = await api("/uploads", { body: { name: file.name, size: file.size, mime: file.type || "application/octet-stream", guildId: opts.guildId, channelId: opts.channelId, folder: opts.folder ?? "/", asset: opts.asset } });
      localStorage.setItem(key, info!.id);
    }
    let offset = info!.received;
    const chunk = info!.chunkSize;
    let t0 = performance.now(), b0 = offset, retries = 0;
    while (offset < file.size) {
      const end = Math.min(offset + chunk, file.size);
      try {
        const res = await fetch(`${BASE}/api/uploads/${info!.id}?offset=${offset}`, {
          method: "PUT", credentials: "include", body: file.slice(offset, end), signal: ctrl.signal,
          headers: { "Content-Type": "application/octet-stream" },
        });
        const d = await res.json();
        if (res.status === 409) { offset = (await api(`/uploads/${info!.id}`)).received; continue; }
        if (!res.ok) throw new Error(d.error ?? res.statusText);
        offset = d.received; retries = 0;
      } catch (e: any) {
        if (ctrl.signal.aborted) { if (pending.has(key)) useUploads.getState().set({ ...job, sent: offset, state: "paused" }); return; }
        if (++retries > 8) throw e;
        await new Promise((r) => setTimeout(r, Math.min(30000, 1000 * 2 ** retries)));
        offset = (await api(`/uploads/${info!.id}`)).received;
        continue;
      }
      const dt = (performance.now() - t0) / 1000;
      useUploads.getState().set({ ...job, sent: offset, speed: dt > 0 ? (offset - b0) / dt : 0, state: "running" });
      if (dt > 5) { t0 = performance.now(); b0 = offset; }
    }
    localStorage.removeItem(key);
    useUploads.getState().set({ ...job, sent: file.size, state: "done", fileId: info!.id });
    setTimeout(() => { if (useUploads.getState().jobs[key]?.state === "done") useUploads.getState().remove(key); }, 4000);
    pending.delete(key);
    p.resolve({ id: info!.id, name: file.name, size: file.size, mime: file.type || "application/octet-stream" });
  } catch (e: any) {
    if (!pending.has(key)) return; // abgebrochen
    useUploads.getState().set({ ...job, state: "error", error: e.message });
    pending.delete(key);
    p.reject(e);
  } finally {
    controllers.delete(key);
  }
}
