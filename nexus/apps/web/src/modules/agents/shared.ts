// Gemeinsame Typen und Vorlagen des Moduls „Agenten“ (Claude-Agenten pro Abteilung).
import { t } from "../../i18n";

export const COLOR = "#d97757";
export const SWATCHES = ["#d97757", "#0a84ff", "#30d158", "#ff9f0a", "#bf5af2", "#ff375f", "#0fb5ae", "#5e5ce6", "#ac8e68", "#64d2ff"];
export const EMOJIS = ["💼", "🧾", "🎧", "📣", "🛠️", "📦", "🧠", "🚀", "📊", "✍️", "🤝", "⚖️"];

export type Mode = "mention" | "auto";
export type Level = "none" | "read" | "write";
export type AgentChan = { channelId: string; name?: string; mode: Mode };
export type Agent = {
  id: string; userId: string; name: string; description: string; color: string; emoji: string; enabled: boolean; avatarUrl: string;
  channels: AgentChan[]; requireApproval: boolean; memoryEnabled: boolean;
  rolePrompt?: string; access?: Record<string, "read" | "write">; deniedTools?: string[]; memoryLimit?: number;
  stats?: { runs7d: number; lastAt: string | null; memoryUsed: number; memoryCount: number };
};
export type CatalogTool = { name: string; description: string; level: "read" | "write"; external: boolean; approval: boolean };
export type CatalogArea = { id: string; label: string; labelEn: string; hint: string; hintEn: string; tools: CatalogTool[] };
export type Note = { id: string; text: string; byAgent: boolean; createdAt: string; updatedAt: string; createdBy: string | null; channel: string | null; canEdit: boolean };
export type Memory = { enabled: boolean; limit: number; used: number; count: number; noteMax: number; canAdd: boolean; hiddenCount: number; notes: Note[] };
export type LogEntry = { id: string; kind: "run" | "tool" | "memory" | "approval" | "blocked"; tool: string | null; ok: boolean; summary: string; created_at: string; user_name: string | null; channel_name: string | null; approval_state: string | null };

export type Template = { id: string; name: string; emoji: string; color: string; description: string; rolePrompt: string; access: Record<string, "read" | "write"> };
export const templates = (): Template[] => [
  { id: "sales", name: t("agents.tpl_sales_name"), emoji: "💼", color: "#0a84ff", description: t("agents.tpl_sales_desc"), rolePrompt: t("agents.tpl_sales_prompt"),
    access: { crm: "write", tasks: "write", calendar: "read", mail: "write", chat: "read", meetings: "read" } },
  { id: "accounting", name: t("agents.tpl_acc_name"), emoji: "🧾", color: "#ff9f0a", description: t("agents.tpl_acc_desc"), rolePrompt: t("agents.tpl_acc_prompt"),
    access: { crm: "write", reports: "read", tasks: "write", mail: "read", files: "read" } },
  { id: "support", name: t("agents.tpl_sup_name"), emoji: "🎧", color: "#30d158", description: t("agents.tpl_sup_desc"), rolePrompt: t("agents.tpl_sup_prompt"),
    access: { chat: "write", mail: "write", tasks: "write", crm: "read", wiki: "read", forms: "read" } },
  { id: "blank", name: "", emoji: "", color: COLOR, description: "", rolePrompt: "", access: { chat: "read" } },
];

export const sameJson = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
