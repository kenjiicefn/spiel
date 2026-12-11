import { useEffect, type ReactNode } from "react";
import { X } from "lucide-react";
import { STATUS_COLOR, useStore } from "../store";
import { decoProps } from "../premium";

export function Avatar({ user, size = 40, status, onClick }: { user: any; size?: number; status?: string; onClick?: () => void }) {
  const name = user?.display_name ?? user?.name ?? "?";
  const d = decoProps(user?.avatar_decoration);
  const anim = d.className.startsWith("deco-anim");
  const inner = user?.avatar_url ? (
    <img src={user.avatar_url} alt="" className={`rounded-full object-cover w-full h-full ${anim ? "" : d.className}`} style={anim ? undefined : d.style} />
  ) : (
    <div className={`rounded-full w-full h-full flex items-center justify-center text-white font-semibold ${anim ? "" : d.className}`}
      style={{ background: user?.accent_color ?? "#5865f2", fontSize: size * 0.4, ...(anim ? {} : d.style) }}>
      {name.slice(0, 1).toUpperCase()}
    </div>
  );
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }} onClick={onClick}>
      {anim ? <div className={`w-full h-full rounded-full ${d.className}`}>{inner}</div> : inner}
      {status && (
        <span className="absolute rounded-full border-[3px] border-bg-1" style={{ background: STATUS_COLOR[status] ?? STATUS_COLOR.offline, width: size * 0.38, height: size * 0.38, right: -2, bottom: -2 }} />
      )}
    </div>
  );
}

export function Modal({ title, children, onClose, wide, footer }: { title?: ReactNode; children: ReactNode; onClose?: () => void; wide?: boolean; footer?: ReactNode }) {
  const close = onClose ?? (() => useStore.getState().openModal(""));
  useEffect(() => {
    const h = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [close]);
  return (
    <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4" onMouseDown={(e) => e.target === e.currentTarget && close()}>
      <div className={`bg-bg-2 rounded-lg shadow-2xl w-full ${wide ? "max-w-3xl" : "max-w-md"} max-h-[90vh] flex flex-col`} style={{ background: "var(--bg-1)" }}>
        {title && (
          <div className="flex items-center justify-between px-5 pt-5 pb-3">
            <h2 className="text-xl font-bold text-fg-strong">{title}</h2>
            <button onClick={close} className="text-fg-muted hover:text-fg"><X size={22} /></button>
          </div>
        )}
        <div className="px-5 pb-5 overflow-y-auto">{children}</div>
        {footer && <div className="px-5 py-3 bg-bg-0/40 rounded-b-lg flex justify-end gap-2">{footer}</div>}
      </div>
    </div>
  );
}

export const Btn = ({ children, kind = "primary", className = "", ...p }: any) => (
  <button
    {...p}
    className={`px-4 py-2 rounded text-sm font-medium transition disabled:opacity-50 ${
      kind === "primary" ? "bg-brand text-white hover:brightness-110" : kind === "danger" ? "bg-danger text-white hover:brightness-110" : kind === "ghost" ? "text-fg hover:underline" : "bg-bg-active text-fg hover:brightness-125"
    } ${className}`}
  >{children}</button>
);

export const Input = ({ label, className = "", ...p }: any) => (
  <label className="block mb-3">
    {label && <div className="text-xs font-bold uppercase text-fg-muted mb-1.5">{label}</div>}
    <input {...p} className={`w-full bg-bg-0 text-fg rounded px-3 py-2 outline-none focus:ring-2 ring-brand ${className}`} />
  </label>
);

export const Textarea = ({ label, ...p }: any) => (
  <label className="block mb-3">
    {label && <div className="text-xs font-bold uppercase text-fg-muted mb-1.5">{label}</div>}
    <textarea {...p} className="w-full bg-bg-0 text-fg rounded px-3 py-2 outline-none focus:ring-2 ring-brand resize-y" />
  </label>
);

export const Select = ({ label, children, ...p }: any) => (
  <label className="block mb-3">
    {label && <div className="text-xs font-bold uppercase text-fg-muted mb-1.5">{label}</div>}
    <select {...p} className="w-full bg-bg-0 text-fg rounded px-3 py-2 outline-none">{children}</select>
  </label>
);

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label?: string }) {
  return (
    <label className="flex items-center justify-between gap-3 py-2 cursor-pointer">
      <span>{label}</span>
      <span onClick={() => onChange(!checked)} className={`w-10 h-6 rounded-full relative transition ${checked ? "bg-ok" : "bg-fg-muted/50"}`}>
        <span className={`absolute top-1 w-4 h-4 rounded-full bg-white transition-all ${checked ? "left-5" : "left-1"}`} />
      </span>
    </label>
  );
}

export function useToast() {
  return (msg: string) => {
    const el = document.createElement("div");
    el.textContent = msg;
    el.className = "fixed bottom-6 left-1/2 -translate-x-1/2 z-[100] bg-bg-0 text-fg px-4 py-2 rounded shadow-xl";
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 3000);
  };
}
export const toast = (msg: string) => useToast()(msg);

export const EMOJI_QUICK = ["👍", "❤️", "😂", "😮", "😢", "🔥", "🎉", "✅", "👀", "🙏", "💯", "🚀", "😎", "🤔", "👏", "😍", "🥳", "💀", "⭐", "❌"];
