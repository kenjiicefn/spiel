// Sprach-Saetze: alle paar Minuten einen zufaelligen abspielen; Aufnahme neuer Saetze. Reine Logik (Geraet, Uhr, Zufall von aussen).
import type { ClipBackend } from "./clipaudio";

export interface ClipOpts { minSec: number; maxSec: number; device: string; onlyWhenMuted: boolean }
export interface MuteHold { isMuted(): boolean; beginClip(): Promise<void>; endClip(): Promise<void> }
export type ClipRoute = "cable" | "speakers";
export interface ClipView { enabled: boolean; count: number; playing: boolean; nextSec: number | null; error: string | null; route: ClipRoute | null }

const isCable = (device: string) => /cable[\w -]*input/i.test(device);

export class ClipPlayer {
  private enabled = false;
  private playing = false;
  private next = 0;
  private last = "";
  private error: string | null = null;
  private route: ClipRoute | null = null;
  private files: () => string[];
  private audio: ClipBackend;
  private mute: MuteHold;
  private opts: () => ClipOpts;
  private now: () => number;
  private rand: () => number;
  private sleep: (ms: number) => Promise<void>;

  constructor(files: () => string[], audio: ClipBackend, mute: MuteHold, opts: () => ClipOpts,
              now: () => number = Date.now, rand: () => number = Math.random, sleep: (ms: number) => Promise<void> = ms => new Promise(r => setTimeout(r, ms))) {
    this.files = files; this.audio = audio; this.mute = mute; this.opts = opts; this.now = now; this.rand = rand; this.sleep = sleep;
  }

  private interval(): number { const o = this.opts(); return (o.minSec + this.rand() * Math.max(0, o.maxSec - o.minSec)) * 1000; }

  /** "auto" = CABLE Input, wenn es das gibt (Saetze laufen dann wie dein Mikrofon), sonst Standard-Lautsprecher. */
  private async resolve(device: string): Promise<string> {
    if (device !== "auto") return device;
    let names: string[] = [];
    try { names = await this.audio.devices(); } catch { /* Geraeteliste nicht lesbar: Lautsprecher */ }
    return names.find(isCable) ?? "default";
  }

  private async refreshRoute() {
    try { this.route = isCable(await this.resolve(this.opts().device)) ? "cable" : "speakers"; } catch { /* egal */ }
  }

  setEnabled(on: boolean) {
    this.enabled = on; this.error = null; this.next = on ? this.now() + this.interval() : 0;
    if (on) void this.refreshRoute();
  }
  toggle(): boolean { this.setEnabled(!this.enabled); return this.enabled; }

  view(): ClipView {
    return { enabled: this.enabled, count: this.files().length, playing: this.playing, nextSec: this.enabled && !this.playing ? Math.max(0, Math.ceil((this.next - this.now()) / 1000)) : null, error: this.error, route: this.route };
  }

  /** Jede Sekunde aufrufen. */
  async tick(): Promise<void> {
    if (!this.enabled || this.playing || this.now() < this.next) return;
    const o = this.opts();
    if (o.onlyWhenMuted && !this.mute.isMuted()) { this.next = this.now() + this.interval(); return; } // du bist da: keinen Satz abspielen
    const list = this.files();
    if (!list.length) { this.error = "keine Saetze"; this.next = this.now() + this.interval(); return; }
    let pick = list[Math.floor(this.rand() * list.length) % list.length];
    if (list.length > 1 && pick === this.last) pick = list[(list.indexOf(pick) + 1) % list.length];
    this.playing = true;
    let opened = false;
    try {
      const device = await this.resolve(o.device);
      this.route = isCable(device) ? "cable" : "speakers";
      if (!isCable(device) && this.mute.isMuted()) { await this.mute.beginClip(); opened = true; await this.sleep(300); } // Mikrofon muss den Lautsprecher hoeren
      await this.audio.play(device, pick);
      this.error = null; this.last = pick;
      if (opened) await this.sleep(400);
    } catch (e) { this.error = (e as Error).message; }
    finally {
      if (opened) { try { await this.mute.endClip(); } catch { /* naechster Tick versucht es nicht erneut; Stumm-Logik korrigiert sich ueber den Mikrofon-Zustand */ } }
      this.playing = false; this.next = this.now() + this.interval();
    }
  }
}

export interface RecView { recording: boolean; seconds: number; savedAt: number | null; error: string | null }

/** Aufnahme eines neuen Satzes (Taste: starten / stoppen, nach maxSec automatisch). */
export class Recorder {
  private startedAt = 0;
  private recording = false;
  private savedAt: number | null = null;
  private error: string | null = null;
  private audio: ClipBackend;
  private newPath: () => string;
  private now: () => number;
  private maxSec: number;

  constructor(audio: ClipBackend, newPath: () => string, now: () => number = Date.now, maxSec = 30) { this.audio = audio; this.newPath = newPath; this.now = now; this.maxSec = maxSec; }

  view(): RecView { return { recording: this.recording, seconds: this.recording ? Math.floor((this.now() - this.startedAt) / 1000) : 0, savedAt: this.savedAt, error: this.error }; }

  async toggle(micMuted: boolean): Promise<void> {
    if (this.recording) return this.stop();
    if (micMuted) { this.error = "Mikro ist stumm"; throw new Error(this.error); }
    try { await this.audio.recStart(); this.recording = true; this.startedAt = this.now(); this.error = null; this.savedAt = null; }
    catch (e) { this.error = (e as Error).message; throw e; }
  }

  async stop(): Promise<void> {
    if (!this.recording) return;
    this.recording = false;
    try { await this.audio.recStop(this.newPath()); this.savedAt = this.now(); this.error = null; }
    catch (e) { this.error = (e as Error).message; throw e; }
  }

  /** Jede Sekunde: nach maxSec automatisch beenden. */
  async tick(): Promise<void> {
    if (this.recording && this.now() - this.startedAt >= this.maxSec * 1000) { try { await this.stop(); } catch { /* Fehler steht in view() */ } }
  }
}
