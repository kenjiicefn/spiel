import { t as tr, getLocale } from "../i18n";
import { api } from "../api";
import { useStore } from "../store";
import { toast } from "../components/ui";
import { playUi } from "../design/sounds";
import { parseEventQuick, splitName, type QuickKind } from "./parse";

export const QUICK_META: Record<QuickKind, { title: string; module: string; placeholder: string; keywords: string }> = {
  task: { title: tr("tasksView.neue_aufgabe"), module: "tasks", placeholder: tr("searchquick.titel_der_aufgabe"), keywords: "aufgabe todo erstellen anlegen task" },
  company: { title: tr("searchquick.neuer_kunde"), module: "crm", placeholder: tr("searchquick.name_der_firma"), keywords: "kunde firma crm erstellen anlegen" },
  contact: { title: tr("crmForms.neuer_kontakt"), module: "crm", placeholder: tr("searchquick.vor_und_nachname"), keywords: "kontakt person crm erstellen anlegen" },
  deal: { title: tr("crmForms.neuer_deal"), module: "crm", placeholder: tr("searchquick.titel_des_deals"), keywords: "deal verkauf chance erstellen anlegen" },
  event: { title: tr("calendarEventDialog.neuer_termin"), module: "calendar", placeholder: tr("searchquick.z_b_morgen_14_uhr"), keywords: "termin kalender meeting erstellen anlegen" },
};

const fmtWhen = (d: Date) => d.toLocaleString(getLocale(), { weekday: "short", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

/** Legt das Objekt an (ohne Text: öffnet nur das Modul). Fehler kommen als toast, nicht als Exception. */
export async function runQuick(kind: QuickKind, payload: string, guildId: string): Promise<void> {
  const { select } = useStore.getState();
  const meta = QUICK_META[kind];
  const text = payload.trim();
  if (!text && kind !== "event") { select(guildId, `hub:${meta.module}`); return; }
  try {
    if (kind === "task") {
      const t = await api<any>(`/guilds/${guildId}/tasks`, { body: { title: text.slice(0, 300) } });
      toast(`Aufgabe angelegt: ${t.key ?? (t.number ? `#${t.number}` : text)}`, { kind: "success", action: { label: tr("chatchatState.oeffnen"), onClick: () => select(guildId, "hub:tasks") } });
    } else if (kind === "company") {
      await api(`/guilds/${guildId}/companies`, { body: { name: text.slice(0, 200) } });
      toast(`Kunde angelegt: ${text}`, { kind: "success", action: { label: tr("chatchatState.oeffnen"), onClick: () => select(guildId, "hub:crm") } });
    } else if (kind === "contact") {
      await api(`/guilds/${guildId}/contacts`, { body: splitName(text) });
      toast(`Kontakt angelegt: ${text}`, { kind: "success", action: { label: tr("chatchatState.oeffnen"), onClick: () => select(guildId, "hub:crm") } });
    } else if (kind === "deal") {
      await api(`/guilds/${guildId}/deals`, { body: { title: text.slice(0, 200) } });
      toast(`Deal angelegt: ${text}`, { kind: "success", action: { label: tr("chatchatState.oeffnen"), onClick: () => select(guildId, "hub:crm") } });
    } else {
      if (!text) { select(guildId, "hub:calendar"); return; }
      const e = parseEventQuick(text);
      await api(`/guilds/${guildId}/events`, { body: { title: e.title.slice(0, 200), start: e.start.toISOString(), end: e.end.toISOString() } });
      toast(`Termin angelegt: ${e.title} · ${fmtWhen(e.start)}`, { kind: "success", action: { label: tr("chatchatState.oeffnen"), onClick: () => select(guildId, "hub:calendar") } });
    }
    playUi("success");
  } catch (e: any) {
    toast(e?.message ?? tr("searchquick.konnte_nicht_angelegt_werden"), { kind: "error" });
  }
}
