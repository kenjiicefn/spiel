// Team-Stand → Datenschutz: jede Person steuert selbst, was das Team von ihr sieht. Standard: nur der Aufgabenstatus.
import { t } from "../../i18n";
import { useState } from "react";
import { ShieldCheck, Lock, Info } from "lucide-react";
import { Sheet, Toggle, toast } from "../../components/ui";
import { type Prefs, PREF_KEYS, DEFAULT_PREFS, saveMyPrefs } from "./standApi";

export default function PrivacySheet({ gid, prefs, onChange, onClose }: { gid: string; prefs: Prefs | null; onChange: (p: Prefs) => void; onClose: () => void }) {
  const [busy, setBusy] = useState<string | null>(null);
  const cur = prefs ?? DEFAULT_PREFS;
  const set = async (k: keyof Prefs, v: boolean) => {
    setBusy(k);
    try { onChange(await saveMyPrefs(gid, { [k]: v })); }
    catch (e: any) { toast(e.message, { kind: "error" }); }
    setBusy(null);
  };
  const shared = PREF_KEYS.filter((k) => cur[k]);
  return (
    <Sheet title={<span className="inline-flex items-center gap-2"><ShieldCheck size={17} className="text-brand" />{t("teamstand.privacy.title")}</span>} onClose={onClose} width={460}>
      <div className="p-5 space-y-4" data-testid="team-privacy">
        <p className="text-[13.5px] text-fg-muted">{t("teamstand.privacy.intro")}</p>
        <div className="surface px-4 divide-y divide-[var(--separator)]">
          {PREF_KEYS.map((k) => (
            <div key={k} data-pref={k} className={busy === k ? "opacity-60 pointer-events-none" : ""}>
              <Toggle checked={cur[k]} onChange={(v) => set(k, v)} label={t(`teamstand.privacy.${k}.label`)} description={t(`teamstand.privacy.${k}.text`)} />
            </div>
          ))}
        </div>
        <div className="rounded-xl p-3.5 text-[12.5px] text-fg-muted flex gap-2.5" style={{ background: "color-mix(in oklab, var(--brand) 8%, transparent)" }}>
          <Info size={15} className="shrink-0 mt-0.5 text-brand" />
          <div className="space-y-1.5">
            <p>{shared.length === 1 && shared[0] === "tasks" ? t("teamstand.privacy.summary_default") : t("teamstand.privacy.summary_n", { count: shared.length })}</p>
            <p>{t("teamstand.privacy.always")}</p>
          </div>
        </div>
        <p className="text-[12px] text-fg-subtle flex items-start gap-1.5"><Lock size={12} className="mt-0.5 shrink-0" />{t("teamstand.privacy.never")}</p>
      </div>
    </Sheet>
  );
}
