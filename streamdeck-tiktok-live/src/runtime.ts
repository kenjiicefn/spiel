import streamDeck from "@elgato/streamdeck";
import { DEFAULTS, normalize, type Config } from "./config";
import { StatsStore } from "./stats";
import { TikTokLink } from "./tiktok";

interface Session { store: StatsStore; link: TikTokLink; off: () => void }
const clean = (n: unknown) => String(n ?? "").trim().replace(/^@+/, "").toLowerCase();

/**
 * Gemeinsamer Zustand des Plugins. Pro TikTok-Account gibt es eine eigene Verbindung und eigene Zaehler;
 * jede Taste nutzt entweder ihren eigenen Account (Tasten-Einstellung) oder den Standard-Namen (globale Einstellung).
 */
class Runtime {
  config: Config = { ...DEFAULTS };
  private sessions = new Map<string, Session>();
  private bound = new Map<string, string>();   // Tasten-ID -> Account der Taste (leer = Standard)
  private idle = new StatsStore();             // Platzhalter, solange kein Name gesetzt ist
  private changed: () => void = () => {};

  onAnyChange(fn: () => void) { this.changed = fn; this.idle.onChange(fn); }

  nameOf(id: string): string { return this.bound.get(id) || clean(this.config.username); }
  storeOf(id: string): StatsStore { return this.sessions.get(this.nameOf(id))?.store ?? this.idle; }
  linkOf(id: string): TikTokLink | undefined { return this.sessions.get(this.nameOf(id))?.link; }
  ctx(id: string) {
    const name = this.nameOf(id);
    return { s: this.storeOf(id).snapshot, perDiamond: this.config.perDiamond, currency: this.config.currency, name };
  }

  bind(id: string, account: unknown) { this.bound.set(id, clean(account)); this.sync(); }
  unbind(id: string) { this.bound.delete(id); this.sync(); }

  /** Neue globale Einstellungen uebernehmen. */
  apply(raw: Record<string, unknown> | undefined) {
    const prev = this.config;
    this.config = normalize(raw);
    if (prev.signApiKey !== this.config.signApiKey) this.dropAll();
    this.sync();
    this.changed(); // Rate/Waehrung koennen sich geaendert haben -> neu zeichnen
  }

  /** Verbindungen so abgleichen, dass genau die Accounts verbunden sind, die eine sichtbare Taste braucht. */
  private sync() {
    const want = new Set<string>();
    for (const v of this.bound.values()) { const n = v || clean(this.config.username); if (n) want.add(n); }
    for (const n of want) if (!this.sessions.has(n)) {
      const store = new StatsStore();
      const link = new TikTokLink(store, m => streamDeck.logger.info(`[@${n}] ${m}`));
      this.sessions.set(n, { store, link, off: store.onChange(() => this.changed()) });
      link.start(n, this.config.signApiKey);
    }
    for (const [n, s] of [...this.sessions]) if (!want.has(n)) { s.link.stop(); s.off(); this.sessions.delete(n); }
    this.changed();
  }
  private dropAll() { for (const s of this.sessions.values()) { s.link.stop(); s.off(); } this.sessions.clear(); }
}
export const runtime = new Runtime();
