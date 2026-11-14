import streamDeck from "@elgato/streamdeck";
import { EarningsFace, FollowersFace, GiftsFace, LikesFace, SessionFace, StatAction, ViewersFace } from "./actions";
import { MuteAction, mic } from "./mute";
import { runtime } from "./runtime";

const all: StatAction[] = [new ViewersFace(), new EarningsFace(), new LikesFace(), new FollowersFace(), new GiftsFace(), new SessionFace()];
const mute = new MuteAction();
for (const a of all) streamDeck.actions.registerAction(a);
streamDeck.actions.registerAction(mute);

// Tasten hoechstens einmal pro Sekunde neu zeichnen (TikTok-Likes koennen im Sekundentakt sehr oft kommen)
let pending = false;
const repaint = () => { pending = false; for (const a of all) a.refresh(); };
runtime.onAnyChange(() => { if (!pending) { pending = true; setTimeout(repaint, 500); } });
setInterval(repaint, 5000); // Live-Dauer weiterlaufen lassen
setInterval(() => void mute.poll(), 1000); // Stumm-Taste: Mikrofon-Zustand lesen, Puls steuern

streamDeck.settings.onDidReceiveGlobalSettings(ev => runtime.apply(ev.settings as Record<string, unknown>));

// Einstellungsseite fragt die Mikrofon-Liste an (Auswahlfeld "Mikrofon")
streamDeck.ui.onSendToPlugin(async ev => {
  const p = ev.payload as { event?: string } | null;
  if (p?.event !== "getMics") return;
  let items: { label: string; value: string }[] = [{ label: "Standard-Mikrofon (Windows)", value: "default" }];
  try { items = items.concat((await mic.list()).map(m => ({ label: m.name + (m.isDefault ? " (Standard)" : ""), value: m.id }))); }
  catch { items = [{ label: "Nur unter Windows verfügbar", value: "default" }]; }
  await streamDeck.ui.sendToPropertyInspector({ event: "getMics", items });
});

await streamDeck.connect();
runtime.apply((await streamDeck.settings.getGlobalSettings()) as Record<string, unknown>);
