import { action, SingletonAction, type KeyDownEvent, type WillAppearEvent } from "@elgato/streamdeck";
import { faceUri, type Face } from "./render";
import { getState, toggleMute, type SqState } from "./soundquelle";
import { runtime } from "./runtime";

const mmss = (n: number) => Math.floor(n / 60) + ":" + String(n % 60).padStart(2, "0");

/** Taste: Ton der Soundquelle (= Audioquelle in TikTok Live Studio) stumm / an, mit Countdown zum naechsten Aktivitaets-Puls. */
@action({ UUID: "com.kilian.tiktok-live.mute" })
export class MuteAction extends SingletonAction {
  private state: SqState | null = null;

  face(): Face {
    const s = this.state;
    if (!s) return { label: "SOUNDQUELLE", value: "–", sub: "nicht gestartet", dim: true, dot: "#ffc83d", color: "#8a8f9c" };
    const dot = s.running ? "#2ee66b" : "#ffc83d";
    if (!s.muted) return { label: "TON", value: "AN", sub: s.running ? "Taste = stumm" : "Quelle aus", color: "#2ee66b", dot };
    const sub = s.pulsing ? "kurz an …" : s.nextPulseSec != null ? "Puls in " + mmss(s.nextPulseSec) : "Puls aus";
    return { label: "TON", value: "STUMM", sub, color: "#ffc83d", dot };
  }

  refresh() { for (const a of this.actions) if (a.isKey()) void a.setImage(faceUri(this.face())); }

  /** Zustand holen und Tasten neu zeichnen (nur wenn die Taste sichtbar ist). */
  async poll() {
    let visible = false; for (const _ of this.actions) { visible = true; break; }
    if (!visible) return;
    this.state = await getState(runtime.config.soundPort);
    this.refresh();
  }

  override async onWillAppear(_ev: WillAppearEvent) { this.refresh(); await this.poll(); }

  override async onKeyDown(ev: KeyDownEvent) {
    const s = await toggleMute(runtime.config.soundPort);
    if (!s) { this.state = null; this.refresh(); await ev.action.showAlert(); return; }
    this.state = s; this.refresh();
  }
}
