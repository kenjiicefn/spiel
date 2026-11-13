import { action, SingletonAction, type KeyAction, type WillAppearEvent, type KeyDownEvent } from "@elgato/streamdeck";
import { duration, compact, money } from "./format";
import { faceUri, type Face } from "./render";
import { earnings, type Snapshot } from "./stats";
import { runtime } from "./runtime";

export type Ctx = { s: Readonly<Snapshot>; perDiamond: number; currency: string };

/** Statuspunkt: gruen = verbunden, gelb = wartet/verbindet, rot = Fehler, ohne = nicht eingerichtet */
function dot(s: Snapshot): string | undefined {
  return s.conn === "connected" ? "#2ee66b" : s.conn === "error" ? "#ff4d4d" : s.conn === "idle" ? undefined : "#ffc83d";
}
function offline(c: Ctx): Face | null {
  const s = c.s;
  if (s.conn === "connected") return null;
  const text = s.conn === "idle" ? "Name fehlt" : s.conn === "connecting" ? "Verbinde …" : s.conn === "waiting" ? s.connMessage || "Nicht live" : "Fehler";
  return { label: "TikTok", value: "–", sub: text, dim: true, dot: dot(s), color: "#8a8f9c" };
}

export abstract class StatAction extends SingletonAction {
  protected abstract face(c: Ctx, press: number): Face;
  private presses = new Map<string, number>(); // pro Taste: wie oft gedrueckt (zum Umschalten der Anzeige)

  private paint(a: KeyAction<any>, c: Ctx) {
    const f = offline(c) ?? this.face(c, this.presses.get(a.id) || 0);
    f.dot = f.dot ?? dot(c.s);
    return a.setImage(faceUri(f));
  }
  refresh() { const c = runtime.ctx(); for (const a of this.actions) if (a.isKey()) void this.paint(a, c); }
  override onWillAppear(ev: WillAppearEvent) { if (ev.action.isKey()) void this.paint(ev.action, runtime.ctx()); }
  override onKeyDown(ev: KeyDownEvent) {
    const c = runtime.ctx();
    if (c.s.conn !== "connected") { runtime.link.retryNow(); return; }       // Verbindung neu versuchen
    this.presses.set(ev.action.id, (this.presses.get(ev.action.id) || 0) + 1); // sonst Anzeige umschalten
    void this.paint(ev.action, runtime.ctx());
  }
}

@action({ UUID: "com.kilian.tiktok-live.viewers" })
export class ViewersFace extends StatAction {
  protected face({ s }: Ctx, p: number): Face {
    return p % 2 === 0
      ? { label: "ZUSCHAUER", value: compact(s.viewers), sub: "Spitze " + compact(s.peakViewers), color: "#25f4ee" }
      : { label: "SPITZE", value: compact(s.peakViewers), sub: "Jetzt " + compact(s.viewers), color: "#25f4ee" };
  }
}
@action({ UUID: "com.kilian.tiktok-live.earnings" })
export class EarningsFace extends StatAction {
  protected face(c: Ctx, p: number): Face {
    const e = earnings(c.s.diamonds, c.perDiamond);
    return p % 2 === 0
      ? { label: "EINNAHMEN", value: money(e, c.currency).replace(" " + c.currency, ""), sub: c.currency + " (geschätzt)", color: "#2ee66b" }
      : { label: "DIAMANTEN", value: compact(c.s.diamonds), sub: "= " + money(e, c.currency), color: "#2ee66b" };
  }
}
@action({ UUID: "com.kilian.tiktok-live.likes" })
export class LikesFace extends StatAction {
  protected face({ s }: Ctx): Face { return { label: "LIKES", value: compact(s.likes), color: "#ff2d6f", sub: s.shares ? compact(s.shares) + " geteilt" : "" }; }
}
@action({ UUID: "com.kilian.tiktok-live.followers" })
export class FollowersFace extends StatAction {
  protected face({ s }: Ctx): Face { return { label: "FOLLOWER", value: "+" + compact(s.followers), color: "#ffc83d" }; }
}
@action({ UUID: "com.kilian.tiktok-live.gifts" })
export class GiftsFace extends StatAction {
  protected face({ s }: Ctx, p: number): Face {
    return p % 2 === 0
      ? { label: "GESCHENKE", value: compact(s.giftEvents), sub: compact(s.diamonds) + " Diamanten", color: "#b46bff" }
      : { label: "TOP-GESCHENK", value: s.topGift || "–", sub: "", color: "#b46bff" };
  }
}
@action({ UUID: "com.kilian.tiktok-live.session" })
export class SessionFace extends StatAction {
  protected face({ s }: Ctx): Face {
    const t = s.startedAt ? duration((Date.now() - s.startedAt) / 1000) : "0:00";
    return { label: "LIVE-DAUER", value: t, sub: "halten = Reset", color: "#8ab4ff" };
  }
  private downAt = 0;
  override onKeyDown(ev: KeyDownEvent) { this.downAt = Date.now(); if (runtime.ctx().s.conn !== "connected") runtime.link.retryNow(); }
  override onKeyUp() { if (this.downAt && Date.now() - this.downAt >= 1000) runtime.store.reset(); this.downAt = 0; }
}
