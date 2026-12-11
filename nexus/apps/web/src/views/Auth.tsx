import { useState } from "react";
import { api } from "../api";
import { Btn, Input } from "../components/ui";

export default function Auth({ onDone }: { onDone: () => void }) {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [f, setF] = useState({ username: "", password: "", displayName: "", totp: "" });
  const [needTotp, setNeedTotp] = useState(false);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k: string) => (e: any) => setF({ ...f, [k]: e.target.value });
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setErr(""); setBusy(true);
    try {
      if (mode === "register") await api("/auth/register", { body: { username: f.username.toLowerCase(), password: f.password, displayName: f.displayName || undefined, invite: sessionStorage.getItem("nexus.invite") ?? undefined } });
      else {
        const r = await api("/auth/login", { body: { username: f.username, password: f.password, totp: f.totp || undefined } });
        if (r.needTotp) { setNeedTotp(true); setBusy(false); return; }
      }
      onDone();
    } catch (e: any) { setErr(e.message); }
    setBusy(false);
  };
  return (
    <div className="h-full flex items-center justify-center p-4" style={{ background: "radial-gradient(circle at 20% 20%, #3b2a8a, #1e1f22 60%), #1e1f22" }}>
      <form onSubmit={submit} className="bg-bg-2 rounded-lg p-8 w-full max-w-md shadow-2xl" style={{ background: "#313338" }}>
        <div className="flex flex-col items-center mb-6">
          <img src="/logo.svg" className="w-14 mb-3" />
          <h1 className="text-2xl font-bold text-fg-strong">{mode === "login" ? "Willkommen zurück!" : "Account erstellen"}</h1>
          <p className="text-fg-muted text-sm">{mode === "login" ? "Schön, dich wiederzusehen." : "Dein Workspace für Chat, Calls, Daten und Claude."}</p>
        </div>
        <Input label="Benutzername" value={f.username} onChange={set("username")} autoFocus required />
        {mode === "register" && <Input label="Anzeigename" value={f.displayName} onChange={set("displayName")} />}
        <Input label="Passwort" type="password" value={f.password} onChange={set("password")} required minLength={8} />
        {needTotp && <Input label="2FA-Code" value={f.totp} onChange={set("totp")} autoFocus inputMode="numeric" />}
        {err && <div className="text-danger text-sm mb-3">{err}</div>}
        <Btn className="w-full py-2.5" disabled={busy}>{mode === "login" ? "Anmelden" : "Weiter"}</Btn>
        <div className="text-sm mt-3 text-fg-muted">
          {mode === "login" ? <>Brauchst du einen Account? <a className="text-[#00a8fc] cursor-pointer" onClick={() => setMode("register")}>Registrieren</a></>
            : <a className="text-[#00a8fc] cursor-pointer" onClick={() => setMode("login")}>Du hast schon einen Account?</a>}
        </div>
      </form>
    </div>
  );
}
