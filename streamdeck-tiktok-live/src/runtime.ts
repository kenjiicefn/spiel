import streamDeck from "@elgato/streamdeck";
import { DEFAULTS, normalize, type Config } from "./config";
import { StatsStore } from "./stats";
import { TikTokLink } from "./tiktok";

/** Gemeinsamer Zustand des Plugins: Statistik, Verbindung, Einstellungen. */
class Runtime {
  readonly store = new StatsStore();
  readonly link = new TikTokLink(this.store, m => streamDeck.logger.info(m));
  config: Config = { ...DEFAULTS };
  ctx() { return { s: this.store.snapshot, perDiamond: this.config.perDiamond, currency: this.config.currency }; }

  /** Neue Einstellungen uebernehmen; bei geaendertem Namen/Key neu verbinden. */
  apply(raw: Record<string, unknown> | undefined) {
    const next = normalize(raw);
    const changed = next.username.toLowerCase() !== this.config.username.toLowerCase() || next.signApiKey !== this.config.signApiKey;
    this.config = next;
    if (changed) { this.store.reset(); this.link.start(next.username, next.signApiKey); }
    else this.store.setConnection(this.store.snapshot.conn, this.store.snapshot.connMessage); // nur neu zeichnen (Rate/Waehrung)
  }
}
export const runtime = new Runtime();
