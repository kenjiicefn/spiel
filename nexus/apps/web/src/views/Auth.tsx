import { t as tr } from "../i18n";
import { useState } from "react";
import { useAnimate } from "motion/react";
import { User, AtSign, Lock, Eye, EyeOff, ShieldCheck, AlertCircle, ArrowRight } from "lucide-react";
import { api } from "../api";
import { Btn, Input } from "../components/ui";
import { Logo } from "../design/Logo";
import { motion, AnimatePresence, spring, springSoft, tween, DUR, Collapse } from "../design/motion";
import { playUi } from "../design/sounds";

export default function Auth({ onDone }: { onDone: () => void }) {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [f, setF] = useState({ username: "", password: "", displayName: "", totp: "" });
  const [needTotp, setNeedTotp] = useState(false);
  const [err, setErr] = useState("");
  const [scope, animate] = useAnimate();
  const [busy, setBusy] = useState(false);
  const [showPw, setShowPw] = useState(false);
  const set = (k: string) => (e: any) => { setF({ ...f, [k]: e.target.value }); if (err) setErr(""); };
  const reg = mode === "register";
  const invited = !!sessionStorage.getItem("nexus.invite");

  const fail = (msg: string) => {
    setErr(msg);
    if (scope.current) animate(scope.current, { x: [0, -10, 9, -6, 4, 0] }, { duration: 0.42 });
    playUi("error");
  };
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setErr("");
    const local = !f.username.trim() ? tr("auth.bitte_gib_deinen_benutzernamen_ein") : !f.password ? tr("auth.bitte_gib_dein_passwort_ein") : reg && f.password.length < 8 ? tr("auth.das_passwort_braucht_mindestens_8") : "";
    if (local) { fail(local); return; }
    setBusy(true);
    try {
      if (reg) await api("/auth/register", { body: { username: f.username.toLowerCase(), password: f.password, displayName: f.displayName || undefined, invite: sessionStorage.getItem("nexus.invite") ?? undefined } });
      else {
        const r = await api("/auth/login", { body: { username: f.username, password: f.password, totp: f.totp || undefined } });
        if (r.needTotp) { setNeedTotp(true); setBusy(false); return; }
      }
      playUi("success");
      onDone();
    } catch (e: any) { fail(e.message || tr("auth.das_hat_nicht_geklappt")); }
    setBusy(false);
  };
  const switchMode = (m: "login" | "register") => { setMode(m); setErr(""); setNeedTotp(false); playUi("tap"); };

  return (
    <div className="h-full overflow-y-auto relative">
      {/* ruhige, langsam treibende Farbflächen über dem Mesh */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden" aria-hidden>
        <motion.div className="absolute w-[46vw] h-[46vw] rounded-full blur-[90px] opacity-40" style={{ background: "radial-gradient(circle, #7c6cff, transparent 65%)", left: "-8vw", top: "-10vw" }}
          animate={{ x: [0, 40, 0], y: [0, 30, 0] }} transition={{ duration: 18, repeat: Infinity, ease: "easeInOut" }} />
        <motion.div className="absolute w-[40vw] h-[40vw] rounded-full blur-[90px] opacity-35" style={{ background: "radial-gradient(circle, #25c3f2, transparent 65%)", right: "-10vw", bottom: "-8vw" }}
          animate={{ x: [0, -36, 0], y: [0, -24, 0] }} transition={{ duration: 22, repeat: Infinity, ease: "easeInOut" }} />
      </div>
      <div className="relative min-h-full flex flex-col items-center justify-center px-4 py-10 max-md:pt-[calc(var(--sat)+32px)] max-md:pb-[calc(var(--sab)+24px)]">
        <motion.div className="flex flex-col items-center mb-7" initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} transition={springSoft}>
          <motion.div initial={{ scale: 0.7, rotate: -8 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: "spring", stiffness: 260, damping: 16 }}
            style={{ filter: "drop-shadow(0 14px 30px rgb(91 108 246 / .45))" }}>
            <Logo size={64} />
          </motion.div>
          <div className="mt-3 text-[22px] font-semibold tracking-[-0.03em] text-fg-strong" style={{ fontFamily: "var(--font-display)" }}>Nexus</div>
        </motion.div>

        <motion.form ref={scope} onSubmit={submit} layout className="glass-strong rounded-[24px] w-full max-w-[400px] px-7 max-md:px-5 pt-7 pb-6 [box-shadow:inset_0_1px_0_var(--glass-highlight),var(--shadow-3),0_0_90px_-34px_color-mix(in_oklab,var(--brand)_70%,transparent)]"
          initial={{ opacity: 0, y: 16, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ ...spring, layout: springSoft }} noValidate>
          <AnimatePresence mode="wait" initial={false}>
            <motion.div key={mode} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6, transition: tween(DUR.fast) }} transition={tween(DUR.base)} className="mb-6 text-center">
              <h1 className="text-[22px] font-semibold tracking-tight text-fg-strong" style={{ fontFamily: "var(--font-display)" }}>
                {reg ? tr("auth.account_anlegen") : tr("auth.willkommen_zurueck")}
              </h1>
              <p className="text-fg-muted text-[13.5px] mt-1">
                {reg ? (invited ? "Lege kurz deinen Account an – dann geht's direkt in den Server." : tr("auth.dein_workspace_fuer_chat_calls")) : tr("auth.schoen_dich_wiederzusehen_melde_dich")}
              </p>
            </motion.div>
          </AnimatePresence>

          <Input label={tr("settingsProfilePage.benutzername")} value={f.username} onChange={set("username")} autoFocus required autoComplete="username" icon={<AtSign size={15} />} placeholder={tr("auth.z_b_anna")} spellCheck={false} />
          <Collapse open={reg}>
            <Input label={tr("settingsProfilePage.anzeigename")} hint="optional" value={f.displayName} onChange={set("displayName")} icon={<User size={15} />} placeholder={tr("settingsProfilePage.so_sehen_dich_andere")} autoComplete="nickname" />
          </Collapse>
          <div className="relative">
            <Input label={tr("settingsSecurityPage.passwort")} type={showPw ? "text" : "password"} value={f.password} onChange={set("password")} required minLength={8}
              autoComplete={reg ? "new-password" : "current-password"} icon={<Lock size={15} />} className="pr-10" hint={reg ? "mind. 8 Zeichen" : undefined} />
            <button type="button" tabIndex={-1} aria-label={showPw ? tr("auth.passwort_verbergen") : tr("auth.passwort_anzeigen")} onClick={() => setShowPw(!showPw)}
              className="absolute right-1.5 top-[27px] w-8 h-8 rounded-lg flex items-center justify-center text-fg-subtle hover:text-fg transition-colors">
              {showPw ? <EyeOff size={15} /> : <Eye size={15} />}
            </button>
          </div>
          <Collapse open={needTotp}>
            <Input label={tr("settingsSecurityPage.2fa_code")} value={f.totp} onChange={set("totp")} autoFocus inputMode="numeric" icon={<ShieldCheck size={15} />} placeholder="123 456" autoComplete="one-time-code" />
          </Collapse>

          <AnimatePresence>
            {err && (
              <motion.div role="alert" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} transition={spring} style={{ overflow: "hidden" }}>
                <div className="flex items-start gap-2 text-[13px] rounded-xl px-3 py-2.5 mb-3 text-danger" style={{ background: "color-mix(in oklab, var(--danger) 12%, transparent)", border: "1px solid color-mix(in oklab, var(--danger) 25%, transparent)" }}>
                  <AlertCircle size={15} className="shrink-0 mt-px" /><span>{err}</span>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <Btn size="lg" className="w-full mt-1 group" loading={busy} sound={false}>
            {reg ? tr("calendarView.weiter") : tr("auth.anmelden")}
            {!busy && <ArrowRight size={16} className="transition-transform group-hover:translate-x-0.5" />}
          </Btn>

          <div className="text-[13px] mt-5 text-fg-muted text-center">
            {mode === "login"
              ? <>Neu bei Nexus? <a role="button" tabIndex={0} className="text-brand font-medium cursor-pointer hover:underline underline-offset-2" onClick={() => switchMode("register")} onKeyDown={(e) => e.key === "Enter" && switchMode("register")}>{tr("auth.registrieren")}</a></>
              : <a role="button" tabIndex={0} className="text-brand font-medium cursor-pointer hover:underline underline-offset-2" onClick={() => switchMode("login")} onKeyDown={(e) => e.key === "Enter" && switchMode("login")}>{tr("auth.du_hast_schon_einen_account")}</a>}
          </div>
        </motion.form>
        <motion.div className="mt-6 flex flex-wrap justify-center gap-2" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3, ...springSoft }}>
          {["Team-Chat", "Calls", "Aufgaben & CRM", "Rechnungen", "Claude als Teammitglied"].map((t) => (
            <span key={t} className="glass-subtle rounded-full px-3 h-7 inline-flex items-center text-[12px] text-fg-muted">{t}</span>
          ))}
        </motion.div>
      </div>
    </div>
  );
}
