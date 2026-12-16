// Kopfzeilen-Knopf im Code-Kanal: öffnet Änderungen/Commits/Pushen. Erscheint nur für den Besitzer, wenn ein Repository eingerichtet ist.
import { t } from "../i18n";
import { useEffect, useState } from "react";
import { FolderGit2 } from "lucide-react";
import { api } from "../api";
import { IconButton } from "../components/ui";
import { CodePanel, type CodeStatus } from "./CodePanel";

export function CodeHeaderButton({ channelId }: { channelId: string }) {
  const [s, setS] = useState<CodeStatus | null>(null);
  const [open, setOpen] = useState(false);
  const [tick, setTick] = useState(0);
  useEffect(() => { const f = () => setTick((n) => n + 1); window.addEventListener("nexus-code-changed", f); return () => window.removeEventListener("nexus-code-changed", f); }, []);
  useEffect(() => { let alive = true; api(`/channels/${channelId}/code`).then((x) => alive && setS(x)).catch(() => {}); return () => { alive = false; }; }, [channelId, open, tick]);
  useEffect(() => { setS(null); }, [channelId]);
  if (!s?.configured || !s.canUse) return null;
  return (
    <>
      <IconButton label={t("chatCodeHeaderButton.repository_aenderungen")} onClick={() => setOpen(true)} active={open}><FolderGit2 size={18} /></IconButton>
      {open && <CodePanel channelId={channelId} onClose={() => setOpen(false)} />}
    </>
  );
}
