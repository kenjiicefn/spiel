// Business-Module („Hub“): erscheinen in jedem Server oben in der Seitenleiste.
// Routing: channelId = "hub:<id>" (z. B. #/<guild>/hub:tasks). Jedes Modul ist eine lazy geladene Ansicht
// unter src/modules/<id>/View.tsx und bekommt { guild } als Props.
import { t } from "../i18n";
import { lazy, Suspense, type ComponentType } from "react";
import { LayoutDashboard, CheckSquare, Users2, Receipt, CalendarDays, Plug, Megaphone, Users, FileInput, BarChart3, Zap, NotebookPen, Mail, Bot, Target, type LucideIcon } from "lucide-react";
import { Spinner } from "../components/ui";

export type HubModule = { id: string; label: string; icon: LucideIcon; color: string; view: ComponentType<{ guild: any }> };

const L = (f: () => Promise<{ default: ComponentType<{ guild: any }> }>) => lazy(f);

export const HUB_MODULES: HubModule[] = [
  { id: "today", label: t("designMobileNav.heute"), icon: LayoutDashboard, color: "#6865f5", view: L(() => import("./today/View")) },
  { id: "mail", label: t("mail.title"), icon: Mail, color: "#0a84ff", view: L(() => import("./mail/View")) },
  { id: "tasks", label: t("crmDetail.aufgaben"), icon: CheckSquare, color: "#30d158", view: L(() => import("./tasks/View")) },
  { id: "crm", label: t("crmView.kunden_deals"), icon: Users2, color: "#0a84ff", view: L(() => import("./crm/View")) },
  { id: "invoices", label: t("crmDetail.angebote_rechnungen"), icon: Receipt, color: "#ff9f0a", view: L(() => import("./invoices/View")) },
  { id: "team", label: t("modulesindex.team_stand"), icon: Users, color: "#5e5ce6", view: L(() => import("./team/View")) },
  { id: "calendar", label: t("modulesindex.kalender"), icon: CalendarDays, color: "#ff375f", view: L(() => import("./calendar/View")) },
  { id: "social", label: t("connectorsHealth.social_planer"), icon: Megaphone, color: "#bf5af2", view: L(() => import("./social/View")) },
  { id: "reports", label: t("reports.titel"), icon: BarChart3, color: "#0fb5ae", view: L(() => import("./reports/View")) },
  { id: "goals", label: t("goals.title"), icon: Target, color: "#f5a524", view: L(() => import("./goals/View")) },
  { id: "forms", label: t("forms.titel"), icon: FileInput, color: "#ac8e68", view: L(() => import("./forms/View")) },
  { id: "automations", label: t("automations.title"), icon: Zap, color: "#14c8a8", view: L(() => import("./automations/View")) },
  { id: "meetings", label: t("meetings.title"), icon: NotebookPen, color: "#e0527a", view: L(() => import("./meetings/View")) },
  { id: "agents", label: t("agents.title"), icon: Bot, color: "#d97757", view: L(() => import("./agents/View")) },
  { id: "connectors", label: t("connectorsView.konnektoren"), icon: Plug, color: "#64d2ff", view: L(() => import("./connectors/View")) },
];

export const isHub = (channelId: string | null | undefined) => !!channelId && channelId.startsWith("hub:");
export const hubModule = (channelId: string | null | undefined) => HUB_MODULES.find((m) => `hub:${m.id}` === channelId);

export function HubView({ channelId, guild }: { channelId: string; guild: any }) {
  const m = hubModule(channelId);
  if (!m) return <div className="flex-1 flex items-center justify-center text-fg-muted">{t("modulesindex.unbekanntes_modul")}</div>;
  const V = m.view;
  return (
    <Suspense fallback={<div className="flex-1 flex items-center justify-center"><Spinner size={22} /></div>}>
      <V guild={guild} />
    </Suspense>
  );
}
