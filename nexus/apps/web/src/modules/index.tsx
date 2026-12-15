// Business-Module („Hub“): erscheinen in jedem Server oben in der Seitenleiste.
// Routing: channelId = "hub:<id>" (z. B. #/<guild>/hub:tasks). Jedes Modul ist eine lazy geladene Ansicht
// unter src/modules/<id>/View.tsx und bekommt { guild } als Props.
import { lazy, Suspense, type ComponentType } from "react";
import { LayoutDashboard, CheckSquare, Users2, Receipt, CalendarDays, Plug, Megaphone, Users, type LucideIcon } from "lucide-react";
import { Spinner } from "../components/ui";

export type HubModule = { id: string; label: string; icon: LucideIcon; color: string; view: ComponentType<{ guild: any }> };

const L = (f: () => Promise<{ default: ComponentType<{ guild: any }> }>) => lazy(f);

export const HUB_MODULES: HubModule[] = [
  { id: "today", label: "Heute", icon: LayoutDashboard, color: "#6865f5", view: L(() => import("./today/View")) },
  { id: "tasks", label: "Aufgaben", icon: CheckSquare, color: "#30d158", view: L(() => import("./tasks/View")) },
  { id: "crm", label: "Kunden & Deals", icon: Users2, color: "#0a84ff", view: L(() => import("./crm/View")) },
  { id: "invoices", label: "Angebote & Rechnungen", icon: Receipt, color: "#ff9f0a", view: L(() => import("./invoices/View")) },
  { id: "team", label: "Team-Stand", icon: Users, color: "#5e5ce6", view: L(() => import("./team/View")) },
  { id: "calendar", label: "Kalender", icon: CalendarDays, color: "#ff375f", view: L(() => import("./calendar/View")) },
  { id: "social", label: "Social-Planer", icon: Megaphone, color: "#bf5af2", view: L(() => import("./social/View")) },
  { id: "connectors", label: "Konnektoren", icon: Plug, color: "#64d2ff", view: L(() => import("./connectors/View")) },
];

export const isHub = (channelId: string | null | undefined) => !!channelId && channelId.startsWith("hub:");
export const hubModule = (channelId: string | null | undefined) => HUB_MODULES.find((m) => `hub:${m.id}` === channelId);

export function HubView({ channelId, guild }: { channelId: string; guild: any }) {
  const m = hubModule(channelId);
  if (!m) return <div className="flex-1 flex items-center justify-center text-fg-muted">Unbekanntes Modul</div>;
  const V = m.view;
  return (
    <Suspense fallback={<div className="flex-1 flex items-center justify-center"><Spinner size={22} /></div>}>
      <V guild={guild} />
    </Suspense>
  );
}
