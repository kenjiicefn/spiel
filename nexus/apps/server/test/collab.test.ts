import { describe, it, expect } from "vitest";
import { merge3, diffEdits } from "../src/modules/collab/merge.js";
import { makeBucket, pickColor, COLORS, sanitizeState, withLock, cellKey } from "../src/modules/collab/logic.js";

describe("collab merge3", () => {
  const base = ["# Titel", "", "Absatz eins.", "", "Absatz zwei.", "", "Absatz drei."].join("\n");
  it("nicht überlappende Änderungen werden zusammengeführt", () => {
    const mine = base.replace("Absatz eins.", "Absatz eins, von mir.");
    const theirs = base.replace("Absatz drei.", "Absatz drei, von ihr.");
    const m = merge3(base, mine, theirs);
    expect(m.clean).toBe(true);
    expect(m.mine).toBe(base.replace("Absatz eins.", "Absatz eins, von mir.").replace("Absatz drei.", "Absatz drei, von ihr."));
  });
  it("Einfügen an verschiedenen Stellen", () => {
    const m = merge3(base, "Vorwort\n" + base, base + "\nNachwort");
    expect(m.clean).toBe(true);
    expect(m.mine).toBe("Vorwort\n" + base + "\nNachwort");
  });
  it("gleiche Änderung auf beiden Seiten ist kein Konflikt", () => {
    const x = base.replace("zwei", "2");
    expect(merge3(base, x, x).clean).toBe(true);
    expect(merge3(base, x, x).mine).toBe(x);
  });
  it("zwei Personen am selben Satz an verschiedenen Wörtern: wortweiser Merge", () => {
    const b = "Wir liefern Ware am Montag aus.";
    const m = merge3(b, "Wir liefern Ware am Dienstag aus.", "Wir liefern frische Ware am Montag aus.");
    expect(m.clean).toBe(true);
    expect(m.mine).toBe("Wir liefern frische Ware am Dienstag aus.");
  });
  it("echter Konflikt: dieselbe Stelle verschieden geändert", () => {
    const m = merge3(base, base.replace("zwei.", "ZWEI mein."), base.replace("zwei.", "ZWEI ihr."));
    expect(m.clean).toBe(false);
    expect(m.conflicts).toHaveLength(1);
    expect(m.conflicts[0].mine).toContain("mein");
    expect(m.conflicts[0].theirs).toContain("ihr");
    expect(m.mine).toContain("ZWEI mein.");
    expect(m.theirs).toContain("ZWEI ihr.");
    // unbeteiligte Teile bleiben in beiden Varianten erhalten
    expect(m.theirs.startsWith("# Titel")).toBe(true);
  });
  it("Löschen gegen Ändern derselben Zeile ist ein Konflikt", () => {
    const m = merge3(base, base.replace("Absatz zwei.\n\n", ""), base.replace("zwei", "2"));
    expect(m.clean).toBe(false);
  });
  it("eine Seite unverändert → Übernahme der anderen", () => {
    expect(merge3(base, base, base + "!").mine).toBe(base + "!");
    expect(merge3(base, base + "!", base).mine).toBe(base + "!");
  });
  it("große Dokumente mit weit entfernten Änderungen bleiben schnell und sauber", () => {
    const lines = Array.from({ length: 12000 }, (_, i) => `Zeile ${i}`);
    const b = lines.join("\n");
    const a = [...lines]; a[10] = "A";
    const t = [...lines]; t[11990] = "T";
    const t0 = Date.now();
    const m = merge3(b, a.join("\n"), t.join("\n"));
    expect(Date.now() - t0).toBeLessThan(1500);
    expect(m.clean).toBe(true);
    const out = m.mine.split("\n");
    expect(out[10]).toBe("A"); expect(out[11990]).toBe("T"); expect(out.length).toBe(12000);
  });
  it("diffEdits liefert minimale Änderungen", () => {
    expect(diffEdits(["a", "b", "c"], ["a", "x", "c"])).toEqual([{ s: 1, e: 2, rep: ["x"] }]);
    expect(diffEdits(["a"], ["a"])).toEqual([]);
    expect(diffEdits([], ["a"])).toEqual([{ s: 0, e: 0, rep: ["a"] }]);
  });
  it("Zufallstest: unabhängige Einzeländerungen verlieren nie Text", () => {
    let seed = 7; const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
    for (let n = 0; n < 200; n++) {
      const L = Array.from({ length: 30 }, (_, i) => `l${i}`);
      const i = Math.floor(rnd() * 14), j = 15 + Math.floor(rnd() * 14);
      const a = [...L]; a[i] = "A" + i; const t = [...L]; t[j] = "T" + j;
      const m = merge3(L.join("\n"), a.join("\n"), t.join("\n"));
      expect(m.clean).toBe(true);
      const o = m.mine.split("\n"); expect(o[i]).toBe("A" + i); expect(o[j]).toBe("T" + j);
    }
  });
});

describe("collab logic", () => {
  it("Token-Bucket begrenzt die Rate", () => {
    let now = 0; const b = makeBucket(10, 3, () => now);
    expect([b(), b(), b(), b()]).toEqual([true, true, true, false]);
    now += 100; expect(b()).toBe(true); expect(b()).toBe(false);
  });
  it("Farben: stabil und bei Kollision eine freie", () => {
    const c = pickColor("u1", new Set());
    expect(pickColor("u1", new Set())).toBe(c);
    expect(pickColor("u1", new Set([c]))).not.toBe(c);
    expect(COLORS).toContain(c);
  });
  it("Zustand vom Client wird bereinigt", () => {
    expect(sanitizeState(null)).toBeNull();
    const s = sanitizeState({ editing: true, section: "  " + "x".repeat(200), cursor: { a: -5, b: 3.7 }, cell: { rowId: "r", fieldId: 3 }, evil: 1 })!;
    expect(s.section!.length).toBe(80); expect(s.cursor).toEqual({ a: 0, b: 3 }); expect(s.cell).toBeNull(); expect((s as any).evil).toBeUndefined();
  });
  it("withLock serialisiert", async () => {
    const order: number[] = [];
    await Promise.all([1, 2, 3].map((n) => withLock("k", async () => { await new Promise((r) => setTimeout(r, 10 - n * 3)); order.push(n); })));
    expect(order).toEqual([1, 2, 3]);
  });
  it("cellKey behandelt leer wie null", () => {
    expect(cellKey("")).toBe(cellKey(null)); expect(cellKey(undefined)).toBe("null"); expect(cellKey(5)).not.toBe(cellKey("5"));
  });
});
