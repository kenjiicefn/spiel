import { useEffect, useState } from "react";
import { X, Trash2, Play, Copy } from "lucide-react";
import { useStore, P, PERM_LABELS, can } from "../store";
import { api, fmtTime } from "../api";
import { Btn, Input, Textarea, Toggle, Avatar, Select, toast } from "./ui";
import { uploadAsset } from "./Modals";
import { RoleIcon, roleColorProps } from "../premium";
import Insights from "./Insights";

export default function GuildSettings({ guild: initial, tab: initialTab }: { guild: any; tab?: string }) {
  const guild = useStore((s) => s.guilds.find((g) => g.id === initial.id)) ?? initial;
  const [tab, setTab] = useState(initialTab ?? "overview");
  const tabs: [string, string, number][] = [
    ["overview", "Übersicht", P.MANAGE_GUILD], ["insights", "📊 Statistiken", P.MANAGE_GUILD], ["roles", "Rollen", P.MANAGE_ROLES], ["members", "Mitglieder", P.KICK_MEMBERS], ["emojis", "Emojis & Sticker", P.MANAGE_EMOJIS],
    ["sounds", "Soundboard", P.MANAGE_EMOJIS], ["claude", "Claude & Konnektoren", P.MANAGE_CONNECTORS], ["automations", "Automationen", P.MANAGE_CONNECTORS],
    ["invites", "Einladungen", P.MANAGE_GUILD], ["audit", "Audit-Log", P.MANAGE_GUILD],
  ];
  return (
    <div className="fixed inset-0 z-50 flex settings-bg">
      <nav className="w-[260px] bg-bg-1 flex flex-col items-end py-14 pr-2 shrink-0">
        <div className="w-48">
          <div className="text-xs font-bold uppercase text-fg-muted px-2 mb-1 truncate">{guild.name}</div>
          {tabs.filter(([, , p]) => can(guild.permissions, p)).map(([k, l]) => <button key={k} onClick={() => setTab(k)} className={`w-full text-left px-2 py-1.5 rounded mb-0.5 ${tab === k ? "bg-bg-active text-fg-strong" : "text-fg-muted hover:bg-bg-hover"}`}>{l}</button>)}
        </div>
      </nav>
      <div className={`flex-1 overflow-y-auto py-14 pl-10 pr-24 ${tab === "insights" ? "max-w-6xl" : "max-w-4xl"}`}>
        {tab === "overview" && <Overview guild={guild} />}
        {tab === "insights" && <Insights guild={guild} />}
        {tab === "roles" && <Roles guild={guild} />}
        {tab === "members" && <Members guild={guild} />}
        {tab === "emojis" && <Emojis guild={guild} />}
        {tab === "sounds" && <Sounds guild={guild} />}
        {tab === "claude" && <ClaudeTab guild={guild} />}
        {tab === "automations" && <Automations guild={guild} />}
        {tab === "invites" && <Invites guild={guild} />}
        {tab === "audit" && <Audit guild={guild} />}
      </div>
      <button onClick={() => useStore.getState().openModal("")} aria-label="Schließen" className="absolute top-14 right-10 w-9 h-9 rounded-full border-2 border-fg-muted text-fg-muted flex items-center justify-center hover:text-fg"><X /></button>
    </div>
  );
}

function Overview({ guild }: { guild: any }) {
  const [f, setF] = useState({ name: guild.name, description: guild.description ?? "", vanity: guild.vanity ?? "", tag: guild.tag ?? "", tagBadge: guild.tag_badge ?? "", audioBitrate: guild.audio_bitrate ?? 384000 });
  const [icon, setIcon] = useState<File | null>(null);
  const [banner, setBanner] = useState<File | null>(null);
  const [splash, setSplash] = useState<File | null>(null);
  const save = async () => {
    if (f.tag && !/^[A-Za-z0-9]{2,4}$/.test(f.tag)) return toast("Server-Tag: 2–4 Buchstaben oder Ziffern");
    const body: any = { name: f.name, description: f.description, vanity: f.vanity || null, tag: f.tag || null, tagBadge: f.tagBadge || null, audioBitrate: f.audioBitrate };
    if (icon) body.iconUrl = await uploadAsset(icon);
    if (banner) body.bannerUrl = await uploadAsset(banner);
    if (splash) body.splashUrl = await uploadAsset(splash);
    await api(`/guilds/${guild.id}`, { method: "PATCH", body }).then(() => toast("Gespeichert")).catch((e) => toast(e.message));
  };
  return (
    <div>
      <h2 className="text-xl font-bold text-fg-strong mb-4">Server-Übersicht</h2>
      <div className="flex gap-6 mb-4">
        <label className="cursor-pointer text-center"><Avatar user={{ display_name: guild.name, avatar_url: icon ? URL.createObjectURL(icon) : guild.icon_url }} size={96} /><div className="text-xs text-fg-muted mt-1">Icon ändern</div><input type="file" accept="image/*" hidden onChange={(e) => setIcon(e.target.files?.[0] ?? null)} /></label>
        <div className="flex-1"><Input label="Servername" value={f.name} onChange={(e: any) => setF({ ...f, name: e.target.value })} />
          <label className="block"><div className="text-xs font-bold uppercase text-fg-muted mb-1">Server-Banner</div><input type="file" accept="image/*" onChange={(e) => setBanner(e.target.files?.[0] ?? null)} className="text-sm" /></label></div>
      </div>
      <Textarea label="Beschreibung" value={f.description} onChange={(e: any) => setF({ ...f, description: e.target.value })} />
      <Input label="Vanity-URL (Einladung über eigenen Namen)" value={f.vanity} onChange={(e: any) => setF({ ...f, vanity: e.target.value.toLowerCase() })} placeholder="mein-team" />
      <label className="block mb-3"><div className="text-xs font-bold uppercase text-fg-muted mb-1">Einladungs-Hintergrund (Splash)</div>
        <div className="flex items-center gap-3">{(splash || guild.splash_url) && <span className="w-28 h-16 rounded bg-cover bg-center" style={{ backgroundImage: `url(${splash ? URL.createObjectURL(splash) : guild.splash_url})` }} />}
          <input type="file" accept="image/*" onChange={(e) => setSplash(e.target.files?.[0] ?? null)} className="text-sm" /></div></label>
      <div className="bg-bg-1 rounded-lg p-4 mb-3">
        <div className="font-semibold mb-1">Server-Tag</div>
        <p className="text-xs text-fg-muted mb-2">Mitglieder können den Tag neben ihrem Namen tragen (Profil → Server-Tag).</p>
        <div className="flex gap-3 items-end">
          <div className="w-24"><Input label="Symbol" value={f.tagBadge} maxLength={8} onChange={(e: any) => setF({ ...f, tagBadge: e.target.value })} placeholder="⚡" /></div>
          <div className="w-32"><Input label="Tag (2–4)" value={f.tag} maxLength={4} onChange={(e: any) => setF({ ...f, tag: e.target.value.toUpperCase() })} placeholder="NXS" /></div>
          {f.tag && <span className="mb-4 inline-flex items-center gap-0.5 px-1.5 rounded bg-bg-active text-xs font-bold">{f.tagBadge}{f.tag}</span>}
        </div>
      </div>
      <div className="bg-bg-1 rounded-lg p-4 mb-4">
        <div className="font-semibold mb-1">Audioqualität in Sprachkanälen: {Math.round(f.audioBitrate / 1000)} kbps</div>
        <input type="range" min={64000} max={512000} step={32000} value={f.audioBitrate} onChange={(e) => setF({ ...f, audioBitrate: +e.target.value })} className="w-full" />
        <div className="flex justify-between text-xs text-fg-muted"><span>64 kbps (spart Daten)</span><span>384 kbps Studio</span><span>512</span></div>
      </div>
      <Btn onClick={save}>Speichern</Btn>
    </div>
  );
}

function Roles({ guild }: { guild: any }) {
  const [sel, setSel] = useState(guild.roles[0]?.id);
  const role = guild.roles.find((r: any) => r.id === sel);
  const [draft, setDraft] = useState<any>(role);
  useEffect(() => setDraft(role), [sel, guild.roles]);
  const save = () => api(`/guilds/${guild.id}/roles/${role.id}`, { method: "PATCH", body: { name: draft.name, color: draft.color, color2: draft.color2 ?? null, style: draft.style ?? "solid", icon: draft.icon ?? null, permissions: draft.permissions, hoist: draft.hoist, position: draft.position } }).then(() => toast("Gespeichert")).catch((e) => toast(e.message));
  return (
    <div className="flex gap-6">
      <div className="w-52">
        <Btn className="w-full mb-2" onClick={async () => { const r = await api(`/guilds/${guild.id}/roles`, { body: { name: "neue Rolle" } }); setSel(r.id); }}>Rolle erstellen</Btn>
        {guild.roles.map((r: any) => <button key={r.id} onClick={() => setSel(r.id)} className={`w-full text-left px-2 py-1.5 rounded flex items-center gap-2 ${sel === r.id ? "bg-bg-active" : "hover:bg-bg-hover"}`}><span className="w-3 h-3 rounded-full shrink-0" style={{ background: r.style === "gradient" && r.color2 ? `linear-gradient(135deg, ${r.color}, ${r.color2})` : r.style === "holographic" ? "linear-gradient(135deg,#a9c9ff,#ffbbec,#fff5a5)" : r.color }} /><RoleIcon icon={r.icon} size={14} /><span className={`truncate ${roleColorProps(r).className}`} style={roleColorProps(r).style}>{r.name}</span></button>)}
      </div>
      {draft && (
        <div className="flex-1">
          {!draft.is_everyone && <div className="flex gap-3 items-end"><div className="flex-1"><Input label="Rollenname" value={draft.name} onChange={(e: any) => setDraft({ ...draft, name: e.target.value })} /></div>
            <label className="mb-3"><div className="text-xs font-bold uppercase text-fg-muted mb-1">Farbe</div><input type="color" value={draft.color} onChange={(e) => setDraft({ ...draft, color: e.target.value })} /></label>
            <div className="w-24"><Input label="Position" type="number" value={draft.position} onChange={(e: any) => setDraft({ ...draft, position: Number(e.target.value) })} /></div></div>}
          {!draft.is_everyone && (
            <div className="bg-bg-1 rounded-lg p-3 mb-3">
              <div className="text-xs font-bold uppercase text-fg-muted mb-2">Rollen-Stil</div>
              <div className="flex gap-2 mb-2">{([["solid", "Einfarbig"], ["gradient", "Farbverlauf"], ["holographic", "Holografisch"]] as const).map(([k, l]) => (
                <button key={k} onClick={() => setDraft({ ...draft, style: k, color2: k === "gradient" ? draft.color2 ?? "#eb459e" : draft.color2 })} className={`px-3 py-1 rounded text-sm ${(draft.style ?? "solid") === k ? "bg-brand text-white" : "bg-bg-0 hover:bg-bg-hover"}`}>{l}</button>))}</div>
              {draft.style === "gradient" && <label className="text-sm flex items-center gap-2 mb-2">Zweite Farbe <input type="color" value={draft.color2 ?? "#eb459e"} onChange={(e) => setDraft({ ...draft, color2: e.target.value })} /></label>}
              <div className="flex items-end gap-2">
                <div className="w-28"><Input label="Rollen-Icon" value={draft.icon && !draft.icon.startsWith("/") && !draft.icon.startsWith("http") ? draft.icon : ""} maxLength={8} onChange={(e: any) => setDraft({ ...draft, icon: e.target.value || null })} placeholder="⭐" /></div>
                <label className="mb-3 text-xs text-fg-muted cursor-pointer hover:text-fg">oder Bild hochladen<input type="file" accept="image/*" hidden onChange={async (e) => { const fl = e.target.files?.[0]; if (fl) setDraft({ ...draft, icon: await uploadAsset(fl) }); }} /></label>
                {draft.icon && <span className="mb-3 flex items-center gap-1"><RoleIcon icon={draft.icon} size={20} /><button className="text-xs text-danger" onClick={() => setDraft({ ...draft, icon: null })}>entfernen</button></span>}
              </div>
              <div className="text-sm">Vorschau: <b className={roleColorProps(draft).className} style={roleColorProps(draft).style}>{draft.name}</b></div>
            </div>
          )}
          {!draft.is_everyone && <Toggle checked={draft.hoist} onChange={(v) => setDraft({ ...draft, hoist: v })} label="Rollenmitglieder separat in der Mitgliederliste anzeigen" />}
          <div className="text-xs font-bold uppercase text-fg-muted mt-4 mb-1">Berechtigungen</div>
          {(Object.keys(P) as (keyof typeof P)[]).map((k) => (
            <div key={k} className="border-b border-bg-3"><Toggle checked={(draft.permissions & P[k]) === P[k]} onChange={(v) => setDraft({ ...draft, permissions: v ? draft.permissions | P[k] : draft.permissions & ~P[k] })} label={PERM_LABELS[k]} /></div>
          ))}
          <div className="flex gap-2 mt-4"><Btn onClick={save}>Speichern</Btn>{!draft.is_everyone && <Btn kind="danger" onClick={() => confirm("Rolle löschen?") && api(`/guilds/${guild.id}/roles/${role.id}`, { method: "DELETE" }).then(() => setSel(guild.roles[0].id))}>Löschen</Btn>}</div>
        </div>
      )}
    </div>
  );
}

function Members({ guild }: { guild: any }) {
  const { members, loadMembers } = useStore();
  const ms = members[guild.id] ?? [];
  useEffect(() => { loadMembers(guild.id); }, []);
  const setRoles = (uid: string, roleIds: string[]) => api(`/guilds/${guild.id}/members/${uid}`, { method: "PATCH", body: { roleIds } }).catch((e) => toast(e.message));
  return (
    <div>
      <h2 className="text-xl font-bold text-fg-strong mb-4">Mitglieder ({ms.length})</h2>
      {ms.map((m: any) => (
        <div key={m.id} className="flex items-center gap-3 py-2 border-b border-bg-3">
          <Avatar user={m} size={32} /><div className="w-40 truncate">{m.nick ?? m.display_name}<div className="text-xs text-fg-muted">{m.username}</div></div>
          <div className="flex-1 flex flex-wrap gap-1">
            {guild.roles.filter((r: any) => !r.is_everyone).map((r: any) => {
              const has = m.role_ids?.includes(r.id);
              return <button key={r.id} onClick={() => setRoles(m.id, has ? m.role_ids.filter((x: string) => x !== r.id) : [...(m.role_ids ?? []), r.id])} className={`text-xs rounded px-2 py-0.5 border ${has ? "border-transparent" : "border-bg-active opacity-50"}`} style={{ background: has ? r.color + "55" : undefined }}>{r.name}</button>;
            })}
          </div>
          {m.id !== guild.owner_id && !m.is_bot && <>
            <select className="bg-bg-0 rounded text-xs px-1 py-1" defaultValue="" onChange={(e) => { const v = Number(e.target.value); if (!isNaN(v)) api(`/guilds/${guild.id}/members/${m.id}`, { method: "PATCH", body: { timeoutMinutes: v } }).then(() => toast(v ? "Timeout gesetzt" : "Timeout aufgehoben")); e.target.value = ""; }}>
              <option value="">Timeout …</option><option value={5}>5 Min</option><option value={60}>1 Std</option><option value={1440}>1 Tag</option><option value={10080}>1 Woche</option><option value={0}>aufheben</option></select>
            <button className="text-xs text-warn" onClick={() => confirm(`${m.display_name} kicken?`) && api(`/guilds/${guild.id}/members/${m.id}`, { method: "DELETE" })}>Kicken</button>
            <button className="text-xs text-danger" onClick={() => confirm(`${m.display_name} bannen?`) && api(`/guilds/${guild.id}/members/${m.id}?ban=1`, { method: "DELETE" })}>Bannen</button>
          </>}
        </div>
      ))}
    </div>
  );
}

function Emojis({ guild }: { guild: any }) {
  const [name, setName] = useState("");
  const [kind, setKind] = useState<"emoji" | "sticker">("emoji");
  const add = async (file: File) => {
    const n = name || file.name.replace(/\.[^.]+$/, "").replace(/[^a-zA-Z0-9_]/g, "_").slice(0, 32);
    const url = await uploadAsset(file);
    await api(`/guilds/${guild.id}/emojis`, { body: { name: n, url, kind, animated: file.type === "image/gif" } }).catch((e) => toast(e.message));
    setName("");
  };
  return (
    <div>
      <h2 className="text-xl font-bold text-fg-strong mb-1">Emojis & Sticker</h2>
      <p className="text-sm text-fg-muted mb-4">Eigene und animierte Emojis sind für alle Mitglieder auf jedem Server und in DMs nutzbar (z. B. :name:).</p>
      <div className="flex gap-2 items-end mb-4">
        <div className="flex-1"><Input label="Name (optional)" value={name} onChange={(e: any) => setName(e.target.value)} /></div>
        <div className="w-32"><Select label="Typ" value={kind} onChange={(e: any) => setKind(e.target.value)}><option value="emoji">Emoji</option><option value="sticker">Sticker</option></Select></div>
        <label className="mb-3 bg-brand text-white px-4 py-2 rounded text-sm cursor-pointer">Hochladen<input type="file" accept="image/*" hidden onChange={(e) => e.target.files?.[0] && add(e.target.files[0])} /></label>
      </div>
      <div className="grid grid-cols-6 gap-3">{guild.emojis.map((e: any) => (
        <div key={e.id} className="bg-bg-1 rounded p-2 text-center group relative"><img src={e.url} className="w-12 h-12 mx-auto object-contain" /><div className="text-xs truncate">:{e.name}:</div><div className="text-[10px] text-fg-muted">{e.kind}</div>
          <button className="absolute top-1 right-1 opacity-0 group-hover:opacity-100 text-danger" onClick={() => api(`/guilds/${guild.id}/emojis/${e.id}`, { method: "DELETE" })}><Trash2 size={14} /></button></div>))}</div>
    </div>
  );
}

function Sounds({ guild }: { guild: any }) {
  const [name, setName] = useState(""); const [emoji, setEmoji] = useState("🔊");
  const add = async (file: File) => { const url = await uploadAsset(file); await api(`/guilds/${guild.id}/sounds`, { body: { name: name || file.name.slice(0, 32), url, emoji } }).catch((e) => toast(e.message)); setName(""); };
  return (
    <div>
      <h2 className="text-xl font-bold text-fg-strong mb-4">Soundboard</h2>
      <div className="flex gap-2 items-end mb-4">
        <div className="flex-1"><Input label="Name" value={name} onChange={(e: any) => setName(e.target.value)} /></div>
        <div className="w-20"><Input label="Emoji" value={emoji} onChange={(e: any) => setEmoji(e.target.value)} /></div>
        <label className="mb-3 bg-brand text-white px-4 py-2 rounded text-sm cursor-pointer">Sound hochladen<input type="file" accept="audio/*" hidden onChange={(e) => e.target.files?.[0] && add(e.target.files[0])} /></label>
      </div>
      <div className="grid grid-cols-4 gap-2">{guild.sounds.map((s: any) => <button key={s.id} onClick={() => new Audio(s.url).play()} className="bg-bg-1 rounded p-3 flex items-center gap-2 hover:bg-bg-hover"><Play size={14} />{s.emoji} {s.name}</button>)}</div>
    </div>
  );
}

function ClaudeTab({ guild }: { guild: any }) {
  const [list, setList] = useState<any[]>([]);
  const [tools, setTools] = useState<any[]>([]);
  const [key, setKey] = useState(""); const [model, setModel] = useState("claude-opus-5-5");
  const [mcp, setMcp] = useState({ name: "", url: "", header: "", requireApproval: true });
  const [wh, setWh] = useState({ name: "", url: "", events: "message.create" });
  const load = async () => { setList(await api(`/guilds/${guild.id}/connectors`)); setTools(await api(`/guilds/${guild.id}/claude-tools`)); };
  useEffect(() => { load(); }, []);
  const anthropic = list.find((c) => c.kind === "anthropic");
  const add = async (body: any) => { try { const r = await api(`/guilds/${guild.id}/connectors`, { body }); toast(r.tools ? `Verbunden: ${r.tools.length} Werkzeuge` : "Gespeichert"); load(); } catch (e: any) { toast(e.message); } };
  return (
    <div>
      <h2 className="text-xl font-bold text-fg-strong mb-1">Claude & Konnektoren</h2>
      <p className="text-sm text-fg-muted mb-4">Claude arbeitet als Mitglied in diesem Server: Erwähne <b>@Claude</b> in einem Kanal oder schreib im Claude-Kanal. Claude nutzt die Rechte der Person, die ihn anspricht.</p>
      <Toggle checked={guild.claude_enabled} onChange={(v) => api(`/guilds/${guild.id}`, { method: "PATCH", body: { claudeEnabled: v } })} label="Claude in diesem Server aktivieren" />
      <section className="bg-bg-1 rounded-lg p-4 my-4">
        <h3 className="font-semibold mb-1">Anthropic-API-Key {anthropic && <span className="text-ok text-sm">✓ hinterlegt ({anthropic.config.model})</span>}</h3>
        <p className="text-xs text-fg-muted mb-2">Erstelle einen Key unter console.anthropic.com. Der Key wird verschlüsselt gespeichert und nie wieder angezeigt. Abgerechnet wird nach Nutzung.</p>
        <div className="flex gap-2"><input type="password" value={key} onChange={(e) => setKey(e.target.value)} placeholder="sk-ant-…" className="flex-1 bg-bg-0 rounded px-3 py-2" />
          <select value={model} onChange={(e) => setModel(e.target.value)} className="bg-bg-0 rounded px-2"><option value="claude-opus-5-5">Claude Opus 5.5</option><option value="claude-sonnet-5-5">Claude Sonnet 5.5</option><option value="claude-haiku-5-5">Claude Haiku 5.5</option><option value="claude-fable-5-2">Claude Fable 5.2</option></select>
          <Btn onClick={() => add({ kind: "anthropic", apiKey: key, model }).then(() => setKey(""))} disabled={key.length < 10}>Speichern</Btn></div>
      </section>
      <section className="bg-bg-1 rounded-lg p-4 mb-4">
        <h3 className="font-semibold mb-1">MCP-Konnektor hinzufügen</h3>
        <p className="text-xs text-fg-muted mb-2">Jeder Remote-MCP-Server (Streamable HTTP) wird zum Werkzeug für Claude: Notion, Linear, GitHub, Shopify, Stripe, Gmail-Bridges oder deine eigenen Dienste.</p>
        <div className="grid grid-cols-2 gap-2">
          <input value={mcp.name} onChange={(e) => setMcp({ ...mcp, name: e.target.value })} placeholder="Name, z. B. shopify" className="bg-bg-0 rounded px-3 py-2" />
          <input value={mcp.url} onChange={(e) => setMcp({ ...mcp, url: e.target.value })} placeholder="https://…/mcp" className="bg-bg-0 rounded px-3 py-2" />
          <input value={mcp.header} onChange={(e) => setMcp({ ...mcp, header: e.target.value })} placeholder="Authorization-Header (optional), z. B. Bearer xyz" className="bg-bg-0 rounded px-3 py-2 col-span-2" type="password" />
        </div>
        <Toggle checked={mcp.requireApproval} onChange={(v) => setMcp({ ...mcp, requireApproval: v })} label="Jede Aktion dieses Konnektors braucht eine Freigabe im Chat" />
        <Btn onClick={() => add({ kind: "mcp", name: mcp.name, url: mcp.url, headers: mcp.header ? { Authorization: mcp.header } : undefined, requireApproval: mcp.requireApproval })} disabled={!mcp.name || !mcp.url}>Verbinden</Btn>
      </section>
      <section className="bg-bg-1 rounded-lg p-4 mb-4">
        <h3 className="font-semibold mb-1">Ausgehender Webhook</h3>
        <p className="text-xs text-fg-muted mb-2">Schickt Ereignisse an n8n, Zapier, Make oder dein eigenes Backend (Events: message.create oder *).</p>
        <div className="grid grid-cols-3 gap-2 mb-2">
          <input value={wh.name} onChange={(e) => setWh({ ...wh, name: e.target.value })} placeholder="Name" className="bg-bg-0 rounded px-3 py-2" />
          <input value={wh.url} onChange={(e) => setWh({ ...wh, url: e.target.value })} placeholder="https://…" className="bg-bg-0 rounded px-3 py-2" />
          <input value={wh.events} onChange={(e) => setWh({ ...wh, events: e.target.value })} className="bg-bg-0 rounded px-3 py-2" />
        </div>
        <Btn onClick={() => add({ kind: "webhook_out", name: wh.name, url: wh.url, events: wh.events.split(",").map((s) => s.trim()) })} disabled={!wh.name || !wh.url}>Hinzufügen</Btn>
      </section>
      <h3 className="font-semibold mb-2">Verbunden</h3>
      {list.map((c) => <div key={c.id} className="flex items-center justify-between py-2 border-b border-bg-3 text-sm"><span><b>{c.name}</b> <span className="text-fg-muted">{c.kind} {c.config.url ?? ""}</span></span>
        <button className="text-danger" onClick={() => api(`/guilds/${guild.id}/connectors/${c.id}`, { method: "DELETE" }).then(load)}><Trash2 size={16} /></button></div>)}
      <h3 className="font-semibold mt-6 mb-2">Werkzeuge, die Claude hier nutzen kann ({tools.length})</h3>
      <div className="grid grid-cols-2 gap-1 text-xs">{tools.map((t) => <div key={t.name} className="bg-bg-1 rounded px-2 py-1" title={t.description}><code>{t.name}</code>{t.needsApproval && <span className="text-warn"> · Freigabe</span>}</div>)}</div>
    </div>
  );
}

function Automations({ guild }: { guild: any }) {
  const [list, setList] = useState<any[]>([]);
  const chans = guild.channels.filter((c: any) => ["text", "claude", "announcement"].includes(c.type));
  const [f, setF] = useState({ name: "", channelId: chans.find((c: any) => c.type === "claude")?.id ?? chans[0]?.id, type: "daily", time: "08:00", minutes: 60, watch: chans[0]?.id, contains: "", prompt: "" });
  const load = async () => setList(await api(`/guilds/${guild.id}/automations`));
  useEffect(() => { load(); }, []);
  const trigger = f.type === "daily" ? { type: "daily", time: f.time } : f.type === "interval" ? { type: "interval", minutes: Number(f.minutes) } : f.type === "message" ? { type: "message", channelId: f.watch, contains: f.contains || undefined } : { type: "webhook" };
  const create = () => api(`/guilds/${guild.id}/automations`, { body: { name: f.name, channelId: f.channelId, prompt: f.prompt, trigger } }).then(() => { load(); setF({ ...f, name: "", prompt: "" }); }).catch((e) => toast(e.message));
  return (
    <div>
      <h2 className="text-xl font-bold text-fg-strong mb-1">Automationen</h2>
      <p className="text-sm text-fg-muted mb-4">Claude arbeitet selbstständig: zu festen Zeiten, bei neuen Nachrichten oder wenn ein externes System (Shop, Formular, Zahlung) einen Webhook schickt. Das Ergebnis landet im gewählten Kanal.</p>
      <div className="bg-bg-1 rounded-lg p-4 mb-6">
        <div className="grid grid-cols-2 gap-2">
          <Input label="Name" value={f.name} onChange={(e: any) => setF({ ...f, name: e.target.value })} placeholder="Täglicher Bericht" />
          <Select label="Ergebnis posten in" value={f.channelId} onChange={(e: any) => setF({ ...f, channelId: e.target.value })}>{chans.map((c: any) => <option key={c.id} value={c.id}>#{c.name}</option>)}</Select>
          <Select label="Auslöser" value={f.type} onChange={(e: any) => setF({ ...f, type: e.target.value })}><option value="daily">Täglich um …</option><option value="interval">Alle X Minuten</option><option value="message">Neue Nachricht in Kanal</option><option value="webhook">Webhook (externe Systeme)</option></Select>
          {f.type === "daily" && <Input label="Uhrzeit (Europe/Berlin)" type="time" value={f.time} onChange={(e: any) => setF({ ...f, time: e.target.value })} />}
          {f.type === "interval" && <Input label="Minuten" type="number" min={5} value={f.minutes} onChange={(e: any) => setF({ ...f, minutes: e.target.value })} />}
          {f.type === "message" && <><Select label="Kanal beobachten" value={f.watch} onChange={(e: any) => setF({ ...f, watch: e.target.value })}>{chans.map((c: any) => <option key={c.id} value={c.id}>#{c.name}</option>)}</Select>
            <Input label="nur wenn Text enthält (optional)" value={f.contains} onChange={(e: any) => setF({ ...f, contains: e.target.value })} /></>}
        </div>
        <Textarea label="Auftrag an Claude" rows={4} value={f.prompt} onChange={(e: any) => setF({ ...f, prompt: e.target.value })} placeholder="Fasse die offenen Aufgaben zusammen und poste die drei wichtigsten. Lege für neue Kundenanfragen eine Zeile in der Kunden-Tabelle an." />
        <Btn onClick={create} disabled={!f.name || !f.prompt}>Automation erstellen</Btn>
      </div>
      {list.map((a) => (
        <div key={a.id} className="bg-bg-1 rounded p-3 mb-2 text-sm">
          <div className="flex items-center gap-2"><b className="flex-1">{a.name}</b>
            <Toggle checked={a.enabled} onChange={(v) => api(`/automations/${a.id}`, { method: "PATCH", body: { enabled: v } }).then(load)} />
            <button title="Jetzt ausführen" onClick={() => api(`/automations/${a.id}/run`, { body: {} }).then(() => toast("Gestartet"))}><Play size={16} /></button>
            <button className="text-danger" onClick={() => api(`/automations/${a.id}`, { method: "DELETE" }).then(load)}><Trash2 size={16} /></button></div>
          <div className="text-xs text-fg-muted">{a.trigger.type === "daily" ? `täglich ${a.trigger.time}` : a.trigger.type === "interval" ? `alle ${a.trigger.minutes} Min.` : a.trigger.type === "message" ? "bei neuer Nachricht" : "per Webhook"} · zuletzt {a.last_run_at ? fmtTime(a.last_run_at) : "nie"}</div>
          {a.trigger.type === "webhook" && <div className="flex gap-1 mt-1 items-center"><code className="text-xs bg-bg-0 rounded px-2 py-1 break-all">{location.origin}/api/hooks/automation/{a.id}/{a.token}</code><button onClick={() => { navigator.clipboard.writeText(`${location.origin}/api/hooks/automation/${a.id}/${a.token}`); toast("Kopiert"); }}><Copy size={14} /></button></div>}
          <div className="text-xs mt-1 whitespace-pre-wrap">{a.prompt}</div>
        </div>
      ))}
    </div>
  );
}

function Invites({ guild }: { guild: any }) {
  const [list, setList] = useState<any[]>([]);
  useEffect(() => { api(`/guilds/${guild.id}/invites`).then(setList); }, []);
  return <div><h2 className="text-xl font-bold text-fg-strong mb-4">Einladungen</h2>{list.map((i) => <div key={i.code} className="py-1.5 border-b border-bg-3 text-sm flex justify-between"><code>{i.code}</code><span>{i.uses}{i.max_uses ? `/${i.max_uses}` : ""} Nutzungen · {i.expires_at ? `bis ${fmtTime(i.expires_at)}` : "unbegrenzt"}</span></div>)}</div>;
}

function Audit({ guild }: { guild: any }) {
  const [list, setList] = useState<any[]>([]);
  useEffect(() => { api(`/guilds/${guild.id}/audit-log`).then(setList); }, []);
  return <div><h2 className="text-xl font-bold text-fg-strong mb-4">Audit-Log</h2>{list.map((a) => <div key={a.id} className="py-1.5 border-b border-bg-3 text-sm"><b>{a.actor_name ?? "System"}</b> · {a.action} <span className="text-fg-muted">{a.target}</span> <span className="text-xs text-fg-muted float-right">{fmtTime(a.at)}</span></div>)}</div>;
}
