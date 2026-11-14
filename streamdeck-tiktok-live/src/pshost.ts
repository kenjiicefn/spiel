// Dauerhaft laufender, versteckter PowerShell-Prozess: Befehle (eine Zeile) rein, JSON (eine Zeile) raus.
import { spawn, type ChildProcessWithoutNullStreams } from "node:child_process";
import { writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

type Pending = { resolve: (v: any) => void; reject: (e: Error) => void; timer: NodeJS.Timeout };

export class PsHost {
  private proc: ChildProcessWithoutNullStreams | null = null;
  private queue: Pending[] = [];
  private buf = "";
  private script: string;
  private file: string;

  private extra: string[];

  constructor(script: string, name: string, extraArgs: string[] = []) { this.script = script; this.file = join(tmpdir(), name); this.extra = extraArgs; }

  private start() {
    writeFileSync(this.file, this.script, "utf8");
    const p = spawn("powershell.exe", ["-NoLogo", "-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-File", this.file, ...this.extra], { windowsHide: true });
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
        if (j && !Array.isArray(j) && j.error) w.reject(new Error(String(j.error))); else w.resolve(j);
      }
    });
    p.stderr.on("data", () => { /* PowerShell-Warnungen ignorieren */ });
    const fail = (why: string) => { if (this.proc === p) this.proc = null; this.buf = ""; for (const w of this.queue.splice(0)) { clearTimeout(w.timer); w.reject(new Error(why)); } };
    p.on("error", e => fail("PowerShell nicht startbar: " + e.message));
    p.on("exit", () => fail("PowerShell beendet"));
    this.proc = p;
  }

  request(cmd: string, timeoutMs = 20000): Promise<any> {
    if (!this.proc) this.start();
    const p = this.proc!;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => { try { p.kill(); } catch { /* egal */ } reject(new Error("Zeitueberschreitung")); }, timeoutMs);
      this.queue.push({ resolve, reject, timer });
      p.stdin.write(cmd + "\n");
    });
  }

  dispose() { try { this.proc?.kill(); } catch { /* egal */ } }
}
