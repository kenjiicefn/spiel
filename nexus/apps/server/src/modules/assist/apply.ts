/** Assist: Übernahme eines (ggf. bearbeiteten) Vorschau-Ergebnisses über die bestehenden Modulfunktionen. Erst nach Klick der Person. */
import { bad, forbid, notFound, requireChannelPerm } from "../../lib/access.js";
import { P } from "../../lib/perms.js";
import { createMessage } from "../../lib/messages.js";
import { config } from "../../lib/config.js";
import { sql } from "../../lib/db.js";
import * as crm from "../crm/crmService.js";
import * as inv from "../crm/invoiceService.js";
import * as mail from "../mail/service.js";
import * as meet from "../meetings/service.js";
import * as work from "../work/service.js";
import type { ActionDef } from "./actions.js";

export interface ApplyCtx { uid: string; gid: string; def: ActionDef; ref: Record<string, string>; data: any; options: { account_id?: string; channel_id?: string }; defaults: Record<string, any> }
export interface ApplyResult { message: string; link?: { module: string; id?: string; account_id?: string; thread_id?: string; channel_id?: string }; count?: number }

const selected = <T extends { selected?: boolean }>(xs: T[]) => xs.filter((x) => x.selected !== false);

export async function applyResult(c: ApplyCtx): Promise<ApplyResult> {
  const { uid, gid, def, ref, data, options } = c;
  switch (def.apply) {
    case "crm_note": {
      const body = `**Zusammenfassung (mit Claude erstellt)**\n\n${data.text}`.slice(0, 10000);
      const a: any = await crm.addActivity(uid, gid, { type: "note", body, company_id: ref.company_id, contact_id: ref.contact_id, deal_id: ref.deal_id });
      return { message: "Als Notiz im Verlauf gespeichert", link: { module: "crm" }, count: a ? 1 : 0 };
    }
    case "post_message": {
      const channelId = options.channel_id ?? c.defaults.channel_id;
      if (!channelId) throw bad("Wähle einen Kanal zum Posten");
      const { channel } = await requireChannelPerm(uid, channelId, P.SEND_MESSAGES);
      if (channel.guild_id !== gid) throw bad("Dieser Kanal gehört zu einem anderen Server");
      if (!["text", "thread", "claude"].includes(channel.type)) throw bad("In diesem Kanaltyp kann nichts gepostet werden");
      const head = def.id === "report.weekly" ? "**Wochenbericht** _(mit Claude erstellt)_" : "**Zusammenfassung** _(mit Claude erstellt)_";
      const content = `${head}\n\n${data.text}`.slice(0, config.maxMessageLength);
      const m: any = await createMessage({ channelId, authorId: uid, content });
      return { message: `In #${channel.name} gepostet`, link: { module: "chat", channel_id: channelId, id: m?.id } };
    }
    case "mail_draft": {
      const accountId = options.account_id ?? c.defaults.account_id;
      if (!accountId) throw bad("Wähle ein Postfach für den Entwurf");
      let to: string[] = Array.isArray(data.to) && data.to.length ? data.to : Array.isArray(c.defaults.to) ? c.defaults.to : [];
      let cc: string[] = []; let subject = data.subject ?? ""; let body = data.body;
      let replyTo: string | null = null;
      if (ref.message_id) {
        const p = await mail.prepareCompose(uid, ref.message_id, "reply");
        if (p.account_id !== accountId) throw bad("Antworten gehen über das Postfach der ursprünglichen Mail");
        to = p.to; cc = []; replyTo = p.reply_to_id; subject = subject || p.subject; body = `${body.trim()}${p.body}`;
      }
      const d: any = await mail.createDraft(uid, { account_id: accountId, reply_to_id: replyTo, to, cc, subject, body, by_claude: true }, true);
      let threadId: string | undefined;
      if (replyTo) { const [r] = await sql`SELECT thread_id FROM mail_messages WHERE id = ${replyTo}`; threadId = r?.thread_id; }
      return { message: "Als Entwurf gespeichert – gesendet wird erst, wenn du es im Postfach tust", link: { module: "mail", id: d.id, account_id: accountId, thread_id: threadId } };
    }
    case "create_document": {
      const kind = c.defaults.kind === "quote" ? "quote" : "invoice";
      const doc: any = await inv.createDocument(uid, gid, {
        kind, company_id: ref.company_id ?? c.defaults.company_id ?? null, contact_id: ref.contact_id ?? c.defaults.contact_id ?? null, deal_id: ref.deal_id ?? c.defaults.deal_id ?? null,
        subject: data.subject || undefined, intro_text: data.intro_text || undefined, outro_text: data.outro_text || undefined, items: data.items,
      });
      return { message: `${kind === "quote" ? "Angebot" : "Rechnung"}sentwurf angelegt – prüfe ihn und stelle ihn dann fertig`, link: { module: "invoices", id: doc.id } };
    }
    case "mail_to_task": {
      const t: any = await mail.toTask(uid, ref.message_id, { title: data.title, description: data.description || undefined, due_date: data.due_date ?? null });
      return { message: `Aufgabe ${t.key} angelegt`, link: { module: "tasks", id: t.id } };
    }
    case "create_tasks": {
      const items = selected<any>(data.tasks);
      if (!items.length) throw bad("Wähle mindestens eine Aufgabe aus");
      const r = await meet.createTasks(uid, ref.meeting_id, items.map((i: any) => ({ title: i.title, notes: i.description, assignee_id: i.assignee_id ?? null, due_date: i.due_date ?? null, priority: i.priority ?? 0 })));
      return { message: `${r.created.length} Aufgabe(n) angelegt`, count: r.created.length, link: { module: "tasks" } };
    }
    case "create_subtasks": {
      await work.canWrite(uid, gid);
      const parent = await work.getTask(gid, ref.task_id);
      const items = selected<any>(data.tasks);
      if (!items.length) throw bad("Wähle mindestens eine Unteraufgabe aus");
      for (const i of items) await work.createTask(gid, uid, { title: i.title, description: i.description ?? "", parent_id: parent.id, project_id: parent.project_id ?? null });
      return { message: `${items.length} Unteraufgabe(n) angelegt`, count: items.length, link: { module: "tasks", id: parent.id } };
    }
    case "update_task": {
      await work.canWrite(uid, gid);
      await work.getTask(gid, ref.task_id);
      await work.updateTask(gid, uid, ref.task_id, { title: data.title, description: data.description });
      return { message: "Aufgabe aktualisiert", link: { module: "tasks", id: ref.task_id } };
    }
    case "plan_dates": {
      await work.canWrite(uid, gid);
      const items = selected<any>(data.items);
      if (!items.length) throw bad("Wähle mindestens einen Eintrag aus");
      let n = 0;
      for (const i of items) {
        const [t] = await sql`SELECT assignee_id FROM tasks WHERE id = ${i.task_id} AND guild_id = ${gid}`;
        if (!t || t.assignee_id !== uid) continue; // nur eigene Aufgaben umplanen
        await work.updateTask(gid, uid, i.task_id, { due_date: i.due_date }); n++;
      }
      if (!n) throw notFound("Keine der Aufgaben ist (noch) dir zugewiesen");
      return { message: `${n} Frist(en) übernommen`, count: n, link: { module: "tasks" } };
    }
    default: throw forbid("Diese Aktion hat keine Übernahme – kopiere den Text einfach");
  }
}
