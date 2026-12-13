// Server-Einstellungen → Rollen: zweispaltiger Editor.
// Links Rollenliste (Suche, Drag & Drop für die Hierarchie, „Rolle erstellen“ mit Vorlagen), rechts Tabs Aussehen / Berechtigungen / Mitglieder
// mit Live-Vorschau. Hierarchie: Rollen auf oder über der eigenen höchsten Rolle sind nur lesbar (Besitzer darf alles).
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Reorder, useDragControls } from "motion/react";
import {
  Plus, Search, GripVertical, Lock, Users, Trash2, ShieldAlert, X, Check, UserPlus, Crown, Eraser, Copy,
  Settings2, MessageSquare, Mic, Briefcase, Wrench, UserCog, Shield,
} from "lucide-react";
import { useStore, P, PERM_LABELS } from "../store";
import { api } from "../api";
import { Avatar, Badge, Button, IconButton, Input, Switch, Segmented, Tabs, EmptyState, toast, confirmDialog } from "../components/ui";
import { uploadAsset } from "../components/Modals";
import { motion, AnimatePresence, spring, springBouncy, springSnappy } from "../design/motion";
import { playUi } from "../design/sounds";
import { RoleIcon, roleColorProps, DisplayName } from "../premium";
import { PageHeader, Group, Row, Swatches, SaveBar, type SettingsItem } from "./kit";

const cx = (...c: unknown[]) => c.filter(Boolean).join(" ");
type PermKey = keyof typeof P;
const NO_COLOR = "#99aab5";

// ---------------------------------------------------------------- Rechte: Gruppen + Erklärungen
const PERM_HELP: Record<PermKey, string> = {
  VIEW_CHANNEL: "Sieht Kanäle und liest ihren Verlauf, sofern ein Kanal es nicht verbietet.",
  MANAGE_CHANNELS: "Kanäle erstellen, umbenennen, sortieren und löschen.",
  MANAGE_ROLES: "Rollen unterhalb der eigenen höchsten Rolle erstellen, bearbeiten und vergeben.",
  MANAGE_GUILD: "Name, Bilder, Einladungen, Server-Tag und Statistiken des Servers verwalten.",
  MANAGE_EMOJIS: "Eigene Emojis, Sticker und Soundboard-Sounds hochladen und löschen.",
  CREATE_INVITE: "Einladungslinks erstellen, um neue Leute dazuzuholen.",
  KICK_MEMBERS: "Mitglieder entfernen. Mit einer neuen Einladung können sie zurückkommen.",
  BAN_MEMBERS: "Mitglieder dauerhaft ausschließen.",
  MODERATE_MEMBERS: "Mitglieder vorübergehend stummschalten (Timeout).",
  SEND_MESSAGES: "In Textkanälen und Threads schreiben.",
  MANAGE_MESSAGES: "Nachrichten anderer löschen und anheften.",
  ATTACH_FILES: "Bilder und Dateien an Nachrichten hängen.",
  ADD_REACTIONS: "Mit Emojis auf Nachrichten reagieren.",
  MENTION_EVERYONE: "Mit @everyone und @here alle auf einmal benachrichtigen.",
  CONNECT: "Sprachkanälen beitreten und zuhören.",
  SPEAK: "In Sprachkanälen sprechen.",
  STREAM: "Kamera und Bildschirm in Sprachkanälen teilen.",
  MANAGE_DATA: "Datenbanken, Dateien, Wiki und Business-Module wie Aufgaben, CRM und Rechnungen bearbeiten.",
  USE_CLAUDE: "Claude erwähnen und Aufträge geben. Claude handelt dabei mit den Rechten dieser Person.",
  MANAGE_CONNECTORS: "API-Keys, MCP-Konnektoren, Webhooks und Automationen einrichten.",
  ADMINISTRATOR: "Alle Rechte auf einmal, unabhängig von Kanal-Einstellungen. Nur sehr vertrauenswürdigen Personen geben.",
};
const PERM_GROUPS: { title: string; icon: ReactNode; keys: PermKey[] }[] = [
  { title: "Allgemein", icon: <Settings2 size={13} />, keys: ["VIEW_CHANNEL", "MANAGE_CHANNELS", "MANAGE_ROLES", "MANAGE_GUILD", "MANAGE_EMOJIS", "CREATE_INVITE"] },
  { title: "Mitglieder", icon: <UserCog size={13} />, keys: ["KICK_MEMBERS", "BAN_MEMBERS", "MODERATE_MEMBERS"] },
  { title: "Text", icon: <MessageSquare size={13} />, keys: ["SEND_MESSAGES", "MANAGE_MESSAGES", "ATTACH_FILES", "ADD_REACTIONS", "MENTION_EVERYONE"] },
  { title: "Sprache", icon: <Mic size={13} />, keys: ["CONNECT", "SPEAK", "STREAM"] },
  { title: "Business", icon: <Briefcase size={13} />, keys: ["MANAGE_DATA", "USE_CLAUDE", "MANAGE_CONNECTORS"] },
  { title: "Erweitert", icon: <Wrench size={13} />, keys: ["ADMINISTRATOR"] },
];
const RISKY: PermKey[] = ["MANAGE_ROLES", "MANAGE_GUILD", "BAN_MEMBERS", "MANAGE_CONNECTORS", "MENTION_EVERYONE"];

// ---------------------------------------------------------------- Vorlagen
const bits = (...k: PermKey[]) => k.reduce((a, x) => a | P[x], 0);
const TEMPLATES: { id: string; name: string; color: string; icon: string | null; hoist: boolean; mentionable: boolean; perms: number; text: string }[] = [
  { id: "blank", name: "neue Rolle", color: NO_COLOR, icon: null, hoist: false, mentionable: false, perms: 0, text: "Ohne Rechte – erbt nur @everyone." },
  { id: "admin", name: "Admin", color: "#f04747", icon: "🛡️", hoist: true, mentionable: true, perms: bits("ADMINISTRATOR"), text: "Alle Rechte. Für Gründer und Geschäftsführung." },
  { id: "mod", name: "Moderator", color: "#3ba55d", icon: "🧭", hoist: true, mentionable: true, perms: bits("MANAGE_MESSAGES", "KICK_MEMBERS", "MODERATE_MEMBERS", "MANAGE_CHANNELS", "MENTION_EVERYONE", "CREATE_INVITE"), text: "Hält Ordnung: Nachrichten, Timeouts, Kanäle." },
  { id: "team", name: "Team", color: "#5865f2", icon: "💼", hoist: true, mentionable: true, perms: bits("SEND_MESSAGES", "ATTACH_FILES", "ADD_REACTIONS", "CONNECT", "SPEAK", "STREAM", "MANAGE_DATA", "USE_CLAUDE", "CREATE_INVITE", "MENTION_EVERYONE"), text: "Kolleginnen und Kollegen mit Zugriff auf alle Business-Module." },
  { id: "kunde", name: "Kunde", color: "#faa61a", icon: "🤝", hoist: true, mentionable: false, perms: bits("VIEW_CHANNEL", "SEND_MESSAGES", "ATTACH_FILES", "ADD_REACTIONS", "CONNECT", "SPEAK"), text: "Darf schreiben und telefonieren, aber nichts verwalten." },
  { id: "gast", name: "Gast", color: "#95a5a6", icon: "👋", hoist: false, mentionable: false, perms: bits("VIEW_CHANNEL", "ADD_REACTIONS"), text: "Liest mit und reagiert. Gut für Probezugänge." },
];
const PALETTE = ["#f04747", "#e67e22", "#f1c40f", "#2ecc71", "#1abc9c", "#3498db", "#5865f2", "#9b59b6", "#e91e63", "#95a5a6"];
const ICONS = ["⭐", "🛡️", "👑", "💼", "🧭", "🤝", "👋", "🔥", "💎", "🚀", "🎨", "🛠️", "📈", "🎧", "🧪", "🤖"];

type Draft = { name: string; color: string; color2: string | null; style: string; icon: string | null; hoist: boolean; mentionable: boolean; permissions: number };
const toDraft = (r: any): Draft => ({ name: r.name, color: r.color ?? NO_COLOR, color2: r.color2 ?? null, style: r.style ?? "solid", icon: r.icon ?? null, hoist: !!r.hoist, mentionable: !!r.mentionable, permissions: Number(r.permissions) || 0 });

export default function RolesPage({ guild, item }: { guild: any; item: SettingsItem }) {
  const me = useStore((s) => s.me);
  const members: any[] = useStore((s) => s.members[guild.id]) ?? [];
  useEffect(() => { useStore.getState().loadMembers(guild.id); }, [guild.id]);

  const roles: any[] = useMemo(() => [...guild.roles].sort((a, b) => b.position - a.position), [guild.roles]);
  const everyone = roles.find((r) => r.is_everyone);
  const ordered = roles.filter((r) => !r.is_everyone);
  const isOwner = guild.owner_id === me?.id;
  const myRoleIds: string[] = members.find((m) => m.id === me?.id)?.role_ids ?? [];
  const myTop = isOwner ? Infinity : Math.max(0, ...guild.roles.filter((r: any) => myRoleIds.includes(r.id)).map((r: any) => r.position));
  const myPerms: number = guild.permissions ?? 0;
  const canEdit = (r: any) => isOwner || (r.is_everyone ? myTop > 0 : r.position < myTop);
  const counts = useMemo(() => { const c: Record<string, number> = {}; for (const m of members) for (const id of m.role_ids ?? []) c[id] = (c[id] ?? 0) + 1; return c; }, [members]);

  const [sel, setSel] = useState<string>(ordered[0]?.id ?? everyone?.id);
  const role = roles.find((r) => r.id === sel) ?? ordered[0] ?? everyone;
  const [draft, setDraft] = useState<Draft>(() => toDraft(role));
  const [synced, setSynced] = useState<Draft>(() => toDraft(role));
  const [tab, setTab] = useState<"look" | "perms" | "members">(role?.is_everyone ? "perms" : "look");
  const [busy, setBusy] = useState(false);
  const dirty = JSON.stringify(draft) !== JSON.stringify(synced);
  const lastSel = useRef(role?.id);
  const roleKey = role ? JSON.stringify(toDraft(role)) : "";
  useEffect(() => {
    if (!role) return;
    // Rolle gewechselt oder kein ungespeicherter Entwurf: Server-Stand übernehmen (auch Änderungen anderer)
    if (lastSel.current !== role.id || !dirty) { setDraft(toDraft(role)); setSynced(toDraft(role)); }
    lastSel.current = role.id;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [role?.id, roleKey]);
  const base = synced;

  const select = async (id: string) => {
    if (id === sel) return;
    if (dirty && !(await confirmDialog({ title: "Änderungen verwerfen?", text: `Die Änderungen an „${draft.name}“ sind noch nicht gespeichert.`, confirm: "Verwerfen", danger: true }))) return;
    const r = roles.find((x) => x.id === id);
    setSel(id); setDraft(toDraft(r)); setSynced(toDraft(r)); if (r?.is_everyone && tab === "look") setTab("perms");
  };

  const save = async () => {
    if (!role) return;
    if (!draft.name.trim()) return toast("Die Rolle braucht einen Namen", { kind: "error" });
    setBusy(true);
    try {
      const body: any = { permissions: draft.permissions };
      if (!role.is_everyone) Object.assign(body, { name: draft.name.trim(), color: draft.color, color2: draft.style === "gradient" ? draft.color2 ?? "#eb459e" : draft.color2, style: draft.style, icon: draft.icon, hoist: draft.hoist, mentionable: draft.mentionable });
      await api(`/guilds/${guild.id}/roles/${role.id}`, { method: "PATCH", body });
      setSynced(draft);
      await useStore.getState().reloadGuild(guild.id);
      toast("Gespeichert", { kind: "success" });
    } catch (e: any) { toast(e.message, { kind: "error" }); } finally { setBusy(false); }
  };
  const create = async (t: (typeof TEMPLATES)[number]) => {
    const perms = t.perms & myPerms;
    try {
      const r = await api(`/guilds/${guild.id}/roles`, { body: { name: t.name, color: t.color, icon: t.icon, hoist: t.hoist, mentionable: t.mentionable, permissions: perms } });
      await useStore.getState().reloadGuild(guild.id);
      setSel(r.id); setDraft({ ...toDraft({ ...t, permissions: perms }), name: t.name }); setTab("look");
      playUi("success");
      if (perms !== t.perms) toast("Einige Rechte der Vorlage hast du selbst nicht – sie wurden weggelassen.", { kind: "warn" });
    } catch (e: any) { toast(e.message, { kind: "error" }); }
  };
  const duplicate = async () => {
    if (!role || role.is_everyone) return;
    try {
      const r = await api(`/guilds/${guild.id}/roles`, { body: { name: `${draft.name} (Kopie)`.slice(0, 100), color: draft.color, color2: draft.color2, style: draft.style, icon: draft.icon, hoist: draft.hoist, mentionable: draft.mentionable, permissions: draft.permissions & myPerms } });
      await useStore.getState().reloadGuild(guild.id);
      setSel(r.id); toast("Rolle dupliziert", { kind: "success" });
    } catch (e: any) { toast(e.message, { kind: "error" }); }
  };
  const remove = async () => {
    if (!role || role.is_everyone) return;
    const n = counts[role.id] ?? 0;
    if (!(await confirmDialog({ title: `Rolle „${role.name}“ löschen?`, text: n ? `${n} ${n === 1 ? "Mitglied verliert" : "Mitglieder verlieren"} die Rolle und ihre Berechtigungen.` : "Die Rolle ist noch niemandem zugewiesen.", confirm: "Löschen", danger: true }))) return;
    try {
      await api(`/guilds/${guild.id}/roles/${role.id}`, { method: "DELETE" });
      await useStore.getState().reloadGuild(guild.id);
      const next = ordered.find((r) => r.id !== role.id) ?? everyone;
      setSel(next?.id); if (next) setDraft(toDraft(next));
      toast("Rolle gelöscht");
    } catch (e: any) { toast(e.message, { kind: "error" }); }
  };
  const saveOrder = async (ids: string[]) => {
    try { await api(`/guilds/${guild.id}/roles/order`, { method: "PUT", body: { order: ids } }); await useStore.getState().reloadGuild(guild.id); }
    catch (e: any) { toast(e.message, { kind: "error" }); await useStore.getState().reloadGuild(guild.id); }
  };

  const locked = role ? !canEdit(role) : true;
  const permCount = PERM_GROUPS.flatMap((g) => g.keys).filter((k) => (draft.permissions & P[k]) === P[k]).length;

  return (
    <div>
      <PageHeader item={item} title="Rollen" description="Rollen bündeln Berechtigungen und geben Mitgliedern Farbe und Symbol. Ziehe Rollen in der Liste, um die Hierarchie festzulegen: Höhere Rollen stehen über niedrigeren." />
      <div className="grid gap-5 @3xl:grid-cols-[272px_minmax(0,1fr)] items-start">
        <RoleList roles={ordered} everyone={everyone} sel={role?.id} onSelect={select} counts={counts} canEdit={canEdit}
          onCreate={create} onReorder={saveOrder} draftFor={(r) => (r.id === role?.id ? { ...r, ...draft } : r)} />

        {role && (
          <div className="min-w-0">
            {/* Kopf des Editors */}
            <div className="surface p-4 mb-4 flex items-center gap-3.5">
              <span className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0 text-[20px]"
                style={{ background: `color-mix(in oklab, ${draft.color === NO_COLOR ? "var(--fg-muted)" : draft.color} 18%, transparent)`, boxShadow: `inset 0 0 0 1px color-mix(in oklab, ${draft.color === NO_COLOR ? "var(--fg-muted)" : draft.color} 30%, transparent)` }}>
                {draft.icon ? <RoleIcon icon={draft.icon} size={22} /> : role.is_everyone ? <Users size={19} className="text-fg-muted" /> : <Shield size={19} style={{ color: draft.color === NO_COLOR ? "var(--fg-muted)" : draft.color }} />}
              </span>
              <div className="min-w-0 flex-1">
                <div className="text-[17px] font-semibold tracking-tight truncate" style={{ fontFamily: "var(--font-display)" }}>
                  {role.is_everyone ? <span className="text-fg-strong">@everyone</span> : <RoleName role={{ ...role, ...draft }} />}
                </div>
                <div className="text-[12.5px] text-fg-muted flex items-center gap-2 flex-wrap">
                  {role.is_everyone ? "Gilt für alle Mitglieder – die Grundrechte des Servers" : <>{counts[role.id] ?? 0} {(counts[role.id] ?? 0) === 1 ? "Mitglied" : "Mitglieder"} · {permCount} {permCount === 1 ? "Recht" : "Rechte"}</>}
                  {(draft.permissions & P.ADMINISTRATOR) !== 0 && <Badge tone="danger"><ShieldAlert size={11} />Administrator</Badge>}
                </div>
              </div>
              {!role.is_everyone && !locked && (
                <div className="flex items-center gap-1">
                  <IconButton label="Rolle duplizieren" onClick={duplicate}><Copy size={15} /></IconButton>
                  <IconButton label="Rolle löschen" tone="danger" onClick={remove}><Trash2 size={15} /></IconButton>
                </div>
              )}
            </div>

            {locked && (
              <div className="flex items-start gap-3 rounded-[14px] px-4 py-3 mb-4 text-[13px]" style={{ background: "color-mix(in oklab, var(--warn) 12%, transparent)", boxShadow: "inset 0 0 0 1px color-mix(in oklab, var(--warn) 30%, transparent)" }}>
                <Lock size={15} className="text-warn mt-0.5 shrink-0" />
                <div><b className="text-fg-strong font-semibold">Nur ansehen.</b> <span className="text-fg">Diese Rolle steht auf oder über deiner höchsten Rolle. Nur höhere Rollen oder der Besitzer können sie ändern.</span></div>
              </div>
            )}

            <div className="mb-5">
              <Tabs value={tab} onChange={setTab} tabs={[
                ...(role.is_everyone ? [] : [{ value: "look" as const, label: "Aussehen" }]),
                { value: "perms" as const, label: "Berechtigungen", count: permCount },
                ...(role.is_everyone ? [] : [{ value: "members" as const, label: "Mitglieder", count: counts[role.id] ?? 0 }]),
              ]} />
            </div>

            <AnimatePresence mode="wait" initial={false}>
              <motion.div key={`${role.id}-${tab}`} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -3 }} transition={{ duration: 0.16 }}>
                {tab === "look" && !role.is_everyone && <LookTab draft={draft} setDraft={setDraft} disabled={locked} />}
                {tab === "perms" && <PermsTab draft={draft} setDraft={setDraft} disabled={locked} myPerms={myPerms} isOwner={isOwner} everyone={!!role.is_everyone} />}
                {tab === "members" && !role.is_everyone && <MembersTab guild={guild} role={role} members={members} disabled={locked} />}
              </motion.div>
            </AnimatePresence>

            {tab !== "members" && !locked && <SaveBar dirty={dirty} busy={busy} onSave={save} onReset={() => { setDraft(toDraft(role)); setSynced(toDraft(role)); }} />}
          </div>
        )}
      </div>
    </div>
  );
}

const RoleName = ({ role, className = "" }: { role: any; className?: string }) => {
  const p = roleColorProps(role);
  return <span className={cx(p.className, className)} style={p.style}>{role.name}</span>;
};
const dotBg = (r: any) => (r.style === "gradient" && r.color2 ? `linear-gradient(135deg, ${r.color}, ${r.color2})` : r.style === "holographic" ? "linear-gradient(135deg,#a9c9ff,#ffbbec,#fff5a5)" : r.color && r.color !== NO_COLOR ? r.color : "var(--fg-subtle)");

// ---------------------------------------------------------------- Liste links
function RoleList({ roles, everyone, sel, onSelect, counts, canEdit, onCreate, onReorder, draftFor }: {
  roles: any[]; everyone: any; sel?: string; onSelect: (id: string) => void; counts: Record<string, number>; canEdit: (r: any) => boolean;
  onCreate: (t: (typeof TEMPLATES)[number]) => void; onReorder: (ids: string[]) => void; draftFor: (r: any) => any;
}) {
  const [q, setQ] = useState("");
  const [order, setOrder] = useState<string[]>(roles.map((r) => r.id));
  const [menu, setMenu] = useState(false);
  const key = roles.map((r) => r.id).join();
  useEffect(() => setOrder(roles.map((r) => r.id)), [key]);
  const byId = new Map(roles.map((r) => [r.id, r]));
  const list = order.map((id) => byId.get(id)).filter(Boolean) as any[];
  const filtered = q.trim() ? list.filter((r) => r.name.toLowerCase().includes(q.trim().toLowerCase())) : list;
  const commit = (ids: string[]) => {
    const prev = roles.map((r) => r.id);
    if (ids.join() === prev.join()) return;
    // gesperrte Rollen (über mir) müssen oben in ihrer Reihenfolge bleiben
    const lockedIds = prev.filter((id) => !canEdit(byId.get(id)));
    if (lockedIds.length && ids.slice(0, lockedIds.length).join() !== lockedIds.join()) {
      toast("Rollen über deiner höchsten Rolle kannst du nicht verschieben", { kind: "warn" });
      setOrder(prev); return;
    }
    playUi("tap");
    onReorder(ids);
  };
  const move = (id: string, d: -1 | 1) => {
    const i = order.indexOf(id), j = i + d;
    if (j < 0 || j >= order.length) return;
    const next = [...order]; [next[i], next[j]] = [next[j], next[i]];
    setOrder(next); commit(next);
  };
  return (
    <div className="surface p-2 @3xl:sticky @3xl:top-4">
      <div className="p-1 pb-2 space-y-2">
        <div className="relative">
          <Button className="w-full" icon={<Plus size={15} />} onClick={() => setMenu(!menu)} aria-expanded={menu} aria-haspopup="menu">Rolle erstellen</Button>
          <AnimatePresence>{menu && <TemplateMenu onClose={() => setMenu(false)} onPick={(t) => { setMenu(false); onCreate(t); }} />}</AnimatePresence>
        </div>
        <div className="relative">
          <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-fg-subtle pointer-events-none" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Rollen suchen" aria-label="Rollen suchen" className="field !h-8 !py-0 !pl-7 !text-[13px] !rounded-lg" />
        </div>
      </div>
      <div className="flex items-center justify-between px-2.5 pt-1 pb-1.5 text-[11.5px] text-fg-subtle">
        <span>Hierarchie · oben = höher</span><span className="tabular-nums">{roles.length}</span>
      </div>
      {q.trim() ? (
        <div className="space-y-0.5">
          {filtered.map((r) => <RoleRow key={r.id} role={draftFor(r)} sel={sel === r.id} onSelect={() => onSelect(r.id)} count={counts[r.id] ?? 0} locked={!canEdit(r)} />)}
          {!filtered.length && <div className="px-3 py-6 text-center text-[12.5px] text-fg-muted">Keine Rolle passt zu „{q}“.</div>}
        </div>
      ) : (
        <Reorder.Group axis="y" values={order} onReorder={setOrder} className="space-y-0.5" as="div">
          {list.map((r) => (
            <DraggableRow key={r.id} id={r.id} locked={!canEdit(r)} onDrop={() => commit(order)}>
              {(handle) => <RoleRow role={draftFor(r)} sel={sel === r.id} onSelect={() => onSelect(r.id)} count={counts[r.id] ?? 0} locked={!canEdit(r)} handle={handle}
                onKey={(e) => { if (e.altKey && (e.key === "ArrowUp" || e.key === "ArrowDown") && canEdit(r)) { e.preventDefault(); move(r.id, e.key === "ArrowUp" ? -1 : 1); } }} />}
            </DraggableRow>
          ))}
        </Reorder.Group>
      )}
      {!roles.length && !q && <div className="px-3 py-5 text-center text-[12.5px] text-fg-muted">Noch keine eigenen Rollen. Starte mit einer Vorlage.</div>}
      {everyone && (
        <div className="mt-1.5 pt-1.5 border-t border-[var(--separator)]">
          <RoleRow role={everyone} sel={sel === everyone.id} onSelect={() => onSelect(everyone.id)} count={null} locked={!canEdit(everyone)} everyone />
        </div>
      )}
      <p className="text-[11px] text-fg-subtle px-2.5 pt-2 pb-1 leading-snug">Ziehen am Griff oder <kbd className="kbd">Alt</kbd> + <kbd className="kbd">↑</kbd>/<kbd className="kbd">↓</kbd> ändert die Reihenfolge.</p>
    </div>
  );
}

function DraggableRow({ id, locked, onDrop, children }: { id: string; locked: boolean; onDrop: () => void; children: (handle: ReactNode) => ReactNode }) {
  const controls = useDragControls();
  const handle = locked ? <span className="w-4 flex justify-center text-fg-subtle/60"><Lock size={11} /></span> : (
    <span onPointerDown={(e) => { e.preventDefault(); controls.start(e); }} className="w-4 flex justify-center cursor-grab active:cursor-grabbing text-fg-subtle opacity-0 group-hover:opacity-100 transition-opacity touch-none" aria-hidden>
      <GripVertical size={13} />
    </span>
  );
  return (
    <Reorder.Item value={id} as="div" dragListener={false} dragControls={controls} onDragEnd={onDrop} className="relative"
      whileDrag={{ scale: 1.03, zIndex: 5, boxShadow: "var(--shadow-2)", borderRadius: 10, background: "var(--bg-3)" }} transition={springSnappy}>
      {children(handle)}
    </Reorder.Item>
  );
}

function RoleRow({ role, sel, onSelect, count, locked, handle, everyone, onKey }: { role: any; sel: boolean; onSelect: () => void; count: number | null; locked: boolean; handle?: ReactNode; everyone?: boolean; onKey?: (e: React.KeyboardEvent) => void }) {
  return (
    <div className="group relative flex items-center rounded-[10px]">
      {sel && <motion.span layoutId="role-sel" className="absolute inset-0 rounded-[10px] bg-bg-active" style={{ boxShadow: "inset 0 0 0 0.5px var(--separator)" }} transition={springSnappy} />}
      <span className="relative pl-1">{handle ?? <span className="w-4 inline-block" />}</span>
      <button type="button" onClick={onSelect} onKeyDown={onKey} aria-current={sel ? "true" : undefined} aria-label={everyone ? "@everyone" : `Rolle ${role.name}`}
        className={cx("relative flex-1 min-w-0 flex items-center gap-2 h-9 pl-1 pr-2.5 rounded-[10px] text-left text-[13.5px] transition-colors", !sel && "hover:bg-bg-hover")}>
        {everyone ? <Users size={14} className="text-fg-muted shrink-0" /> : <span className="w-3 h-3 rounded-full shrink-0" style={{ background: dotBg(role), boxShadow: "inset 0 0 0 .5px rgb(0 0 0 / .2)" }} />}
        {role.icon && <RoleIcon icon={role.icon} size={14} />}
        <span className={cx("truncate font-medium", everyone ? "text-fg" : "")}>{everyone ? "@everyone" : <RoleName role={role} />}</span>
        <span className="ml-auto flex items-center gap-1.5 shrink-0">
          {locked && !handle && <Lock size={11} className="text-fg-subtle" />}
          {count !== null && <span className="inline-flex items-center gap-1 text-[11.5px] text-fg-subtle tabular-nums"><Users size={11} />{count}</span>}
        </span>
      </button>
    </div>
  );
}

function TemplateMenu({ onPick, onClose }: { onPick: (t: (typeof TEMPLATES)[number]) => void; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const h = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node) && !(e.target as HTMLElement).closest?.("[aria-haspopup=menu]")) onClose(); };
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") { e.stopPropagation(); onClose(); } };
    document.addEventListener("mousedown", h); window.addEventListener("keydown", k, true);
    return () => { document.removeEventListener("mousedown", h); window.removeEventListener("keydown", k, true); };
  }, []);
  return (
    <motion.div ref={ref} role="menu" data-esc-layer="" className="absolute z-40 left-0 top-11 w-[300px] max-w-[calc(100vw-48px)] glass-strong rounded-2xl p-1.5"
      initial={{ opacity: 0, scale: 0.95, y: -6 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.97, y: -4 }} transition={springBouncy} style={{ transformOrigin: "top left" }}>
      <div className="px-2.5 pt-1.5 pb-1 text-[11.5px] font-medium text-fg-subtle">Mit Vorlage starten</div>
      {TEMPLATES.map((t, i) => (
        <button key={t.id} role="menuitem" type="button" autoFocus={i === 0} onClick={() => onPick(t)}
          className="w-full flex items-start gap-2.5 px-2.5 py-2 rounded-xl text-left hover:bg-bg-hover focus:bg-bg-hover outline-none transition-colors">
          <span className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 text-[15px]" style={{ background: `color-mix(in oklab, ${t.color === NO_COLOR ? "var(--fg-muted)" : t.color} 18%, transparent)` }}>
            {t.icon ?? <Plus size={15} className="text-fg-muted" />}
          </span>
          <span className="min-w-0">
            <span className="block text-[13.5px] font-semibold" style={{ color: t.color === NO_COLOR ? "var(--fg-strong)" : t.color }}>{t.id === "blank" ? "Leere Rolle" : t.name}</span>
            <span className="block text-[12px] text-fg-muted leading-snug">{t.text}</span>
          </span>
        </button>
      ))}
    </motion.div>
  );
}

// ---------------------------------------------------------------- Tab: Aussehen
function LookTab({ draft, setDraft, disabled }: { draft: Draft; setDraft: (d: Draft) => void; disabled: boolean }) {
  const set = (p: Partial<Draft>) => setDraft({ ...draft, ...p });
  const [iconInput, setIconInput] = useState("");
  const isImg = !!draft.icon && /^(\/|https?:)/.test(draft.icon);
  return (
    <fieldset disabled={disabled} className="min-w-0 disabled:opacity-70">
      <RolePreview draft={draft} />
      <Group title="Name & Farbe">
        <Row label="Rollenname">
          <Input value={draft.name} maxLength={100} onChange={(e: any) => set({ name: e.target.value })} aria-label="Rollenname" wrapClassName="!mb-0 w-60" />
        </Row>
        <Row label="Farbe" description="Färbt Namen in Chat und Mitgliederliste." stacked>
          <Swatches label="Rollenfarbe" value={draft.color === NO_COLOR ? null : draft.color} allowNone noneLabel="Keine" colors={PALETTE} onChange={(v) => set({ color: v ?? NO_COLOR })} />
        </Row>
        <Row label="Stil" description={draft.style === "holographic" ? "Schimmernder Regenbogen, unabhängig von der Farbe." : draft.style === "gradient" ? "Verlauf von der Rollenfarbe zur zweiten Farbe." : "Eine einzige Farbe."}>
          <Segmented size="sm" value={draft.style as any} onChange={(k: string) => set({ style: k, color2: k === "gradient" ? draft.color2 ?? "#eb459e" : draft.color2, color: k !== "solid" && draft.color === NO_COLOR ? "#5865f2" : draft.color })}
            options={[{ value: "solid", label: "Einfarbig" }, { value: "gradient", label: "Verlauf" }, { value: "holographic", label: "Holografisch" }]} />
        </Row>
        {draft.style === "gradient" && (
          <Row label="Verlaufsfarbe" stacked>
            <Swatches label="Verlaufsfarbe" value={draft.color2 ?? "#eb459e"} colors={PALETTE} onChange={(v) => v && set({ color2: v })} />
          </Row>
        )}
      </Group>

      <Group title="Rollen-Icon" description="Erscheint neben dem Namen im Chat. Emoji oder eigenes Bild (quadratisch, PNG/SVG).">
        <div className="p-3 flex flex-wrap items-center gap-1">
          <button type="button" onClick={() => set({ icon: null })} aria-pressed={!draft.icon}
            className={cx("press h-9 px-3 rounded-[10px] text-[12.5px] font-medium border border-[var(--separator)]", !draft.icon ? "bg-bg-active text-fg-strong" : "text-fg-muted hover:bg-bg-hover")}
            style={!draft.icon ? { boxShadow: "0 0 0 2px var(--brand)" } : undefined}>Kein Icon</button>
          {ICONS.map((ic) => (
            <button key={ic} type="button" onClick={() => set({ icon: ic })} aria-pressed={draft.icon === ic} aria-label={`Icon ${ic}`}
              className={cx("press w-9 h-9 rounded-[10px] text-[18px] flex items-center justify-center transition-colors", draft.icon === ic ? "bg-bg-active" : "hover:bg-bg-hover")}
              style={draft.icon === ic ? { boxShadow: "0 0 0 2px var(--brand)" } : undefined}>{ic}</button>
          ))}
        </div>
        <Row label="Eigenes Emoji oder Bild">
          {isImg && <span className="w-9 h-9 rounded-[10px] bg-bg-3 flex items-center justify-center" style={{ boxShadow: "0 0 0 2px var(--brand)" }}><RoleIcon icon={draft.icon} size={22} /></span>}
          <Input value={iconInput} maxLength={8} onChange={(e: any) => setIconInput(e.target.value)} onKeyDown={(e: any) => { if (e.key === "Enter" && iconInput.trim()) { set({ icon: iconInput.trim() }); setIconInput(""); } }}
            placeholder="🦄" aria-label="Eigenes Emoji" wrapClassName="!mb-0 w-20" className="text-center" />
          <Button size="sm" kind="secondary" disabled={!iconInput.trim()} onClick={() => { set({ icon: iconInput.trim() }); setIconInput(""); }}>Setzen</Button>
          <label className="press h-7 px-2.5 rounded-lg text-[12.5px] font-medium bg-bg-3 text-fg-strong border border-[var(--separator)] flex items-center cursor-pointer hover:bg-bg-active">
            Bild hochladen
            <input type="file" accept="image/*" hidden onChange={async (e) => { const fl = e.target.files?.[0]; e.target.value = ""; if (!fl) return; if (fl.size > 1024 * 1024) return toast("Max. 1 MB", { kind: "error" }); try { set({ icon: await uploadAsset(fl) }); } catch (err: any) { toast(err.message, { kind: "error" }); } }} />
          </label>
        </Row>
      </Group>

      <Group title="Anzeige">
        <Row label="Getrennt anzeigen" description="Mitglieder mit dieser Rolle bekommen in der Mitgliederliste einen eigenen Abschnitt.">
          <Switch checked={draft.hoist} onChange={(v) => set({ hoist: v })} label="Getrennt anzeigen" disabled={disabled} />
        </Row>
        <Row label="Erwähnbar" description={`Alle dürfen @${draft.name || "Rolle"} schreiben, um diese Rolle anzusprechen.`}>
          <Switch checked={draft.mentionable} onChange={(v) => set({ mentionable: v })} label="Erwähnbar" disabled={disabled} />
        </Row>
      </Group>
    </fieldset>
  );
}

/** Live-Vorschau: Name mit dieser Rolle im Chat und in der Mitgliederliste. */
function RolePreview({ draft }: { draft: Draft }) {
  const me = useStore((s) => s.me);
  const r = { ...draft };
  const time = new Date().toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" });
  const user = { ...me, name_style: null };
  return (
    <div className="rounded-[18px] p-4 mb-7 grid gap-3 @2xl:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]" style={{ background: "radial-gradient(120% 80% at 0% 0%, color-mix(in oklab, " + (draft.color === NO_COLOR ? "var(--brand)" : draft.color) + " 20%, transparent), transparent 65%), color-mix(in oklab, var(--bg-1) 70%, transparent)", boxShadow: "inset 0 0 0 1px var(--separator)" }}>
      <div className="min-w-0">
        <div className="text-[11.5px] font-medium text-fg-subtle mb-1.5">Im Chat</div>
        <div className="pane !rounded-[14px] px-3 py-3 space-y-3">
          <div className="flex gap-3">
            <Avatar user={user} size={36} />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-[14px] font-semibold"><DisplayName user={user} role={r} /></span>
                {r.icon && <RoleIcon icon={r.icon} size={15} />}
                <span className="text-[11px] text-fg-subtle">Heute um {time}</span>
              </div>
              <div className="text-[13.5px] text-fg">Neue Rolle ist eingerichtet. Willkommen im Team!</div>
            </div>
          </div>
          {draft.mentionable && (
            <div className="text-[13px] text-fg pl-12">
              Hey <span className="rounded px-1 font-medium" style={{ background: `color-mix(in oklab, ${draft.color === NO_COLOR ? "var(--brand)" : draft.color} 22%, transparent)`, color: draft.color === NO_COLOR ? "var(--brand)" : `color-mix(in oklab, ${draft.color} 80%, var(--fg-strong))` }}>@{draft.name || "Rolle"}</span>, bitte kurz drüberschauen.
            </div>
          )}
        </div>
      </div>
      <div className="min-w-0">
        <div className="text-[11.5px] font-medium text-fg-subtle mb-1.5">In der Mitgliederliste</div>
        <div className="pane !rounded-[14px] p-1.5">
          <div className="flex items-center gap-1.5 px-2 h-7 section-label text-[11.5px]">
            {draft.hoist ? <><span className="w-2 h-2 rounded-full" style={{ background: dotBg(r) }} /><span className="truncate">{draft.name || "Rolle"}</span><span className="text-fg-subtle tabular-nums">1</span></> : <><span>Online</span><span className="text-fg-subtle tabular-nums">2</span></>}
          </div>
          <div className="flex items-center gap-2.5 px-2 h-10 rounded-[10px]">
            <Avatar user={user} size={28} status="online" />
            <span className="truncate text-[13.5px] font-medium flex items-center gap-1 min-w-0"><DisplayName user={user} role={r} className="truncate" />{r.icon && <RoleIcon icon={r.icon} size={13} />}</span>
          </div>
          {!draft.hoist && <div className="flex items-center gap-2.5 px-2 h-10 opacity-45"><span className="w-7 h-7 rounded-full bg-bg-3" /><span className="h-2.5 w-20 rounded-full bg-bg-3" /></div>}
        </div>
        {!draft.hoist && <div className="text-[11px] text-fg-subtle mt-1.5 px-0.5">Nicht getrennt: erscheint unter „Online“.</div>}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- Tab: Berechtigungen
function PermsTab({ draft, setDraft, disabled, myPerms, isOwner, everyone }: { draft: Draft; setDraft: (d: Draft) => void; disabled: boolean; myPerms: number; isOwner: boolean; everyone: boolean }) {
  const [q, setQ] = useState("");
  const n = q.trim().toLowerCase();
  const has = (k: PermKey) => (draft.permissions & P[k]) === P[k];
  const toggle = (k: PermKey, v: boolean) => setDraft({ ...draft, permissions: v ? draft.permissions | P[k] : draft.permissions & ~P[k] });
  const groups = PERM_GROUPS.map((g) => ({ ...g, keys: g.keys.filter((k) => !n || `${PERM_LABELS[k]} ${PERM_HELP[k]} ${g.title}`.toLowerCase().includes(n)) })).filter((g) => g.keys.length);
  const admin = has("ADMINISTRATOR");
  return (
    <div>
      <div className="flex items-center gap-2 mb-5">
        <div className="relative flex-1">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-fg-subtle pointer-events-none" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Berechtigung suchen" aria-label="Berechtigung suchen" className="field !pl-9" />
          {q && <button onClick={() => setQ("")} aria-label="Suche leeren" className="absolute right-2 top-1/2 -translate-y-1/2 w-5 h-5 rounded-full flex items-center justify-center bg-bg-3 text-fg-muted hover:text-fg"><X size={11} /></button>}
        </div>
        <Button kind="secondary" icon={<Eraser size={14} />} disabled={disabled || !draft.permissions} onClick={() => setDraft({ ...draft, permissions: 0 })}>Alle löschen</Button>
      </div>
      {everyone && <p className="text-[12.5px] text-fg-muted mb-5 -mt-2 px-1">Diese Rechte hat jedes Mitglied – auch ohne eigene Rolle. Einzelne Kanäle können sie in ihren Einstellungen einschränken.</p>}
      <AnimatePresence initial={false}>
        {admin && (
          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} transition={spring} className="overflow-hidden">
            <div className="flex items-start gap-3 rounded-[14px] px-4 py-3 mb-5 text-[13px]" style={{ background: "color-mix(in oklab, var(--danger) 12%, transparent)", boxShadow: "inset 0 0 0 1px color-mix(in oklab, var(--danger) 35%, transparent)" }}>
              <ShieldAlert size={16} className="text-danger mt-0.5 shrink-0" />
              <div><b className="text-fg-strong font-semibold">Administrator ist aktiv.</b> <span className="text-fg">Diese Rolle hat damit alle Rechte – die Schalter unten sind wirkungslos, solange Administrator eingeschaltet ist.</span></div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      {groups.map((g) => (
        <Group key={g.title} title={<span className="inline-flex items-center gap-1.5">{g.icon}{g.title}</span>}>
          {g.keys.map((k) => {
            const on = has(k);
            const lacks = !isOwner && !on && (myPerms & P[k]) !== P[k];
            const danger = k === "ADMINISTRATOR";
            return (
              <Row key={k} className={cx(danger && "!py-3.5", admin && !danger && "opacity-55")}
                label={<span className="inline-flex items-center gap-2 flex-wrap">{PERM_LABELS[k]}
                  {danger && <Badge tone="danger"><ShieldAlert size={11} />Gefährlich</Badge>}
                  {RISKY.includes(k) && <Badge tone="warn">Mit Bedacht</Badge>}
                  {lacks && <span className="text-[11.5px] text-fg-subtle font-normal inline-flex items-center gap-1"><Lock size={10} />Hast du selbst nicht</span>}</span>}
                description={PERM_HELP[k]}
                icon={danger ? <span className="w-8 h-8 rounded-lg flex items-center justify-center bg-danger/15 text-danger"><Crown size={15} /></span> : undefined}>
                <Switch checked={on} onChange={(v) => toggle(k, v)} label={PERM_LABELS[k]} disabled={disabled || lacks} />
              </Row>
            );
          })}
        </Group>
      ))}
      {!groups.length && <EmptyState icon={<Search size={22} />} title="Keine Berechtigung gefunden" text={`Nichts passt zu „${q}“.`} />}
    </div>
  );
}

// ---------------------------------------------------------------- Tab: Mitglieder
function MembersTab({ guild, role, members, disabled }: { guild: any; role: any; members: any[]; disabled: boolean }) {
  const [q, setQ] = useState("");
  const [adding, setAdding] = useState(false);
  const [pending, setPending] = useState<string | null>(null);
  const inRole = members.filter((m) => m.role_ids?.includes(role.id));
  const match = (m: any) => `${m.nick ?? ""} ${m.display_name} ${m.username}`.toLowerCase().includes(q.trim().toLowerCase());
  const shown = inRole.filter(match);
  const act = async (m: any, add: boolean) => {
    setPending(m.id);
    try {
      await api(`/guilds/${guild.id}/roles/${role.id}/members/${m.id}`, { method: add ? "PUT" : "DELETE" });
      await useStore.getState().loadMembers(guild.id);
      if (add) playUi("success");
    } catch (e: any) { toast(e.message, { kind: "error" }); } finally { setPending(null); }
  };
  return (
    <div>
      <div className="flex items-center gap-2 mb-5">
        <div className="relative flex-1">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-fg-subtle pointer-events-none" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Mitglieder dieser Rolle suchen" aria-label="Mitglieder dieser Rolle suchen" className="field !pl-9" />
        </div>
        <Button icon={<UserPlus size={14} />} disabled={disabled} onClick={() => setAdding(true)}>Mitglieder hinzufügen</Button>
      </div>
      <Group title={`${inRole.length} ${inRole.length === 1 ? "Mitglied" : "Mitglieder"}`}>
        {shown.map((m) => (
          <Row key={m.id} label={<span className="inline-flex items-center gap-1.5"><DisplayName user={m} role={role} nick={m.nick} />{m.id === guild.owner_id && <Crown size={12} className="text-warn" />}</span>} description={m.username}
            icon={<Avatar user={m} size={34} status={m.status} />}>
            {!disabled && <Button size="sm" kind="ghost" loading={pending === m.id} icon={<X size={13} />} onClick={() => act(m, false)}>Entfernen</Button>}
          </Row>
        ))}
        {!shown.length && (
          <div className="py-2">
            <EmptyState icon={<Users size={22} />} title={q ? "Niemand gefunden" : "Noch niemand hat diese Rolle"} text={q ? `Kein Mitglied dieser Rolle passt zu „${q}“.` : "Füge Mitglieder hinzu – sie bekommen sofort Farbe und Rechte der Rolle."}
              action={!q && !disabled ? <Button icon={<UserPlus size={14} />} onClick={() => setAdding(true)}>Mitglieder hinzufügen</Button> : undefined} />
          </div>
        )}
      </Group>
      <AnimatePresence>{adding && <AddMembers role={role} members={members.filter((m) => !m.role_ids?.includes(role.id))} onAdd={(m) => act(m, true)} pending={pending} onClose={() => setAdding(false)} />}</AnimatePresence>
    </div>
  );
}

function AddMembers({ role, members, onAdd, onClose, pending }: { role: any; members: any[]; onAdd: (m: any) => void; onClose: () => void; pending: string | null }) {
  const [q, setQ] = useState("");
  const list = members.filter((m) => `${m.nick ?? ""} ${m.display_name} ${m.username}`.toLowerCase().includes(q.trim().toLowerCase()));
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") { e.stopPropagation(); onClose(); } };
    window.addEventListener("keydown", k, true); return () => window.removeEventListener("keydown", k, true);
  }, []);
  return (
    <motion.div data-esc-layer="" className="fixed inset-0 z-[55] flex items-start justify-center pt-[12vh] px-4" style={{ background: "var(--overlay)" }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <motion.div role="dialog" aria-label="Mitglieder hinzufügen" className="glass-strong rounded-2xl w-full max-w-md overflow-hidden" initial={{ opacity: 0, scale: 0.95, y: 10 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.97 }} transition={spring}>
        <div className="px-5 pt-4 pb-3 flex items-center justify-between">
          <div>
            <div className="text-[16px] font-semibold text-fg-strong tracking-tight">Mitglieder hinzufügen</div>
            <div className="text-[12.5px] text-fg-muted">zur Rolle <RoleName role={role} className="font-semibold" /></div>
          </div>
          <IconButton label="Schließen" size="sm" onClick={onClose}><X size={15} /></IconButton>
        </div>
        <div className="px-5 pb-3"><Input autoFocus icon={<Search size={14} />} value={q} onChange={(e: any) => setQ(e.target.value)} placeholder="Name oder Benutzername" aria-label="Mitglied suchen" wrapClassName="!mb-0" /></div>
        <div className="max-h-[46vh] overflow-y-auto px-2 pb-2 divider-x pt-2">
          {list.map((m) => (
            <button key={m.id} type="button" onClick={() => onAdd(m)} disabled={pending === m.id}
              className="w-full flex items-center gap-3 px-3 h-12 rounded-xl text-left hover:bg-bg-hover transition-colors disabled:opacity-60">
              <Avatar user={m} size={32} status={m.status} />
              <span className="min-w-0 flex-1"><span className="block truncate text-[13.5px] font-medium text-fg-strong">{m.nick ?? m.display_name}</span><span className="block truncate text-[12px] text-fg-muted">{m.username}</span></span>
              <span className="w-7 h-7 rounded-full flex items-center justify-center bg-bg-3 text-fg-muted">{pending === m.id ? <Check size={14} /> : <Plus size={14} />}</span>
            </button>
          ))}
          {!list.length && <div className="px-4 py-8 text-center text-[13px] text-fg-muted">{members.length ? `Niemand passt zu „${q}“.` : "Alle Mitglieder haben diese Rolle schon."}</div>}
        </div>
      </motion.div>
    </motion.div>
  );
}

