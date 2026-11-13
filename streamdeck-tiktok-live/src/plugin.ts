import streamDeck from "@elgato/streamdeck";
import { EarningsFace, FollowersFace, GiftsFace, LikesFace, SessionFace, StatAction, ViewersFace } from "./actions";
import { runtime } from "./runtime";

const all: StatAction[] = [new ViewersFace(), new EarningsFace(), new LikesFace(), new FollowersFace(), new GiftsFace(), new SessionFace()];
for (const a of all) streamDeck.actions.registerAction(a);

// Tasten hoechstens einmal pro Sekunde neu zeichnen (TikTok-Likes koennen im Sekundentakt sehr oft kommen)
let pending = false;
const repaint = () => { pending = false; for (const a of all) a.refresh(); };
runtime.store.onChange(() => { if (!pending) { pending = true; setTimeout(repaint, 500); } });
setInterval(repaint, 5000); // Live-Dauer weiterlaufen lassen

streamDeck.settings.onDidReceiveGlobalSettings(ev => runtime.apply(ev.settings as Record<string, unknown>));

await streamDeck.connect();
runtime.apply((await streamDeck.settings.getGlobalSettings()) as Record<string, unknown>);
