import streamDeck from "@elgato/streamdeck";
import { spawn } from "node:child_process";
import { EarningsFace, FollowersFace, GiftsFace, LikesFace, SessionFace, StatAction, ViewersFace } from "./actions";
import { ClipsAction, RecordAction, clipAudio, ensureClipDir, player, recorder } from "./clips";
import { MuteAction, mic } from "./mute";
import { runtime } from "./runtime";

const all: StatAction[] = [new ViewersFace(), new EarningsFace(), new LikesFace(), new FollowersFace(), new GiftsFace(), new SessionFace()];
const mute = new MuteAction();
for (const a of all) streamDeck.actions.registerAction(a);
streamDeck.actions.registerAction(mute);
const clips = new ClipsAction();
const record = new RecordAction();
streamDeck.actions.registerAction(clips);
streamDeck.actions.registerAction(record);

// Tasten hoechstens einmal pro Sekunde neu zeichnen (TikTok-Likes koennen im Sekundentakt sehr oft kommen)
let pending = false;
const repaint = () => { pending = false; for (const a of all) a.refresh(); };
runtime.onAnyChange(() => { if (!pending) { pending = true; setTimeout(repaint, 500); } });
setInterval(repaint, 5000); // Live-Dauer weiterlaufen lassen
setInterval(() => void mute.poll(), 1000); // Stumm-Taste: Mikrofon-Zustand lesen, Puls steuern
setInterval(() => { void player.tick(); void recorder.tick(); clips.refresh(); record.refresh(); }, 1000); // Saetze: abspielen / Aufnahme / Anzeige

streamDeck.settings.onDidReceiveGlobalSettings(ev => runtime.apply(ev.settings as Record<string, unknown>));

// Einstellungsseite fragt die Mikrofon-Liste an (Auswahlfeld "Mikrofon")
/** Fehlertext fuer die Auswahllisten, damit man sieht, woran es haengt (statt einer stillen, leeren Liste). */
const problem = (e: unknown) => { const m = (e as Error)?.message ?? String(e); return m === "nur Windows" ? "Nur unter Windows verfügbar" : "⚠ Geräteliste nicht lesbar: " + m.slice(0, 80); };

streamDeck.ui.onSendToPlugin(async ev => {
  const p = ev.payload as { event?: string } | null;
  if (p?.event === "getMics") {
    let items: { label: string; value: string }[] = [{ label: "Standard-Mikrofon (Windows)", value: "default" }];
    try { items = items.concat((await mic.list()).map(m => ({ label: m.name + (m.isDefault ? " (Standard)" : ""), value: m.id }))); }
    catch (e) { items = items.concat([{ label: problem(e), value: "default" }]); }
    await streamDeck.ui.sendToPropertyInspector({ event: "getMics", items });
  } else if (p?.event === "getOutputs") {
    let items: { label: string; value: string }[] = [{ label: "Automatisch (Kabel wenn vorhanden, sonst Lautsprecher)", value: "auto" }, { label: "Standard-Lautsprecher (Windows)", value: "default" }];
    try { items = items.concat((await clipAudio.devices()).filter(n => n).map(n => ({ label: n, value: n }))); }
    catch (e) { items = items.concat([{ label: problem(e), value: "auto" }]); }
    await streamDeck.ui.sendToPropertyInspector({ event: "getOutputs", items });
  } else if (p?.event === "openClips" && process.platform === "win32") {
    try { spawn("explorer.exe", [ensureClipDir()], { detached: true, stdio: "ignore" }).unref(); } catch { /* egal */ }
  }
});

await streamDeck.connect();
runtime.apply((await streamDeck.settings.getGlobalSettings()) as Record<string, unknown>);
