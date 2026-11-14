// Windows-Mikrofon stumm schalten (Endpunkt-Stummschaltung, wie der Stumm-Schalter in den Windows-Soundeinstellungen).
// Das wirkt auf jedes Programm, das dieses Mikrofon benutzt, also auch auf TikTok Live Studio.
import { PsHost } from "./pshost";
import { PS_SCRIPT } from "./scripts";

export interface MicInfo { id: string; name: string; isDefault: boolean }
export interface MicBackend {
  list(): Promise<MicInfo[]>;
  getMuted(id: string): Promise<boolean>;
  setMuted(id: string, muted: boolean): Promise<void>;
}


/** Windows-Umsetzung ueber einen dauerhaft laufenden, versteckten PowerShell-Prozess. */
export class WindowsMic implements MicBackend {
  private host = new PsHost(PS_SCRIPT, "tiktok-live-stats-mic.ps1");
  async list(): Promise<MicInfo[]> { return (await this.host.request("list")) as MicInfo[]; }
  async getMuted(id: string): Promise<boolean> { return (await this.host.request("get " + (id || "default"))).muted === true; }
  async setMuted(id: string, muted: boolean): Promise<void> { await this.host.request(`set ${id || "default"} ${muted ? 1 : 0}`); }
  dispose() { this.host.dispose(); }
}

/** Ersatz fuer Systeme ohne Windows (Mac, Tests). */
export class UnavailableMic implements MicBackend {
  private fail(): never { throw new Error("nur Windows"); }
  async list(): Promise<MicInfo[]> { return this.fail(); }
  async getMuted(): Promise<boolean> { return this.fail(); }
  async setMuted(): Promise<void> { return this.fail(); }
}

export const createMic = (): MicBackend => (process.platform === "win32" ? new WindowsMic() : new UnavailableMic());
