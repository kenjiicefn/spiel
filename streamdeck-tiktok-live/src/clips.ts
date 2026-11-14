import { action, SingletonAction, type KeyDownEvent, type WillAppearEvent } from "@elgato/streamdeck";
import { mkdirSync, readdirSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createClipAudio } from "./clipaudio";
import { ClipPlayer, Recorder } from "./clipplayer";
import { muteControl } from "./mute";
import { faceUri, type Face } from "./render";
import { runtime } from "./runtime";

const mmss = (n: number) => Math.floor(n / 60) + ":" + String(n % 60).padStart(2, "0");
const win = process.platform === "win32";

/** ...\Dokumente\TikTok Live Stats\Saetze  (hier landen aufgenommene Saetze; eigene .wav- und .mp3-Dateien kannst du hineinlegen) */
export const clipDir = () => join(homedir(), "Documents", "TikTok Live Stats", "Saetze");
export const ensureClipDir = () => { mkdirSync(clipDir(), { recursive: true }); return clipDir(); };
export const listClips = (): string[] => { try { return readdirSync(clipDir()).filter(f => /\.(wav|mp3)$/i.test(f)).map(f => join(clipDir(), f)); } catch { return []; } };

export const clipAudio = createClipAudio(dirname(fileURLToPath(import.meta.url))); // bin-Ordner (dort liegt NLayer.dll fuer MP3)
const stamp = () => new Date().toISOString().replace(/[-:T]/g, "").slice(0, 14); // 20261114103005

export const player = new ClipPlayer(listClips, clipAudio, muteControl, () => {
  const c = runtime.config;
  return { minSec: c.clipMinMin * 60, maxSec: c.clipMaxMin * 60, device: c.clipDevice, onlyWhenMuted: c.clipOnlyMuted };
});
export const recorder = new Recorder(clipAudio, () => { ensureClipDir(); return join(clipDir(), `satz-${stamp()}.wav`); });

const plural = (n: number) => `${n} ${n === 1 ? "Satz" : "Sätze"}`;

/** Taste: Saetze automatisch abspielen an/aus (Status und Countdown bis zum naechsten Satz). */
@action({ UUID: "com.kilian.tiktok-live.clips" })
export class ClipsAction extends SingletonAction {
  face(): Face {
    if (!win) return { label: "SÄTZE", value: "–", sub: "nur Windows", dim: true, color: "#8a8f9c" };
    const v = player.view();
    if (!v.enabled) return { label: "SÄTZE", value: "AUS", sub: plural(v.count), color: "#8a8f9c" };
    if (v.error && !v.playing) return { label: "SÄTZE", value: "AN", sub: v.error.length > 14 ? "Fehler" : v.error, color: "#ffc83d", dot: "#ff4d4d" };
    const via = v.route === "cable" ? "Kabel" : v.route === "speakers" ? "Boxen" : "";
    return { label: "SÄTZE", value: "AN", sub: v.playing ? "spielt …" : v.nextSec != null ? mmss(v.nextSec) + (via ? " · " + via : "") : "", color: "#4da3ff", dot: "#2ee66b" };
  }
  refresh() { for (const a of this.actions) if (a.isKey()) void a.setImage(faceUri(this.face())); }
  override onWillAppear(_ev: WillAppearEvent) { this.refresh(); }
  override async onKeyDown(ev: KeyDownEvent) {
    if (!win) { await ev.action.showAlert(); return; }
    if (!player.view().enabled && listClips().length === 0) { ensureClipDir(); await ev.action.showAlert(); this.refresh(); return; } // erst Saetze aufnehmen
    player.toggle(); this.refresh();
  }
}

/** Taste: neuen Satz aufnehmen (druecken = Start, nochmal druecken = Stopp, speichert als .wav). */
@action({ UUID: "com.kilian.tiktok-live.record" })
export class RecordAction extends SingletonAction {
  face(): Face {
    if (!win) return { label: "AUFNAHME", value: "–", sub: "nur Windows", dim: true, color: "#8a8f9c" };
    const v = recorder.view();
    if (v.recording) return { label: "AUFNAHME", value: mmss(v.seconds), sub: "Taste = Stopp", color: "#ff4d4d", dot: "#ff4d4d" };
    if (v.error) return { label: "AUFNAHME", value: "!", sub: v.error.length > 16 ? "Fehler" : v.error, color: "#ff4d4d" };
    if (v.savedAt && Date.now() - v.savedAt < 4000) return { label: "AUFNAHME", value: "OK", sub: "gespeichert", color: "#2ee66b" };
    return { label: "AUFNAHME", value: "REC", sub: plural(listClips().length), color: "#ff4d4d" };
  }
  refresh() { for (const a of this.actions) if (a.isKey()) void a.setImage(faceUri(this.face())); }
  override onWillAppear(_ev: WillAppearEvent) { this.refresh(); }
  override async onKeyDown(ev: KeyDownEvent) {
    if (!win) { await ev.action.showAlert(); return; }
    try { await recorder.toggle(muteControl.isMuted()); } catch { await ev.action.showAlert(); }
    this.refresh();
  }
}
