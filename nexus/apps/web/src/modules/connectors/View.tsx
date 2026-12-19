// Modul „Konnektoren“: Katalog aller Dienste mit Suche, Kategorien, Filtern, ehrlichem Status und Detail-Schublade.
import { t } from "../../i18n";
import { memo, useEffect, useMemo, useRef, useState } from "react";
import { Plug, Search, X, ShieldCheck, Webhook, Link2, Star, LayoutGrid, CircleCheck } from "lucide-react";
import { useStore } from "../../store";
import { Badge, Skeleton, Kbd, toast, PageHeader, useIsMobile } from "../../components/ui";
import { HubEmpty, rise } from "../tasks/hubkit";
import { motion, AnimatePresence } from "../../design/motion";
import { playUi } from "../../design/sounds";
import { useCatalog, ProviderTile, statusOf, cx, searchScore, searchTerms, authKindOf, AUTH_KINDS, CATEGORY_ICONS, type Provider, type Status, type AuthKind } from "./shared";
import ProviderSheet from "./ProviderSheet";
import { MOBILE_HEADER } from "../crm/shared";

const COLOR = "#64d2ff";
type Kind = "all" | AuthKind;
const KINDS: { id: Kind; label: string }[] = [
  { id: "all", label: t("connectorsView.alle_arten") }, { id: "oauth", label: "OAuth" }, { id: "key", label: t("connectorsProviderSheet.api_schluessel") }, { id: "hook", label: "Webhooks" },
];
/** „Webhooks“ = Dienst kann Ereignisse an Nexus schicken (unabhängig von der Anmeldung). */
const matchesKind = (p: Provider, k: Kind) => k === "all" || (k === "hook" ? !!p.webhook : authKindOf(p) === k);

export default function ConnectorsView({ guild }: { guild: any }) {
  const gid = guild.id;
  const mobile = useIsMobile();
  const me = useStore((s) => s.me);
  const { data, error, load } = useCatalog(gid);
  const [q, setQ] = useState("");
  const [cat, setCat] = useState<string>(t("commandPalette.alle"));
  const [kind, setKind] = useState<Kind>("all");
  const [open, setOpen] = useState<string | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const navRef = useRef<HTMLDivElement>(null);

  // Ergebnis aus dem OAuth-Fenster
  useEffect(() => {
    const h = (e: MessageEvent) => {
      if (e.data?.type !== "nexus-oauth") return;
      load();
      if (e.data.ok) { playUi("success"); toast(t("connectorsView.verbindung_hergestellt"), { kind: "success" }); }
      else toast(t("connectorsView.verbindung_fehlgeschlagen"), { kind: "error" });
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

  const providers = data?.providers ?? [];
  const statuses = useMemo(() => new Map(providers.map((p) => [p.id, statusOf(p, data!, me?.id)])), [data, me?.id]);
  const terms = useMemo(() => searchTerms(q), [q]);

  // Treffer der Suche (vor Kategorie/Art) – Grundlage für die Zähler in der Seitenleiste
  const searched = useMemo(() => {
    const scored = providers.map((p) => [p, searchScore(p, terms)] as const).filter(([, s]) => s > 0);
    if (terms.length) scored.sort((a, b) => b[1] - a[1]);
    return scored.map(([p]) => p);
  }, [providers, terms]);
  const byKind = useMemo(() => searched.filter((p) => matchesKind(p, kind)), [searched, kind]);
  const inCat = (p: Provider, c: string) => c === "Alle" || (c === "Beliebt" ? !!p.popular : c === "Verbunden" ? !!statuses.get(p.id)?.connected : p.category === c);
  const list = useMemo(() => byKind.filter((p) => inCat(p, cat)), [byKind, cat, statuses]); // eslint-disable-line react-hooks/exhaustive-deps
  const counts = useMemo(() => {
    const m = new Map<string, number>([["Alle", byKind.length], ["Beliebt", 0], ["Verbunden", 0]]);
    for (const p of byKind) {
      m.set(p.category, (m.get(p.category) ?? 0) + 1);
      if (p.popular) m.set(t("connectorsView.beliebt"), m.get(t("connectorsView.beliebt"))! + 1);
      if (statuses.get(p.id)?.connected) m.set(t("designMobileNav.verbunden"), m.get(t("designMobileNav.verbunden"))! + 1);
    }
    return m;
  }, [byKind, statuses]);
  const kindCounts = useMemo(() => {
    const base = searched.filter((p) => inCat(p, cat));
    return Object.fromEntries(KINDS.map((k) => [k.id, base.filter((p) => matchesKind(p, k.id)).length])) as Record<Kind, number>;
  }, [searched, cat, statuses]); // eslint-disable-line react-hooks/exhaustive-deps

  // Ohne Suche/Filter in „Alle“: nach Kategorien gruppiert
  const grouped = cat === "Alle" && !terms.length && kind === "all";
  const groups = useMemo(() => grouped ? (data?.categories ?? []).map((c) => ({ c, items: list.filter((p) => p.category === c) })).filter((g) => g.items.length) : [], [grouped, list, data?.categories]);

  const connectedCount = [...statuses.values()].filter((s) => s.connected).length;
  const hookCount = data?.hooks.filter((h) => h.enabled).length ?? 0;
  const provider = providers.find((p) => p.id === open);
  const openP = (id: string) => { playUi("open"); setOpen(id); };

  const pick = (c: string) => {
    playUi("tap"); setCat(c);
    const sc = scrollRef.current, nav = navRef.current;
    if (sc && nav) { const top = nav.offsetTop - 16; if (sc.scrollTop > top) sc.scrollTo({ top, behavior: "smooth" }); }
  };
  // In der schmalen Ansicht (waagerechte Leiste) den aktiven Eintrag sichtbar halten
  useEffect(() => { navRef.current?.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]')?.scrollIntoView({ block: "nearest", inline: "nearest" }); }, [cat]);
  const reset = () => { setQ(""); setCat(t("commandPalette.alle")); setKind("all"); };

  const nav: { id: string; label: string; icon: React.ComponentType<{ size?: number; className?: string }> }[] = [
    { id: t("commandPalette.alle"), label: t("commandPalette.alle"), icon: LayoutGrid },
    { id: t("connectorsView.beliebt"), label: t("connectorsView.beliebt"), icon: Star },
    { id: t("designMobileNav.verbunden"), label: t("designMobileNav.verbunden"), icon: CircleCheck },
  ];

  const searchBox = (
    <div className="relative w-full">
      <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-fg-subtle pointer-events-none" />
      <input ref={searchRef} value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("connectorsView.dienst_suchen_2")} aria-label={t("connectorsView.dienst_suchen")}
        onKeyDown={(e) => {
          if (e.key === "Escape") { setQ(""); (e.target as HTMLInputElement).blur(); }
          if (e.key === "Enter" && list[0]) openP(list[0].id);
        }}
        className="field h-10 md:h-8 pl-9 pr-8 text-[13px]" />
      {q ? <button className="absolute right-1 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center text-fg-muted hover:text-fg" onClick={() => setQ("")} aria-label={t("chatChatPanel.suche_leeren")}><X size={14} /></button>
        : <span className="absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none max-md:hidden"><Kbd>/</Kbd></span>}
    </div>
  );

  return (
    <div className="flex-1 flex flex-col min-h-0">
      <PageHeader icon={Plug} color={COLOR} title={t("connectorsView.konnektoren")} className={MOBILE_HEADER}
        tabs={mobile ? <div className="pr-3 pb-1">{searchBox}</div> : undefined}
        actions={mobile ? undefined : <div className="w-[320px] max-w-[42vw]">{searchBox}</div>} />

      <div ref={scrollRef} className="flex-1 overflow-y-auto" style={{ scrollbarGutter: "stable" }}>
        <div className="max-w-[1280px] mx-auto px-4 md:px-6 pb-12 @container overflow-x-clip">
          {/* Hero */}
          <div className="relative mt-4 md:mt-6 rounded-[22px] overflow-hidden surface px-5 py-5 md:px-7 md:py-6">
            <div className="absolute inset-0 pointer-events-none" style={{ background: `radial-gradient(600px 220px at 12% 0%, color-mix(in oklab, ${COLOR} 22%, transparent), transparent), radial-gradient(500px 240px at 95% 120%, color-mix(in oklab, var(--brand) 22%, transparent), transparent)` }} />
            <div className="relative flex flex-wrap items-end gap-6 justify-between">
              <div className="max-w-xl">
                <div className="text-[13px] font-medium text-fg-muted mb-1.5">{t("connectorsView.integrationen")}</div>
                <h2 className="text-[22px] md:text-[26px] leading-tight font-semibold text-fg-strong tracking-tight" style={{ fontFamily: "var(--font-display)" }}>{t("connectorsView.verbinde_nexus_mit_deinen_tools")}</h2>
                <p className="text-[14px] text-fg-muted mt-2">Zahlungen, Bestellungen, Leads und Ereignisse landen direkt im Team-Chat. Mit eigenen Entwickler-Zugängen funktionieren alle Verbindungen live – Secrets werden verschlüsselt gespeichert.</p>
              </div>
              <div className="grid grid-cols-3 gap-2 md:gap-3 w-full md:w-auto">
                <Stat icon={<Link2 size={15} />} value={connectedCount} label="aktiv" />
                <Stat icon={<Webhook size={15} />} value={hookCount} label="Webhooks" />
                <Stat icon={<ShieldCheck size={15} />} value={providers.length} label={t("connectorsView.dienste")} />
              </div>
            </div>
          </div>

          <div ref={navRef} className="mt-3 md:mt-5 grid gap-3 md:gap-5 @min-[860px]:grid-cols-[238px_minmax(0,1fr)] items-start">
            {/* Seitenleiste: Kategorien (bei schmaler Ansicht als waagerechte Leiste) */}
            <nav className="@max-[859px]:sticky @max-[859px]:top-0 @max-[859px]:z-10 @max-[859px]:py-2 @max-[859px]:-mx-4 @max-[859px]:px-4 @max-[859px]:bg-[color-mix(in_oklab,var(--bg-1)_72%,transparent)] @max-[859px]:backdrop-blur-xl @max-[859px]:[mask-image:linear-gradient(90deg,transparent,#000_10px,#000_calc(100%-28px),transparent)] @min-[860px]:sticky @min-[860px]:top-4 @min-[860px]:max-h-[calc(100dvh-104px)] @min-[860px]:overflow-y-auto min-w-0 -mr-1 pr-1 [scrollbar-width:thin]" aria-label={t("connectorsView.kategorien")}>
              <div role="tablist" aria-label={t("connectorsView.kategorien")} aria-orientation="vertical"
                className="flex gap-1 overflow-x-auto pb-1 -mx-1 px-1 @min-[860px]:flex-col @min-[860px]:overflow-visible @min-[860px]:pb-0 [scrollbar-width:none]">
                {nav.map((n) => <NavItem key={n.id} active={cat === n.id} label={n.label} Icon={n.icon} count={counts.get(n.id) ?? 0} onClick={() => pick(n.id)} />)}
                <div className="hidden @min-[860px]:block section-label px-2.5 pt-3 pb-1">{t("connectorsView.kategorien")}</div>
                {(data?.categories ?? []).map((c) => (
                  <NavItem key={c} active={cat === c} label={c} Icon={CATEGORY_ICONS[c] ?? LayoutGrid} count={counts.get(c) ?? 0} dim={!counts.get(c)} onClick={() => pick(c)} />
                ))}
              </div>
            </nav>

            <div className="min-w-0">
              {/* Werkzeugleiste: Trefferzahl + Verbindungsart */}
              <div className="flex flex-wrap items-center gap-3 mb-4 min-h-8">
                <div className="text-[13px] text-fg-muted mr-auto" aria-live="polite">
                  {data && <>
                    <span className="text-fg-strong font-semibold tabular-nums">{list.length}</span> {list.length === 1 ? t("connectorsView.dienst") : t("connectorsView.dienste")}
                    {cat !== "Alle" && <> in <span className="text-fg">{cat}</span></>}
                    {terms.length > 0 && <> für „<span className="text-fg">{q.trim()}</span>“</>}
                  </>}
                </div>
                <div className="inline-flex items-center gap-0.5 p-0.5 rounded-[10px] bg-bg-3 border border-[var(--separator)] max-w-full overflow-x-auto [scrollbar-width:none]" role="group" aria-label={t("connectorsView.verbindungsart")}>
                  {KINDS.map((k) => (
                    <button key={k.id} aria-pressed={kind === k.id} onClick={() => { playUi("tap"); setKind(k.id); }}
                      className={cx("press h-9 md:h-7 px-2.5 rounded-[8px] text-[12.5px] font-medium transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0",
                        kind === k.id ? "bg-bg-2 text-fg-strong shadow-1" : "text-fg-muted hover:text-fg-strong")}>
                      {k.label}{k.id !== "all" && <span className="tabular-nums text-fg-muted text-[11.5px]">{kindCounts[k.id]}</span>}
                    </button>
                  ))}
                </div>
              </div>

              {error && <div className="surface p-4 text-danger text-[13.5px]">{error}</div>}
              {!data && !error && (
                <div className="grid gap-3 grid-cols-[repeat(auto-fill,minmax(250px,1fr))]">
                  {Array.from({ length: 9 }).map((_, i) => <Skeleton key={i} className="h-[138px] !rounded-[14px]" style={{ animationDelay: `${i * 70}ms` }} />)}
                </div>
              )}
              {data && !list.length && (
                <HubEmpty icon={<Search size={28} />} color={COLOR} title={cat === "Verbunden" && !terms.length ? t("connectorsView.noch_nichts_verbunden") : t("connectorsView.kein_dienst_gefunden")}
                  text={cat === "Verbunden" && !terms.length ? t("connectorsView.waehle_einen_dienst_aus_dem")
                    : terms.length ? `Für „${q.trim()}“ gibt es keine Vorlage${cat !== "Alle" || kind !== "all" ? " mit diesen Filtern" : ""}. Mit „Generischer Webhook“, „Eigener OAuth2-Dienst“ oder einem MCP-Server bindest du fast alles an.`
                      : t("connectorsView.mit_diesen_filtern_gibt_es")}
                  actions={<button className="press h-10 px-4 rounded-[10px] glass-subtle text-brand font-medium hover:bg-bg-hover" onClick={reset}>{t("connectorsView.alle_dienste_zeigen")}</button>} />
              )}
              {data && list.length > 0 && (
                <motion.div key={`${cat}|${kind}|${grouped}`} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.22, ease: [0.2, 0.8, 0.2, 1] }}>
                  {grouped ? groups.map((g) => (
                    <section key={g.c} className="mb-7" aria-label={g.c}>
                      <div className="flex items-center gap-2 mb-2.5 px-0.5">
                        <CatIcon c={g.c} />
                        <h3 className="text-[14px] font-semibold text-fg-strong tracking-tight">{g.c}</h3>
                        <span className="text-[12px] text-fg-muted tabular-nums">{g.items.length}</span>
                        <div className="flex-1 h-px bg-[var(--separator)] ml-2" />
                        <button className="text-[12px] text-fg-muted hover:text-brand font-medium" onClick={() => pick(g.c)}>{t("connectorsView.nur_diese")}</button>
                      </div>
                      <Grid items={g.items} statuses={statuses} onOpen={openP} />
                    </section>
                  )) : <Grid items={list} statuses={statuses} onOpen={openP} />}
                </motion.div>
              )}
              {data && !data.canManage && (
                <p className="text-[12.5px] text-fg-muted mt-6 text-center">{t("connectorsView.einrichten_koennen_nur_personen_mit")}</p>
              )}
            </div>
          </div>
        </div>
      </div>
      <AnimatePresence>
        {provider && data && <ProviderSheet key={provider.id} guild={guild} p={provider} data={data} reload={load} onClose={() => setOpen(null)} />}
      </AnimatePresence>
    </div>
  );
}

function CatIcon({ c }: { c: string }) {
  const I = CATEGORY_ICONS[c] ?? LayoutGrid;
  return <span className="w-6 h-6 rounded-[7px] flex items-center justify-center text-fg-muted bg-bg-3"><I size={14} /></span>;
}

function NavItem({ active, label, Icon, count, dim, onClick }: { active: boolean; label: string; Icon: React.ComponentType<{ size?: number; className?: string }>; count: number; dim?: boolean; onClick: () => void }) {
  return (
    <button role="tab" aria-selected={active} onClick={onClick}
      className={cx("press shrink-0 h-10 @min-[860px]:h-[30px] pl-2.5 pr-2 rounded-[9px] text-[13px] font-medium transition-colors flex items-center gap-2 whitespace-nowrap text-left",
        "border @min-[860px]:border-0 @min-[860px]:w-full",
        active ? "bg-brand text-brand-fg border-transparent shadow-1" : cx("border-[var(--separator)] hover:bg-bg-hover hover:text-fg-strong", dim ? "text-fg-muted" : "text-fg-muted"))}>
      <Icon size={15} className="shrink-0 opacity-90" />
      <span className="flex-1 truncate">{label}</span>
      <span aria-hidden className={cx("tabular-nums text-[11.5px] min-w-5 text-right", active ? "opacity-100" : "text-fg-muted")}>{count}</span>
    </button>
  );
}

function Grid({ items, statuses, onOpen }: { items: Provider[]; statuses: Map<string, Status>; onOpen: (id: string) => void }) {
  return (
    <div className="grid gap-3 grid-cols-[repeat(auto-fill,minmax(min(100%,250px),1fr))]">
      {items.map((p, i) => <ProviderCard key={p.id} p={p} status={statuses.get(p.id)!} onOpen={onOpen} i={i} />)}
    </div>
  );
}

function Stat({ icon, value, label }: { icon: React.ReactNode; value: number; label: string }) {
  return (
    <div className="glass-subtle spotlight rounded-2xl px-3 md:px-4 py-2.5 md:min-w-[92px] min-w-0">
      <div className="flex items-center gap-1.5 text-fg-muted text-[12px]">{icon}{label}</div>
      <div className="text-[22px] font-semibold text-fg-strong tabular-nums tracking-tight">{value}</div>
    </div>
  );
}

/** Karte; „content-visibility“ lässt den Browser Karten außerhalb des Sichtbereichs überspringen (flüssig bei ~200 Diensten). */
const ProviderCard = memo(function ProviderCard({ p, status, onOpen, i }: { p: Provider; status: Status; onOpen: (id: string) => void; i: number }) {
  const k = AUTH_KINDS[authKindOf(p)];
  const showStatus = status.tone !== "neutral";
  return (
    <button onClick={() => onOpen(p.id)} data-testid={`provider-${p.id}`}
      style={{ contentVisibility: "auto", containIntrinsicSize: "auto 138px", ...(i < 12 ? rise(i).style : {}) }}
      className={(i < 12 ? "animate-slide-up " : "") + "surface lift spotlight press text-left p-4 flex flex-col gap-2.5 min-h-[138px] focus-visible:outline-2 focus-visible:outline-brand"}>
      <div className="flex items-start gap-3">
        <ProviderTile p={p} size={42} badge />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <span className="font-semibold text-fg-strong text-[14.5px] truncate">{p.name}</span>
            {p.popular && <Star size={12} className="shrink-0 text-warn fill-current opacity-80" aria-label={t("connectorsView.beliebt")} />}
          </div>
          <div className="text-[12px] text-fg-muted truncate">{p.category}{p.scope === "user" ? t("connectorsView.persoenlich") : ""}</div>
        </div>
        {showStatus && <Badge tone={status.tone}>{status.connected && <span className="w-1.5 h-1.5 rounded-full bg-current" />}{status.label}</Badge>}
      </div>
      <p className="text-[13px] text-fg-muted line-clamp-2 flex-1">{p.description}</p>
      <div className="flex items-center gap-1.5 text-[11.5px] text-fg-muted">
        <span className="inline-flex items-center gap-1 h-5 px-1.5 rounded-md bg-bg-3"><k.icon size={11} />{k.short}</span>
        {p.webhook && authKindOf(p) !== "hook" && <span className="inline-flex items-center gap-1 h-5 px-1.5 rounded-md bg-bg-3"><Webhook size={11} />{p.webhook.events.length ? `${p.webhook.events.length} Ereignisse` : "Webhook"}</span>}
        {p.webhook && authKindOf(p) === "hook" && p.webhook.events.length > 0 && <span className="inline-flex items-center h-5 px-1.5 rounded-md bg-bg-3">{t("plural.events", { count: p.webhook.events.length })}</span>}
      </div>
    </button>
  );
});
