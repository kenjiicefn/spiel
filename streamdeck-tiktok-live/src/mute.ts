import { action, SingletonAction, type KeyDownEvent, type WillAppearEvent } from "@elgato/streamdeck";
import { createMic } from "./mic";
import { MuteController } from "./mutecontrol";
import { faceUri, type Face } from "./render";
import { runtime } from "./runtime";

const mmss = (n: number) => Math.floor(n / 60) + ":" + String(n % 60).padStart(2, "0");

export const mic = createMic();
export const muteControl = new MuteController(mic, () => ({
  micId: runtime.config.micId, keepAlive: runtime.config.keepAlive, intervalSec: runtime.config.keepAliveMin * 60, pulseSec: runtime.config.pulseSec,
}));

/** Taste: Windows-Mikrofon (das TikTok Live Studio nutzt) stumm / an. Stumm: regelmaessig kurz entstummen, damit der Live nicht wegen Inaktivitaet endet. */
@action({ UUID: "com.kilian.tiktok-live.mute" })
export class MuteAction extends SingletonAction {
  face(): Face {
    const v = muteControl.view();
    if (v.error === "nur Windows") return { label: "MIKROFON", value: "–", sub: "nur Windows", dim: true, color: "#8a8f9c" };
    if (v.error && !v.known) return { label: "MIKROFON", value: "?", sub: "Fehler", dim: true, dot: "#ff4d4d", color: "#8a8f9c" };
    if (!v.known) return { label: "MIKROFON", value: "…", dim: true, color: "#8a8f9c" };
    const dot = v.error ? "#ff4d4d" : "#2ee66b";
    if (!v.muted) return { label: "MIKROFON", value: "AN", sub: "Taste = stumm", color: "#2ee66b", dot };
    const sub = v.pulsing ? "kurz an …" : v.nextPulseSec != null ? "Puls in " + mmss(v.nextPulseSec) : "Puls aus";
    return { label: "MIKROFON", value: "STUMM", sub, color: "#ffc83d", dot };
  }

  refresh() { for (const a of this.actions) if (a.isKey()) void a.setImage(faceUri(this.face())); }

  /** Jede Sekunde: Zustand lesen/Puls steuern (solange die Taste sichtbar oder stumm ist) und neu zeichnen. */
  async poll() {
    let visible = false; for (const _ of this.actions) { visible = true; break; }
    if (!visible && !muteControl.isMuted()) return; // auch bei umgeschalteter Seite weiterlaufen, solange stumm (sonst fehlt der Puls)
    await muteControl.tick();
    this.refresh();
  }

  override async onWillAppear(_ev: WillAppearEvent) { this.refresh(); await this.poll(); }

  override async onKeyDown(ev: KeyDownEvent) {
    try { await muteControl.toggle(); } catch { await ev.action.showAlert(); }
    this.refresh();
  }
}
