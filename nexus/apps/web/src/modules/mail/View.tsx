// Modul „Posteingang“: E-Mail-Postfächer (IMAP/SMTP), Konversationen, Lesen, Antworten, Kunden- und Aufgaben-Verknüpfung.
import { t, fmtRelative, fmtTime, fmtDate } from "../../i18n";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Mail, Inbox, PenSquare, RefreshCw, Search, Settings2, Paperclip, Building2, Send, FileText, Loader2, AlertTriangle, X } from "lucide-react";
import { api } from "../../api";
import { useStore } from "../../store";
import { Badge, Button, Chip, IconButton, ScrollRow, Select, toast } from "../../components/ui";
import { HubEmpty, rise, SkelRows } from "../tasks/hubkit";
import { useHubUpdates } from "../tasks/shared";
import { InitialsAvatar, ModuleHeader } from "../crm/shared";
import { AccountsDialog } from "./Accounts";
import { Compose } from "./Compose";
import { Reader } from "./Reader";
import { senderOf, type Account, type ComposeInit, type Draft, type ThreadItem } from "./shared";

type Filter = "all" | "unread" | "customer" | "sent" | "drafts";
export const COMPOSE_KEY = "nexus.mail.compose";
const cx = (...c: unknown[]) => c.filter(Boolean).join(" ");
const shortTime = (iso: string) => { const d = new Date(iso), n = new Date(); return d.toDateString() === n.toDateString() ? fmtTime(d) : d.getFullYear() === n.getFullYear() ? fmtDate(d, { day: "2-digit", month: "short" }) : fmtDate(d); };

export default function View({ guild }: { guild: any }) {
  const gid = guild.id as string;
  const me = useStore((s) => s.me);
  const [accounts, setAccounts] = useState<Account[] | null>(null);
  const [items, setItems] = useState<ThreadItem[] | null>(null);
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [filter, setFilter] = useState<Filter>("all");
  const [account, setAccount] = useState("");
  const [q, setQ] = useState(""); const [dq, setDq] = useState("");
  const [sel, setSel] = useState<{ account_id: string; thread_id: string } | null>(null);
  const [composeInit, setComposeInit] = useState<ComposeInit | null>(null);
  const [dialog, setDialog] = useState<null | "accounts" | "new">(null);
  const [syncing, setSyncing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const listRef = useRef<HTMLUListElement>(null);
  const canWrite = useMemo(() => ((guild.permissions ?? 0) & (1 << 18)) !== 0, [guild.permissions]);

  const loadAccounts = useCallback(async () => { try { setAccounts(await api<Account[]>(`/guilds/${gid}/mail/accounts`)); } catch (e: any) { setAccounts([]); toast(e.message, { kind: "error" }); } }, [gid]);
  const loadList = useCallback(async () => {
    try {
      if (filter === "drafts") { setDrafts(await api<Draft[]>(`/guilds/${gid}/mail/drafts`)); setItems([]); setHasMore(false); return; }
      const p = new URLSearchParams({ filter }); if (account) p.set("account_id", account); if (dq.trim()) p.set("q", dq.trim());
      const r = await api<{ items: ThreadItem[]; hasMore: boolean }>(`/guilds/${gid}/mail/threads?${p}`);
      setItems(r.items); setHasMore(r.hasMore);
    } catch (e: any) { setItems([]); toast(e.message, { kind: "error" }); }
  }, [gid, filter, account, dq]);
  const reload = useCallback(() => { loadAccounts(); loadList(); }, [loadAccounts, loadList]);

  useEffect(() => { const i = setTimeout(() => setDq(q), 250); return () => clearTimeout(i); }, [q]);
  useEffect(() => { setAccounts(null); setItems(null); setSel(null); loadAccounts(); }, [gid]);   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (accounts?.length) loadList(); else if (accounts) setItems([]); }, [accounts?.length, loadList]);   // eslint-disable-line react-hooks/exhaustive-deps
  useHubUpdates(gid, ["mail"], reload);
  useEffect(() => {   // wenn gerade nichts offen ist, regelmäßig nachladen (Abruf läuft serverseitig im Hintergrund)
    const i = setInterval(() => { if (document.visibilityState === "visible") reload(); }, 60_000); return () => clearInterval(i);
  }, [reload]);

  // Aus der Befehlspalette: „Neue E-Mail“
  const accountsRef = useRef(accounts); accountsRef.current = accounts;
  useEffect(() => {
    const go = () => {
      const a = accountsRef.current;
      if (a && sessionStorage.getItem(COMPOSE_KEY)) { sessionStorage.removeItem(COMPOSE_KEY); if (a.some((x) => x.can_send)) setComposeInit(blankCompose()); else setDialog("new"); }
    };
    go(); window.addEventListener("nexus:mail-compose", go);
    return () => window.removeEventListener("nexus:mail-compose", go);
  }, [accounts]);   // eslint-disable-line react-hooks/exhaustive-deps

  const blankCompose = (): ComposeInit => ({ account_id: account || accounts?.find((a) => a.mine)?.id, to: [], cc: [], subject: "", body: "", reply_to_id: null, forward_of: null });
  const syncAll = async () => {
    const mine = (accounts ?? []).filter((a) => a.mine && a.enabled); if (!mine.length) return;
    setSyncing(true);
    try { const rs = await Promise.all(mine.map((a) => api<{ fetched: number; error?: string }>(`/mail/accounts/${a.id}/sync`, { method: "POST" }))); const n = rs.reduce((s, r) => s + r.fetched, 0); const bad = rs.find((r) => r.error);
      if (bad) toast(bad.error!, { kind: "error" }); else toast(n ? t("mail.fetched", { count: n }) : t("mail.upToDate"), { kind: "success" }); reload(); }
    catch (e: any) { toast(e.message, { kind: "error" }); } finally { setSyncing(false); }
  };
  const more = async () => {
    if (!items?.length) return; setLoadingMore(true);
    try { const p = new URLSearchParams({ filter, before: items[items.length - 1].last_at }); if (account) p.set("account_id", account); if (dq.trim()) p.set("q", dq.trim());
      const r = await api<{ items: ThreadItem[]; hasMore: boolean }>(`/guilds/${gid}/mail/threads?${p}`); setItems([...items, ...r.items]); setHasMore(r.hasMore); } finally { setLoadingMore(false); }
  };
  const onListKey = (e: React.KeyboardEvent) => {
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    const btns = [...(listRef.current?.querySelectorAll<HTMLButtonElement>("button[data-thread]") ?? [])]; const i = btns.indexOf(document.activeElement as HTMLButtonElement);
    if (i < 0) return; e.preventDefault(); btns[Math.max(0, Math.min(btns.length - 1, i + (e.key === "ArrowDown" ? 1 : -1)))]?.focus();
  };

  const unreadTotal = (accounts ?? []).reduce((s, a) => s + a.unread, 0);
  const errorAcc = (accounts ?? []).find((a) => a.mine && a.last_status === "error");
  const noAccounts = accounts && accounts.length === 0;
  const owned = (accounts ?? []).filter((a) => a.mine).length;

  return (
    <div className="flex-1 min-w-0 min-h-0 flex flex-col" data-module="mail">
      <ModuleHeader icon={<Mail size={16} />} color="#0a84ff" title={t("mail.title")}>
        {!noAccounts && accounts && <>
          <Button icon={<PenSquare size={15} />} onClick={() => setComposeInit(blankCompose())} disabled={!accounts.some((a) => a.can_send)} data-action="compose">{t("mail.compose.new")}</Button>
          <IconButton label={t("mail.refresh")} onClick={syncAll} disabled={syncing || !owned} data-action="refresh">{syncing ? <Loader2 size={17} className="animate-spin" /> : <RefreshCw size={17} />}</IconButton>
          <IconButton label={t("mail.accounts")} onClick={() => setDialog("accounts")} data-action="accounts"><Settings2 size={17} /></IconButton>
        </>}
      </ModuleHeader>

      {accounts === null ? <div className="p-5"><SkelRows n={7} h="h-[68px]" /></div> : noAccounts ? (
        <div className="flex-1 overflow-y-auto"><HubEmpty icon={<Inbox size={30} />} color="#0a84ff" title={t("mail.empty.title")} text={t("mail.empty.text")}
          actions={<Button icon={<Mail size={15} />} onClick={() => setDialog("new")} data-action="connect">{t("mail.empty.connect")}</Button>} /></div>
      ) : (
        <div className="flex-1 min-h-0 flex">
          {/* Liste */}
          <section className={cx("flex flex-col min-h-0 border-r border-[var(--separator)] md:w-[368px] md:shrink-0 max-md:flex-1 min-w-0", sel && "max-md:hidden")} aria-label={t("mail.list")}>
            <div className="p-3 space-y-2.5 shrink-0">
              <div className="relative"><Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-fg-subtle pointer-events-none" aria-hidden />
                <input className="field pl-9 pr-8" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("mail.search")} aria-label={t("mail.search")} data-search />
                {q && <button type="button" aria-label={t("mail.clearSearch")} className="absolute right-1.5 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center text-fg-subtle hover:text-fg" onClick={() => setQ("")}><X size={14} /></button>}</div>
              <ScrollRow>
                <Chip active={filter === "all"} onClick={() => setFilter("all")}>{t("mail.filter.all")}</Chip>
                <Chip active={filter === "unread"} onClick={() => setFilter("unread")} count={unreadTotal || undefined}>{t("mail.filter.unread")}</Chip>
                <Chip active={filter === "customer"} onClick={() => setFilter("customer")}>{t("mail.filter.customer")}</Chip>
                <Chip active={filter === "sent"} onClick={() => setFilter("sent")}>{t("mail.filter.sent")}</Chip>
                <Chip active={filter === "drafts"} onClick={() => setFilter("drafts")}>{t("mail.filter.drafts")}</Chip>
              </ScrollRow>
              {accounts!.length > 1 && <Select aria-label={t("mail.account")} value={account} onChange={(e: any) => setAccount(e.target.value)} className="!h-9 !text-[13px]"><option value="">{t("mail.allAccounts")}</option>{accounts!.map((a) => <option key={a.id} value={a.id}>{a.label || a.email}{a.unread ? ` (${a.unread})` : ""}</option>)}</Select>}
              {errorAcc && <button type="button" onClick={() => setDialog("accounts")} className="w-full text-left flex items-start gap-2 text-[12.5px] rounded-xl px-3 py-2 bg-[color-mix(in_oklab,var(--danger)_10%,transparent)] text-danger"><AlertTriangle size={14} className="shrink-0 mt-0.5" /><span className="line-clamp-2">{t("mail.syncError", { name: errorAcc.email })} {errorAcc.last_error}</span></button>}
            </div>
            <ul ref={listRef} onKeyDown={onListKey} className="flex-1 min-h-0 overflow-y-auto px-2 pb-3" data-thread-list>
              {items === null && <li><SkelRows n={7} h="h-[68px]" className="px-1" /></li>}
              {filter === "drafts" && drafts.map((d, i) => (
                <li key={d.id}><button type="button" {...rise(i)} onClick={() => setComposeInit({ account_id: d.account_id, to: d.to_addrs, cc: d.cc_addrs, subject: d.subject, body: d.body, reply_to_id: d.reply_to_id, forward_of: null, draft_id: d.id, by_claude: d.by_claude })}
                  className={cx("w-full text-left rounded-xl px-3 py-2.5 flex gap-3 min-h-[64px] hover:bg-bg-hover focus-visible:outline-2", rise(i).className)} data-draft-row>
                  <span className="w-9 h-9 rounded-full bg-bg-3 flex items-center justify-center shrink-0"><FileText size={16} className="text-fg-muted" /></span>
                  <span className="min-w-0 flex-1"><span className="flex justify-between gap-2"><span className="truncate text-[14px] font-medium text-fg-strong">{d.to_addrs.join(", ") || t("mail.draft.noRecipient")}</span><span className="text-[11.5px] text-fg-subtle shrink-0">{fmtRelative(d.updated_at)}</span></span>
                    <span className="block truncate text-[13px] text-fg">{d.subject || t("mail.noSubject")}</span><span className="block truncate text-[12.5px] text-fg-muted">{d.by_claude ? `✨ ${t("mail.draft.byClaudeShort")} · ` : ""}{d.body.split("\n")[0]}</span></span>
                </button></li>))}
              {filter !== "drafts" && items?.map((it, i) => {
                const active = sel?.account_id === it.account_id && sel.thread_id === it.thread_id;
                const out = it.direction === "out"; const who = out ? (it.to_addrs[0]?.name || it.to_addrs[0]?.address || "") : senderOf(it);
                return (
                  <li key={it.account_id + it.thread_id}>
                    <button type="button" data-thread={it.subject} data-unread={it.unread > 0 || undefined} aria-current={active || undefined} {...rise(Math.min(i, 8))} onClick={() => setSel({ account_id: it.account_id, thread_id: it.thread_id })}
                      className={cx("w-full text-left rounded-xl px-3 py-2.5 flex gap-3 min-h-[68px] transition-colors focus-visible:outline-2", rise(Math.min(i, 8)).className, active ? "bg-bg-active" : "hover:bg-bg-hover")}>
                      <span className="relative shrink-0"><InitialsAvatar name={who || "?"} size={36} />{it.unread > 0 && <span className="absolute -top-0.5 -left-0.5 w-3 h-3 rounded-full bg-brand ring-2 ring-[var(--bg-1,transparent)]" aria-hidden />}</span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-baseline justify-between gap-2"><span className={cx("truncate text-[14px]", it.unread ? "font-semibold text-fg-strong" : "font-medium text-fg")}>{out && <Send size={11} className="inline mr-1 -mt-0.5 text-fg-subtle" />}{who}</span><time className="text-[11.5px] text-fg-subtle tabular-nums shrink-0">{shortTime(it.last_at)}</time></span>
                        <span className={cx("block truncate text-[13px]", it.unread ? "text-fg-strong font-medium" : "text-fg")}>{it.subject || t("mail.noSubject")}</span>
                        <span className="flex items-center gap-1.5 min-w-0"><span className="truncate text-[12.5px] text-fg-muted flex-1">{it.snippet}</span>
                          {it.has_contact && <span title={it.contact_name ?? it.company_name ?? t("mail.filter.customer")} className="shrink-0 text-brand"><Building2 size={12} /></span>}
                          {it.attachment_count > 0 && <Paperclip size={12} className="text-fg-subtle shrink-0" />}
                          {it.n > 1 && <span className="text-[11px] tabular-nums text-fg-subtle shrink-0">{it.n}</span>}
                          {it.unread > 0 && <Badge tone="brand">{it.unread}</Badge>}</span>
                      </span>
                    </button>
                  </li>);
              })}
              {items && ((filter === "drafts" ? drafts.length : items.length) === 0) && <li><HubEmpty compact icon={filter === "drafts" ? <FileText size={22} /> : <Inbox size={22} />} color="#0a84ff"
                title={dq ? t("mail.none.search") : filter === "unread" ? t("mail.none.unread") : filter === "drafts" ? t("mail.none.drafts") : filter === "customer" ? t("mail.none.customer") : filter === "sent" ? t("mail.none.sent") : t("mail.none.all")}
                text={!dq && filter === "all" ? t("mail.none.allText") : undefined} /></li>}
              {hasMore && <li className="p-2"><Button kind="ghost" className="w-full" loading={loadingMore} onClick={more}>{t("mail.more")}</Button></li>}
            </ul>
          </section>
          {/* Lesen */}
          <section className={cx("flex-1 min-w-0 min-h-0 flex flex-col", !sel && "max-md:hidden")} aria-label={t("mail.reading")}>
            {sel ? <Reader key={sel.account_id + sel.thread_id} guild={guild} accountId={sel.account_id} threadId={sel.thread_id} canWrite={canWrite} onBack={() => setSel(null)} onChanged={reload} onCompose={(c) => setComposeInit(c)} />
              : <div className="flex-1 flex items-center justify-center"><HubEmpty compact icon={<Mail size={22} />} color="#0a84ff" title={t("mail.pick.title")} text={t("mail.pick.text")} /></div>}
          </section>
        </div>
      )}
      {composeInit && accounts && <Compose accounts={accounts} init={composeInit} onClose={() => setComposeInit(null)} onSent={reload} />}
      {dialog && accounts && <AccountsDialog guild={guild} accounts={accounts} startNew={dialog === "new"} onClose={() => { setDialog(null); reload(); }} onChanged={reload} />}
    </div>
  );
}
