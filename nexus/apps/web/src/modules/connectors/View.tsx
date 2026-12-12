// Modul „Konnektoren“: Katalog aller Dienste mit Suche, Kategorien, ehrlichem Status und Detail-Schublade.
import { useEffect, useMemo, useRef, useState } from "react";
import { Plug, Search, X, ShieldCheck, Webhook, Link2 } from "lucide-react";
import { useStore } from "../../store";
import { Badge, EmptyState, Skeleton, Kbd, toast } from "../../components/ui";
import { motion, AnimatePresence, spring } from "../../design/motion";
import { playUi } from "../../design/sounds";
import { useCatalog, ProviderTile, statusOf, cx, type Provider } from "./shared";
import ProviderSheet from "./ProviderSheet";

const COLOR = "#64d2ff";

export default function ConnectorsView({ guild }: { guild: any }) {
  const gid = guild.id;
  const me = useStore((s) => s.me);
  const { data, error, load } = useCatalog(gid);
  const [q, setQ] = useState("");
  const [cat, setCat] = useState<string>("Alle");
  const [open, setOpen] = useState<string | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  // Ergebnis aus dem OAuth-Fenster
  useEffect(() => {
    const h = (e: MessageEvent) => {
      if (e.data?.type !== "nexus-oauth") return;
      load();
      if (e.data.ok) { playUi("success"); toast("Verbindung hergestellt", { kind: "success" }); }
      else toast("Verbindung fehlgeschlagen", { kind: "error" });
    };
    window.addEventListener("message", h);
    return () => window.removeEventListener("message", h);
  }, [load]);

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (e.key === "/" && !open && !el.closest("input, textarea, select, [contenteditable=true]")) { e.preventDefault(); searchRef.current?.focus(); }
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [open]);

  const statuses = useMemo(() => new Map((data?.providers ?? []).map((p) => [p.id, statusOf(p, data!, me?.id)])), [data, me?.id]);
  const list = useMemo(() => {
    if (!data) return [];
    const s = q.trim().toLowerCase();
    return data.providers.filter((p) => {
      if (cat === "Verbunden" && !statuses.get(p.id)?.connected) return false;
      if (cat !== "Alle" && cat !== "Verbunden" && p.category !== cat) return false;
      if (!s) return true;
      return [p.name, p.description, p.category, ...p.keywords, ...p.capabilities].join(" ").toLowerCase().includes(s);
    });
  }, [data, q, cat, statuses]);
  const connectedCount = [...statuses.values()].filter((s) => s.connected).length;
  const hookCount = data?.hooks.filter((h) => h.enabled).length ?? 0;
  const chips = ["Alle", "Verbunden", ...(data?.categories ?? [])];
  const provider = data?.providers.find((p) => p.id === open);

  return (
    <div className="flex-1 flex flex-col min-h-0">
      <div className="h-14 px-5 flex items-center gap-3 shrink-0 border-b border-[var(--separator)]">
        <div className="w-8 h-8 rounded-[9px] flex items-center justify-center text-white shrink-0" style={{ background: `linear-gradient(135deg, ${COLOR}, color-mix(in oklab, ${COLOR} 60%, #000))` }}><Plug size={17} /></div>
        <h1 className="text-[17px] font-semibold text-fg-strong tracking-tight" style={{ fontFamily: "var(--font-display)" }}>Konnektoren</h1>
        <div className="flex-1" />
        <div className="relative w-[260px] max-w-[40vw]">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-fg-subtle pointer-events-none" />
          <input ref={searchRef} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Dienst suchen …" aria-label="Dienst suchen"
            onKeyDown={(e) => { if (e.key === "Escape") { setQ(""); (e.target as HTMLInputElement).blur(); } }}
            className="field h-8 pl-9 pr-8 text-[13px]" />
          {q ? <button className="absolute right-2 top-1/2 -translate-y-1/2 text-fg-subtle hover:text-fg" onClick={() => setQ("")} aria-label="Suche leeren"><X size={14} /></button>
            : <span className="absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none"><Kbd>/</Kbd></span>}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto">
        <div className="max-w-[1180px] mx-auto px-6 pb-10">
          {/* Hero */}
          <div className="relative mt-6 rounded-[22px] overflow-hidden surface px-7 py-7">
            <div className="absolute inset-0 pointer-events-none" style={{ background: `radial-gradient(600px 220px at 12% 0%, color-mix(in oklab, ${COLOR} 22%, transparent), transparent), radial-gradient(500px 240px at 95% 120%, color-mix(in oklab, var(--brand) 22%, transparent), transparent)` }} />
            <div className="relative flex flex-wrap items-end gap-6 justify-between">
              <div className="max-w-xl">
                <div className="text-[13px] font-medium text-fg-muted mb-1.5">Integrationen</div>
                <h2 className="text-[26px] leading-tight font-semibold text-fg-strong tracking-tight" style={{ fontFamily: "var(--font-display)" }}>Verbinde Nexus mit deinen Tools</h2>
                <p className="text-[14px] text-fg-muted mt-2">Zahlungen, Bestellungen und Ereignisse landen direkt im Team-Chat. Mit eigenen Entwickler-Zugängen funktionieren alle Verbindungen live – Secrets werden verschlüsselt gespeichert.</p>
              </div>
              <div className="flex gap-3">
                <Stat icon={<Link2 size={15} />} value={connectedCount} label="aktiv" />
                <Stat icon={<Webhook size={15} />} value={hookCount} label="Webhooks" />
                <Stat icon={<ShieldCheck size={15} />} value={data?.providers.length ?? 0} label="Dienste" />
              </div>
            </div>
          </div>

          {/* Kategorien */}
          <div className="flex gap-1.5 flex-wrap mt-5 mb-4" role="tablist" aria-label="Kategorien">
            {chips.map((c) => (
              <button key={c} role="tab" aria-selected={cat === c} onClick={() => { playUi("tap"); setCat(c); }}
                className={cx("press h-8 px-3 rounded-full text-[13px] font-medium transition-colors border",
                  cat === c ? "bg-brand text-brand-fg border-transparent shadow-1" : "border-[var(--separator)] text-fg-muted hover:text-fg-strong hover:bg-bg-hover")}>
                {c}{c === "Verbunden" && connectedCount > 0 && <span className="ml-1.5 tabular-nums opacity-80">{connectedCount}</span>}
              </button>
            ))}
          </div>

          {error && <div className="surface p-4 text-danger text-[13.5px]">{error}</div>}
          {!data && !error && (
            <div className="grid gap-3 grid-cols-[repeat(auto-fill,minmax(260px,1fr))]">
              {Array.from({ length: 9 }).map((_, i) => <Skeleton key={i} className="h-[132px] rounded-[14px]" />)}
            </div>
          )}
          {data && !list.length && (
            <EmptyState icon={<Search size={24} />} title={cat === "Verbunden" ? "Noch nichts verbunden" : "Kein Dienst gefunden"}
              text={cat === "Verbunden" ? "Wähle einen Dienst aus dem Katalog und folge den Einrichtungsschritten." : `Für „${q}“ gibt es keine Vorlage. Mit „Generischer Webhook“, „Eigener OAuth2-Dienst“ oder einem MCP-Server bindest du fast alles an.`}
              action={<button className="text-brand font-medium hover:underline" onClick={() => { setQ(""); setCat("Alle"); }}>Alle Dienste zeigen</button>} />
          )}
          {data && list.length > 0 && (
            <motion.div layout className="grid gap-3 grid-cols-[repeat(auto-fill,minmax(260px,1fr))]">
              <AnimatePresence initial={false}>
                {list.map((p, i) => <ProviderCard key={p.id} p={p} i={i} status={statuses.get(p.id)!} onOpen={() => { playUi("open"); setOpen(p.id); }} />)}
              </AnimatePresence>
            </motion.div>
          )}
          {data && !data.canManage && (
            <p className="text-[12.5px] text-fg-subtle mt-6 text-center">Einrichten können nur Personen mit dem Recht „Konnektoren & Automationen verwalten“. Persönliche Verbindungen (z. B. Spotify) kann jede Person selbst herstellen.</p>
          )}
        </div>
      </div>
      <AnimatePresence>
        {provider && data && <ProviderSheet key={provider.id} guild={guild} p={provider} data={data} reload={load} onClose={() => setOpen(null)} />}
      </AnimatePresence>
    </div>
  );
}

function Stat({ icon, value, label }: { icon: React.ReactNode; value: number; label: string }) {
  return (
    <div className="glass-subtle rounded-2xl px-4 py-2.5 min-w-[92px]">
      <div className="flex items-center gap-1.5 text-fg-muted text-[12px]">{icon}{label}</div>
      <div className="text-[22px] font-semibold text-fg-strong tabular-nums tracking-tight">{value}</div>
    </div>
  );
}

function ProviderCard({ p, i, status, onOpen }: { p: Provider; i: number; status: ReturnType<typeof statusOf>; onOpen: () => void }) {
  return (
    <motion.button layout initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0, transition: { ...spring, delay: Math.min(i, 14) * 0.018 } }} exit={{ opacity: 0, scale: 0.97 }}
      onClick={onOpen} data-testid={`provider-${p.id}`}
      className="surface lift press text-left p-4 flex flex-col gap-3 min-h-[132px] focus-visible:outline-2 focus-visible:outline-brand">
      <div className="flex items-start gap-3">
        <ProviderTile p={p} size={42} />
        <div className="min-w-0 flex-1">
          <div className="font-semibold text-fg-strong text-[14.5px] truncate">{p.name}</div>
          <div className="text-[12px] text-fg-subtle">{p.category}{p.scope === "user" ? " · persönlich" : ""}</div>
        </div>
        <Badge tone={status.tone}>{status.connected && <span className="w-1.5 h-1.5 rounded-full bg-current" />}{status.label}</Badge>
      </div>
      <p className="text-[13px] text-fg-muted line-clamp-2">{p.description}</p>
    </motion.button>
  );
}
