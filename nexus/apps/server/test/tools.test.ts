import { describe, expect, it } from "vitest";
import { checkToolInput, toolByName } from "../src/lib/tools.js";

describe("checkToolInput", () => {
  const wf = toolByName.get("write_file")!;
  it("meldet fehlende Pflichtfelder samt erlaubter Felder", () => {
    const err = checkToolInput(wf, { path: "a.md", content: "x" });
    expect(err).toMatch(/name/);
    expect(err).toMatch(/Erlaubt/);
  });
  it("prüft Typen", () => {
    expect(checkToolInput(wf, { name: 5, content: "x" })).toMatch(/string/);
  });
  it("akzeptiert gültige Eingaben", () => {
    expect(checkToolInput(wf, { name: "a.md", content: "x" })).toBeNull();
  });
  it("lehnt Nicht-Objekte ab", () => {
    expect(checkToolInput(wf, [] as any)).not.toBeNull();
  });
});
