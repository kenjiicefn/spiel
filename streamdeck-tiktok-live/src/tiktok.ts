import { ControlEvent, TikTokLiveConnection, WebcastEvent } from "tiktok-live-connector";
import type { StatsStore } from "./stats";

type Log = (msg: string) => void;
const num = (v: unknown) => { const n = Number(v); return Number.isFinite(n) ? n : 0; };

/**
 * Haelt die Verbindung zum TikTok-Live (inoffiziell, ueber tiktok-live-connector) und fuettert den StatsStore.
 * Verbindet sich nach Verbindungsabbruechen oder solange der Live noch nicht laeuft automatisch neu.
 */
export class TikTokLink {
  private conn: TikTokLiveConnection | null = null;
  private timer: NodeJS.Timeout | null = null;
  private gen = 0; // erhoeht sich bei jedem Neustart, damit alte Callbacks verfallen
  private user = "";
  private key = "";

  constructor(private store: StatsStore, private log: Log) {}

  /** (Neu) verbinden. Ohne Benutzername wird getrennt. */
  start(username: string, signApiKey?: string) {
    this.stop();
    this.user = username; this.key = signApiKey || "";
    if (!username) { this.store.setConnection("idle", "Kein Name"); return; }
    this.connect(this.gen);
  }

  stop() {
    this.gen++;
    if (this.timer) { clearTimeout(this.timer); this.timer = null; }
    const c = this.conn; this.conn = null;
    if (c) { try { c.disconnect(); } catch { /* egal */ } }
  }

  /** Sofort neu versuchen (Tastendruck). */
  retryNow() { if (this.user) this.start(this.user, this.key); }

  private later(gen: number, ms: number) {
    if (gen !== this.gen) return;
    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(() => { if (gen === this.gen) this.connect(gen); }, ms);
  }

  private connect(gen: number) {
    if (gen !== this.gen) return;
    const store = this.store;
    store.setConnection("connecting", "Verbinde …");
    const opts: Record<string, unknown> = {};
    if (this.key) opts.signApiKey = this.key;
    const conn = new TikTokLiveConnection(this.user, opts as never);
    this.conn = conn;
    const live = () => gen === this.gen && this.conn === conn;
    const on = (ev: string, fn: (d: any) => void) => (conn as any).on(ev, (d: any) => { if (live()) { try { fn(d); } catch (e) { this.log("Ereignisfehler: " + e); } } });

    on(WebcastEvent.ROOM_USER, d => store.setViewers(num(d.viewerCount ?? d.totalUser ?? d.popularity ?? d.total)));
    on(WebcastEvent.LIKE, d => store.addLikes(num(d.likeCount ?? d.count), num(d.totalLikeCount ?? d.total)));
    on(WebcastEvent.FOLLOW, d => store.addFollower(String(d?.user?.userId ?? d?.user?.id ?? d?.userId ?? "") || undefined));
    on(WebcastEvent.SHARE, () => store.addShare());
    on(WebcastEvent.GIFT, d => {
      const g = d.giftDetails || d.gift || {};
      const type = g.type ?? g.giftType;
      const ended = d.repeatEnd === true || num(d.repeatEnd) > 0;
      if (type === 1 && !ended) return; // Serien-Geschenk: erst am Ende der Serie zaehlen
      const each = num(g.diamondCount ?? d.diamondCount ?? d.giftDiamondCount) || 0;
      const repeat = num(d.repeatCount ?? d.comboCount ?? d.groupCount) || 1;
      store.addGift(String(g.name || g.giftName || d.giftName || "Geschenk"), each, repeat);
    });
    on(WebcastEvent.STREAM_END, () => { store.setConnection("waiting", "Live beendet"); this.later(gen, 20_000); });
    (conn as any).on(ControlEvent.DISCONNECTED, () => {
      if (!live()) return;
      store.setConnection("waiting", "Getrennt"); this.later(gen, 15_000);
    });
    (conn as any).on(ControlEvent.ERROR, (e: any) => { if (live()) this.log("TikTok-Fehler: " + (e?.info || e?.message || e)); });

    conn.connect().then((state: any) => {
      if (!live()) return;
      store.setConnection("connected", "Verbunden");
      // Anfangswert der Zuschauer aus dem Raum-Info (kommt sonst erst mit dem naechsten roomUser-Ereignis)
      const n = num(state?.roomInfo?.user_count ?? state?.roomInfo?.stats?.user_count);
      if (n > 0) store.setViewers(n);
    }).catch((err: any) => {
      if (gen !== this.gen) return;
      const msg = String(err?.message || err);
      const offline = /offline|not live|isn't live|UserOffline/i.test(msg + " " + (err?.name || ""));
      this.log("Verbindung fehlgeschlagen: " + msg);
      store.setConnection(offline ? "waiting" : "error", offline ? "Nicht live" : "Fehler");
      this.later(gen, offline ? 20_000 : 30_000);
    });
  }
}
