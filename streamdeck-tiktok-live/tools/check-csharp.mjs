// Entwickler-Pruefung: zieht den C#-Code aus den PowerShell-Skripten und uebersetzt ihn mit dem C#-5-Compiler-Modus
// (so alt ist der Compiler hinter Add-Type in Windows PowerShell 5.1). Braucht das .NET SDK. Aufruf: node tools/check-csharp.mjs
import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { PS_SCRIPT, CLIP_PS_SCRIPT } from "../src/scripts.ts";

const blocks = (ps) => [...ps.matchAll(/@'\n([\s\S]*?)\n'@/g)].map(m => m[1]);
const dir = mkdtempSync(join(tmpdir(), "cscheck-"));
const parts = { mic: blocks(PS_SCRIPT).join("\n"), clip: blocks(CLIP_PS_SCRIPT).filter(b => !b.includes("CreateInstance") || true) };
// Clip-Skript: core + echter MP3-Decoder (ohne den Stub, sonst doppelte Klasse)
const clipBlocks = blocks(CLIP_PS_SCRIPT);
const clipSrc = [clipBlocks[0], clipBlocks[1]].join("\n");
for (const [name, src] of [["mic", parts.mic], ["clip", clipSrc], ["clipstub", [clipBlocks[0], clipBlocks[2]].join("\n")]]) {
  const p = join(dir, name); mkdirSync(p);
  writeFileSync(join(p, "Check.csproj"), `<Project Sdk="Microsoft.NET.Sdk"><PropertyGroup><OutputType>Library</OutputType><TargetFramework>net8.0</TargetFramework><LangVersion>5</LangVersion><Nullable>disable</Nullable><ImplicitUsings>disable</ImplicitUsings><AllowUnsafeBlocks>false</AllowUnsafeBlocks><NoWarn>CS0649;CS0169;CS1591;SYSLIB1054;CA1416</NoWarn></PropertyGroup></Project>`);
  writeFileSync(join(p, "Code.cs"), src);
  try { execFileSync("dotnet", ["build", "-nologo", "-v", "q", "-c", "Release"], { cwd: p, stdio: "pipe" }); console.log("OK     C# 5 uebersetzt:", name); }
  catch (e) { console.log("FEHLER", name, "\n" + String(e.stdout).split("\n").filter(l => /error/.test(l)).slice(0, 8).join("\n")); process.exitCode = 1; }
}
