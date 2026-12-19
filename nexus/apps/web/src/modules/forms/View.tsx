// Modul „Formulare & Portal“: öffentliche Formulare (Baukasten) und Kundenportal (Magic-Link) verwalten.
import { t } from "../../i18n";
import { useCallback, useEffect, useState } from "react";
import { FileInput } from "lucide-react";
import { api } from "../../api";
import { Tabs, PageHeader } from "../../components/ui";
import { MOBILE_HEADER } from "../crm/shared";
import { useHubUpdates } from "../tasks/shared";
import FormsTab from "./FormsTab";
import PortalTab from "./PortalTab";

const COLOR = "#ac8e68";
type Tab = "forms" | "portal";

export default function FormsView({ guild }: { guild: any }) {
  const gid = guild.id;
  const [tab, setTab] = useState<Tab>(() => (localStorage.getItem(`nexus.forms.${gid}.tab`) as Tab) === "portal" ? "portal" : "forms");
  const [sum, setSum] = useState<{ new_submissions: number; unread_messages: number } | null>(null);
  const load = useCallback(() => api<any>(`/guilds/${gid}/forms-portal/summary`).then(setSum).catch(() => {}), [gid]);
  useEffect(() => { load(); }, [load]);
  useHubUpdates(gid, ["forms"], load);
  const change = (v: Tab) => { setTab(v); localStorage.setItem(`nexus.forms.${gid}.tab`, v); };
  return (
    <div className="flex-1 flex flex-col min-h-0 min-w-0">
      <PageHeader icon={<FileInput size={17} />} color={COLOR} title={t("forms.titel")} subtitle={t("forms.untertitel")} className={MOBILE_HEADER}
        tabs={<div className="max-w-full overflow-x-auto [scrollbar-width:none]"><Tabs<Tab> value={tab} onChange={change} tabs={[{ value: "forms", label: t("forms.tab_formulare"), count: sum?.new_submissions || undefined }, { value: "portal", label: t("forms.tab_portal"), count: sum?.unread_messages || undefined }]} /></div>} />
      <div className="page-body"><div className="mx-auto w-full min-w-0 max-w-[900px]">{tab === "forms" ? <FormsTab guild={guild} /> : <PortalTab guild={guild} />}</div></div>
    </div>
  );
}
