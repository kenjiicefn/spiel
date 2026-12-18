/**
 * Live-Spracherkennung im Browser (Web Speech API) für Besprechungsprotokolle.
 * - Läuft nur lokal für die eigene Stimme, nur nach Einwilligung, und nur solange das eigene Mikrofon im Call nicht stumm ist.
 * - Gesendet wird ausschließlich erkannter TEXT (kein Audio) an den Nexus-Server.
 * - Hinweis: Chrome/Edge schicken das Audio zur Erkennung an den Dienst des Browser-Anbieters; Firefox unterstützt die API nicht.
 */
export interface SpeechCtor { new (): SpeechLike }
export interface SpeechLike {
  lang: string; continuous: boolean; interimResults: boolean; maxAlternatives: number;
  onresult: ((e: any) => void) | null; onerror: ((e: any) => void) | null; onend: (() => void) | null; onstart: (() => void) | null;
  start(): void; stop(): void; abort(): void;
}
export const speechCtor = (): SpeechCtor | null => {
  const w = window as any;
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
};
export const speechSupported = () => !!speechCtor();

export type SpeechStatus = "off" | "starting" | "listening" | "paused" | "error";
export interface SpeechHandlers {
  lang: string;
  /** true = nicht senden (z. B. eigenes Mikrofon stumm) */
  paused: () => boolean;
  onFinal: (text: string, at: number) => void;
  onInterim: (text: string) => void;
  onStatus: (s: SpeechStatus, detail?: string) => void;
}

/** Startet die Erkennung; Rückgabe: stop(). Startet bei Browser-Timeouts (Stille) selbstständig neu. */
export function startSpeech(h: SpeechHandlers): () => void {
  const Ctor = speechCtor();
  if (!Ctor) { h.onStatus("error", "unsupported"); return () => {}; }
  let stopped = false, rec: SpeechLike | null = null, fails = 0, timer: any = null;
  const begin = () => {
    if (stopped) return;
    rec = new Ctor();
    rec.lang = h.lang; rec.continuous = true; rec.interimResults = true; rec.maxAlternatives = 1;
    rec.onstart = () => { fails = 0; h.onStatus(h.paused() ? "paused" : "listening"); };
    rec.onresult = (e: any) => {
      let interim = "";
      for (let i = e.resultIndex ?? 0; i < e.results.length; i++) {
        const r = e.results[i], text = String(r[0]?.transcript ?? "").trim();
        if (!text) continue;
        if (r.isFinal) { if (!h.paused()) h.onFinal(text, Date.now()); } else interim += (interim ? " " : "") + text;
      }
      h.onInterim(h.paused() ? "" : interim);
      h.onStatus(h.paused() ? "paused" : "listening");
    };
    rec.onerror = (e: any) => {
      const code = String(e?.error ?? "");
      if (code === "no-speech" || code === "aborted") return;                         // normal bei Stille / Neustart
      if (code === "not-allowed" || code === "service-not-allowed" || code === "audio-capture") { stopped = true; h.onStatus("error", code); return; }
      fails++; if (fails >= 6) { stopped = true; h.onStatus("error", code || "network"); }
    };
    rec.onend = () => {
      h.onInterim("");
      if (stopped) return;
      timer = setTimeout(begin, Math.min(4000, 250 * (fails + 1)));                   // Chrome beendet nach einigen Sekunden Stille
    };
    h.onStatus("starting");
    try { rec.start(); } catch { timer = setTimeout(begin, 600); }
  };
  begin();
  return () => {
    stopped = true; clearTimeout(timer);
    try { rec?.abort(); } catch { /* */ }
    h.onInterim(""); h.onStatus("off");
  };
}
