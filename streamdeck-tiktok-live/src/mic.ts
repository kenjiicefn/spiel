// Windows-Mikrofon stumm schalten (Endpunkt-Stummschaltung, wie der Stumm-Schalter in den Windows-Soundeinstellungen).
// Das wirkt auf jedes Programm, das dieses Mikrofon benutzt, also auch auf TikTok Live Studio.
import { spawn, type ChildProcessWithoutNullStreams } from "node:child_process";
import { writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

export interface MicInfo { id: string; name: string; isDefault: boolean }
export interface MicBackend {
  list(): Promise<MicInfo[]>;
  getMuted(id: string): Promise<boolean>;
  setMuted(id: string, muted: boolean): Promise<void>;
}

/** PowerShell-Hilfsprogramm: liest Befehle von stdin (eine Zeile) und antwortet mit je einer JSON-Zeile. Nur ASCII. */
export const PS_SCRIPT = String.raw`$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
[Guid("5CDF2C82-841E-4546-9722-0CF74078229A"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
public interface IAudioEndpointVolumeX {
  int f1(); int f2(); int f3(); int f4(); int f5(); int f6(); int f7(); int f8(); int f9(); int f10(); int f11();
  [PreserveSig] int SetMute([MarshalAs(UnmanagedType.Bool)] bool mute, IntPtr ctx);
  [PreserveSig] int GetMute([MarshalAs(UnmanagedType.Bool)] out bool mute);
}
[Guid("D666063F-1587-4E43-81F1-B948E807363F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
public interface IMMDeviceX {
  [PreserveSig] int Activate(ref Guid iid, int clsCtx, IntPtr p, [MarshalAs(UnmanagedType.IUnknown)] out object o);
  [PreserveSig] int OpenPropertyStore(int access, out IntPtr ps);
  [PreserveSig] int GetId([MarshalAs(UnmanagedType.LPWStr)] out string id);
  [PreserveSig] int GetState(out int state);
}
[Guid("0BD7A1BE-7A1A-44DB-8397-CC5392387B5E"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
public interface IMMDeviceCollectionX {
  [PreserveSig] int GetCount(out uint n);
  [PreserveSig] int Item(uint i, out IMMDeviceX d);
}
[Guid("A95664D2-9614-4F35-A746-DE8DB63617E6"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
public interface IMMDeviceEnumeratorX {
  [PreserveSig] int EnumAudioEndpoints(int flow, int mask, out IMMDeviceCollectionX c);
  [PreserveSig] int GetDefaultAudioEndpoint(int flow, int role, out IMMDeviceX d);
  [PreserveSig] int GetDevice([MarshalAs(UnmanagedType.LPWStr)] string id, out IMMDeviceX d);
  [PreserveSig] int RegisterEndpointNotificationCallback(IntPtr p);
  [PreserveSig] int UnregisterEndpointNotificationCallback(IntPtr p);
}
[ComImport, Guid("BCDE0395-E52F-467C-8E3D-C4579291692E")] public class MMDeviceEnumeratorX { }
public static class Mic {
  static IMMDeviceEnumeratorX En() { return (IMMDeviceEnumeratorX)(new MMDeviceEnumeratorX()); }
  static void Chk(int hr) { if (hr != 0) Marshal.ThrowExceptionForHR(hr); }
  static IMMDeviceX Dev(string id) {
    IMMDeviceX d;
    if (id == "default") Chk(En().GetDefaultAudioEndpoint(1, 0, out d)); else Chk(En().GetDevice(id, out d));
    return d;
  }
  static IAudioEndpointVolumeX Vol(IMMDeviceX d) {
    Guid iid = typeof(IAudioEndpointVolumeX).GUID; object o;
    Chk(d.Activate(ref iid, 23, IntPtr.Zero, out o));
    return (IAudioEndpointVolumeX)o;
  }
  public static bool GetMuted(string id) { bool m; Chk(Vol(Dev(id)).GetMute(out m)); return m; }
  public static void SetMuted(string id, bool m) { Chk(Vol(Dev(id)).SetMute(m, IntPtr.Zero)); }
  public static string DefaultId() { string id; Chk(Dev("default").GetId(out id)); return id; }
  public static string[] Ids() {
    IMMDeviceCollectionX c; Chk(En().EnumAudioEndpoints(1, 1, out c));
    uint n; Chk(c.GetCount(out n));
    string[] r = new string[n];
    for (uint i = 0; i < n; i++) { IMMDeviceX d; Chk(c.Item(i, out d)); string id; Chk(d.GetId(out id)); r[i] = id; }
    return r;
  }
}
'@
function Get-MicName($id) {
  try {
    $g = ($id -split '\.')[-1]
    $p = Get-ItemProperty -Path ('HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\MMDevices\Audio\Capture\' + $g + '\Properties')
    $d = $p.PSObject.Properties['{a45c254e-df1c-4efd-8020-67d146a850e0},2'].Value
    $i = $p.PSObject.Properties['{b3f8fa53-0004-438e-9003-51a46e139bfc},6'].Value
    if ($d -and $i) { return ($d + ' (' + $i + ')') }
    if ($d) { return [string]$d }
  } catch { }
  return $id
}
Write-Output '{"ready":true}'
while (($line = [Console]::In.ReadLine()) -ne $null) {
  try {
    $p = $line.Trim().Split(' ')
    if ($p[0] -eq 'list') {
      $def = [Mic]::DefaultId()
      $out = @()
      foreach ($i in [Mic]::Ids()) { $out += [pscustomobject]@{ id = $i; name = (Get-MicName $i); isDefault = ($i -eq $def) } }
      Write-Output (ConvertTo-Json -Compress -InputObject @($out))
    } elseif ($p[0] -eq 'get') {
      if ([Mic]::GetMuted($p[1])) { Write-Output '{"muted":true}' } else { Write-Output '{"muted":false}' }
    } elseif ($p[0] -eq 'set') {
      [Mic]::SetMuted($p[1], ($p[2] -eq '1'))
      Write-Output '{"ok":true}'
    } else {
      Write-Output '{"error":"unbekannter Befehl"}'
    }
  } catch {
    Write-Output (ConvertTo-Json -Compress -InputObject @{ error = $_.Exception.Message })
  }
}
`;

type Pending = { resolve: (v: any) => void; reject: (e: Error) => void; timer: NodeJS.Timeout };

/** Windows-Umsetzung ueber einen dauerhaft laufenden, versteckten PowerShell-Prozess. */
export class WindowsMic implements MicBackend {
  private proc: ChildProcessWithoutNullStreams | null = null;
  private queue: Pending[] = [];
  private buf = "";
  private scriptPath = join(tmpdir(), "tiktok-live-stats-mic.ps1");

  private start() {
    writeFileSync(this.scriptPath, PS_SCRIPT, "utf8");
    const p = spawn("powershell.exe", ["-NoLogo", "-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-File", this.scriptPath], { windowsHide: true });
    p.stdout.setEncoding("utf8");
    p.stdout.on("data", (d: string) => {
      this.buf += d;
      let i: number;
      while ((i = this.buf.indexOf("\n")) >= 0) {
        const line = this.buf.slice(0, i).trim(); this.buf = this.buf.slice(i + 1);
        if (!line.startsWith("{") && !line.startsWith("[")) continue;
        let j: any; try { j = JSON.parse(line); } catch { continue; }
        if (j && j.ready === true) continue;
        const w = this.queue.shift(); if (!w) continue;
        clearTimeout(w.timer);
        if (j && j.error) w.reject(new Error(String(j.error))); else w.resolve(j);
      }
    });
    p.stderr.on("data", () => { /* PowerShell-Warnungen ignorieren */ });
    const fail = (why: string) => { if (this.proc === p) this.proc = null; for (const w of this.queue.splice(0)) { clearTimeout(w.timer); w.reject(new Error(why)); } };
    p.on("error", e => fail("PowerShell nicht startbar: " + e.message));
    p.on("exit", () => fail("PowerShell beendet"));
    this.proc = p;
  }

  private request(cmd: string, timeoutMs = 20000): Promise<any> {
    if (!this.proc) this.start();
    const p = this.proc!;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => { try { p.kill(); } catch { /* egal */ } reject(new Error("Zeitueberschreitung")); }, timeoutMs);
      this.queue.push({ resolve, reject, timer });
      p.stdin.write(cmd + "\n");
    });
  }

  async list(): Promise<MicInfo[]> { return (await this.request("list")) as MicInfo[]; }
  async getMuted(id: string): Promise<boolean> { return (await this.request("get " + (id || "default"))).muted === true; }
  async setMuted(id: string, muted: boolean): Promise<void> { await this.request(`set ${id || "default"} ${muted ? 1 : 0}`); }
  dispose() { try { this.proc?.kill(); } catch { /* egal */ } }
}

/** Ersatz fuer Systeme ohne Windows (Mac, Tests). */
export class UnavailableMic implements MicBackend {
  private fail(): never { throw new Error("nur Windows"); }
  async list(): Promise<MicInfo[]> { return this.fail(); }
  async getMuted(): Promise<boolean> { return this.fail(); }
  async setMuted(): Promise<void> { return this.fail(); }
}

export const createMic = (): MicBackend => (process.platform === "win32" ? new WindowsMic() : new UnavailableMic());
