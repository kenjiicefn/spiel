// Sprach-Saetze aufnehmen (WAV) und auf einem waehlbaren Ausgabegeraet abspielen. Nur Windows-Bordmittel (winmm), nichts zu installieren.
import { PsHost } from "./pshost";
import { CLIP_PS_SCRIPT } from "./scripts";

export interface ClipBackend {
  devices(): Promise<string[]>;
  play(device: string, file: string): Promise<void>;
  recStart(): Promise<void>;
  recStop(file: string): Promise<void>;
}


export class WindowsClipAudio implements ClipBackend {
  private host: PsHost;
  /** libDir = Ordner mit NLayer.dll (MP3-Decoder), normalerweise der bin-Ordner des Plugins. */
  constructor(libDir: string) { this.host = new PsHost(CLIP_PS_SCRIPT, "tiktok-live-stats-clips.ps1", ["-LibDir", libDir]); }
  async devices(): Promise<string[]> { return (await this.host.request("devices")) as string[]; }
  async play(device: string, file: string): Promise<void> { await this.host.request(`play\t${device || "default"}\t${file}`, 180_000); }
  async recStart(): Promise<void> { await this.host.request("rec_start"); }
  async recStop(file: string): Promise<void> { await this.host.request(`rec_stop\t${file}`, 60_000); }
  dispose() { this.host.dispose(); }
}

export class UnavailableClipAudio implements ClipBackend {
  private fail(): never { throw new Error("nur Windows"); }
  async devices(): Promise<string[]> { return this.fail(); }
  async play(): Promise<void> { return this.fail(); }
  async recStart(): Promise<void> { return this.fail(); }
  async recStop(): Promise<void> { return this.fail(); }
}

export const createClipAudio = (libDir: string): ClipBackend => (process.platform === "win32" ? new WindowsClipAudio(libDir) : new UnavailableClipAudio());
