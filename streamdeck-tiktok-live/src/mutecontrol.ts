// Stumm-Logik mit "bin noch da"-Puls. Reine Logik: Mikrofon und Uhr werden von aussen gegeben (gut testbar).
import type { MicBackend } from "./mic";

export interface MuteOpts { micId: string; keepAlive: boolean; intervalSec: number; pulseSec: number }
export interface MuteView { known: boolean; muted: boolean; pulsing: boolean; nextPulseSec: number | null; error: string | null }

export class MuteController {
  private muted = false;
  private pulsing = false;
  private known = false;
  private nextPulse = Infinity;
  private pulseEnd = 0;
  private error: string | null = null;
  private busy = false;

  private mic: MicBackend;
  private opts: () => MuteOpts;
  private now: () => number;

  constructor(mic: MicBackend, opts: () => MuteOpts, now: () => number = Date.now) { this.mic = mic; this.opts = opts; this.now = now; }

  private id() { const v = this.opts().micId; return v && v !== "default" ? v : "default"; }

  view(): MuteView {
    const o = this.opts();
    const next = this.muted && !this.pulsing && o.keepAlive && Number.isFinite(this.nextPulse) ? Math.max(0, Math.ceil((this.nextPulse - this.now()) / 1000)) : null;
    return { known: this.known, muted: this.muted, pulsing: this.pulsing, nextPulseSec: next, error: this.error };
  }

  /** Taste gedrueckt: stumm <-> an. Waehrend eines Pulses heisst das: Ton bleibt an. */
  async toggle(): Promise<void> {
    const o = this.opts();
    try {
      if (this.pulsing) { this.pulsing = false; this.muted = false; this.nextPulse = Infinity; this.known = true; this.error = null; return; }
      const next = !this.muted;
      await this.mic.setMuted(this.id(), next);
      this.muted = next; this.known = true; this.error = null;
      this.nextPulse = next ? this.now() + o.intervalSec * 1000 : Infinity;
    } catch (e) { this.error = (e as Error).message; throw e; }
  }

  /** Jede Sekunde aufrufen: Zustand des Mikrofons lesen, Puls ausloesen/beenden. */
  async tick(): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    try {
      const o = this.opts(); const t = this.now(); const interval = o.intervalSec * 1000;
      const actual = await this.mic.getMuted(this.id());
      this.error = null;
      if (!this.known) { this.known = true; this.muted = actual; this.nextPulse = actual ? t + interval : Infinity; }
      if (!this.pulsing && actual !== this.muted) { this.muted = actual; this.nextPulse = actual ? t + interval : Infinity; } // anderswo geaendert (z. B. in Windows)
      if (this.muted && !this.pulsing && Number.isFinite(this.nextPulse)) this.nextPulse = Math.min(this.nextPulse, t + interval);
      if (this.pulsing && t >= this.pulseEnd) {
        await this.mic.setMuted(this.id(), true);
        this.pulsing = false; this.muted = true; this.nextPulse = t + interval;
      } else if (this.muted && !this.pulsing && o.keepAlive && t >= this.nextPulse) {
        await this.mic.setMuted(this.id(), false);
        this.pulsing = true; this.pulseEnd = t + o.pulseSec * 1000;
      }
    } catch (e) { this.error = (e as Error).message; }
    finally { this.busy = false; }
  }
}
