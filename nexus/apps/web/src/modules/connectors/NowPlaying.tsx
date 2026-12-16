// Spotify „Hört gerade“. Einhängen:
//   Profil:       <NowPlaying userId={user.id} />            (zeigt nichts, wenn nicht verbunden/nichts läuft)
//   Nutzerleiste: <NowPlaying compact />                      (eigener Status, eine Zeile)
// Daten: GET /api/me/now-playing bzw. /api/users/:id/now-playing (Server-Cache 20 s), Fortschritt wird lokal hochgezählt.
import { t as tr } from "../../i18n";
import { useEffect, useState } from "react";
import { Music } from "lucide-react";
import { api } from "../../api";

type NP = { connected: boolean; playing: boolean; error?: string; track?: { title: string; artists: string; album: string; cover: string | null; url: string | null; durationMs: number; progressMs: number; isPlaying: boolean; fetchedAt: number } };

const fmt = (ms: number) => { const s = Math.max(0, Math.floor(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };

export function useNowPlaying(userId?: string, pollMs = 20_000) {
  const [np, setNp] = useState<NP | null>(null);
  const [recv, setRecv] = useState(0);
  useEffect(() => {
    let alive = true;
    const load = () => api<NP>(userId ? `/users/${userId}/now-playing` : "/me/now-playing").then((d) => { if (alive) { setNp(d); setRecv(Date.now()); } }).catch(() => alive && setNp(null));
    load();
    const t = setInterval(() => { if (!document.hidden) load(); }, pollMs);
    return () => { alive = false; clearInterval(t); };
  }, [userId, pollMs]);
  return { np, recv };
}

export default function NowPlaying({ userId, compact }: { userId?: string; compact?: boolean }) {
  const { np, recv } = useNowPlaying(userId);
  const [, tick] = useState(0);
  const playing = !!np?.track?.isPlaying;
  useEffect(() => { if (!playing) return; const t = setInterval(() => tick((x) => x + 1), 1000); return () => clearInterval(t); }, [playing]);
  if (!np?.connected || !np.track) {
    if (!compact && !userId && np?.connected) return <div className="flex items-center gap-2 text-[12.5px] text-fg-muted"><Music size={14} />{np.error ? `Spotify: ${np.error}` : tr("connectorsNowPlaying.gerade_laeuft_nichts")}</div>;
    return null;
  }
  const t = np.track;
  const progress = Math.min(t.durationMs, t.progressMs + (playing ? Date.now() - recv : 0));
  const pct = t.durationMs ? (progress / t.durationMs) * 100 : 0;
  const Wrap = (p: any) => t.url ? <a href={t.url} target="_blank" rel="noreferrer" {...p} /> : <div {...p} />;

  if (compact) {
    return (
      <Wrap className="flex items-center gap-2 min-w-0 rounded-lg px-1.5 py-1 hover:bg-bg-hover transition-colors" title={`${t.title} – ${t.artists}`}>
        {t.cover ? <img src={t.cover} alt="" className="w-6 h-6 rounded-[5px] object-cover shrink-0" /> : <Music size={14} className="text-[#1db954] shrink-0" />}
        <div className="min-w-0 flex-1 leading-tight">
          <div className="text-[11.5px] font-medium text-fg-strong truncate">{t.title}</div>
          <div className="text-[10.5px] text-fg-muted truncate">{t.artists}</div>
        </div>
        {playing && <Bars />}
      </Wrap>
    );
  }
  return (
    <Wrap className="flex items-center gap-3 rounded-[14px] p-2.5 glass-subtle hover:bg-bg-hover transition-colors" data-testid="now-playing">
      {t.cover ? <img src={t.cover} alt="" className="w-14 h-14 rounded-[10px] object-cover shrink-0 shadow-1" /> : <div className="w-14 h-14 rounded-[10px] bg-bg-3 flex items-center justify-center"><Music size={20} /></div>}
      <div className="min-w-0 flex-1">
        <div className="text-[11px] font-medium flex items-center gap-1.5" style={{ color: "color-mix(in oklab, #1db954 75%, var(--fg-strong))" }}>{playing ? <><Bars /> {tr("connectorsNowPlaying.hoert_gerade_auf_spotify")}</> : tr("connectorsNowPlaying.pausiert_auf_spotify")}</div>
        <div className="text-[13.5px] font-semibold text-fg-strong truncate">{t.title}</div>
        <div className="text-[12px] text-fg-muted truncate">{t.artists}{t.album ? ` · ${t.album}` : ""}</div>
        <div className="flex items-center gap-2 mt-1.5">
          <span className="text-[10.5px] text-fg-muted tabular-nums w-8">{fmt(progress)}</span>
          <div className="flex-1 h-[3px] rounded-full bg-[color-mix(in_oklab,var(--fg-muted)_25%,transparent)] overflow-hidden"><div className="h-full rounded-full bg-fg-strong transition-[width] duration-1000 ease-linear" style={{ width: `${pct}%` }} /></div>
          <span className="text-[10.5px] text-fg-muted tabular-nums w-8 text-right">{fmt(t.durationMs)}</span>
        </div>
      </div>
    </Wrap>
  );
}

function Bars() {
  return (
    <span className="inline-flex items-end gap-[2px] h-2.5" aria-hidden>
      {[0, 1, 2].map((i) => <span key={i} className="w-[2px] rounded-full bg-[#1db954] animate-pulse" style={{ height: `${[60, 100, 40][i]}%`, animationDelay: `${i * 0.18}s`, animationDuration: "0.9s" }} />)}
    </span>
  );
}
