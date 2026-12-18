import { getLocale, getLang } from "./i18n";
import { io, type Socket } from "socket.io-client";

/** Base URL: empty in the browser (same origin); set by the desktop app via localStorage. */
export const BASE = (window as any).nexusDesktop?.serverUrl ?? localStorage.getItem("nexus.server") ?? "";

export class ApiError extends Error { constructor(public status: number, message: string, public data?: any) { super(message); } }

export async function api<T = any>(path: string, opts: { method?: string; body?: unknown } = {}): Promise<T> {
  const res = await fetch(BASE + "/api" + path, {
    method: opts.method ?? (opts.body !== undefined ? "POST" : "GET"),
    credentials: "include",
    headers: { "Accept-Language": getLang(), ...(opts.body !== undefined ? { "Content-Type": "application/json" } : {}) },
    body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, data.error ?? res.statusText, data);
  return data as T;
}

export const fileUrl = (id: string, name?: string) => `${BASE}/api/files/${id}${name ? "/" + encodeURIComponent(name) : ""}`;

let socket: Socket | null = null;
export function getSocket(): Socket {
  if (!socket) socket = io(BASE || undefined, { withCredentials: true, transports: ["websocket", "polling"] });
  return socket;
}
export function closeSocket() { socket?.disconnect(); socket = null; }

export const fmtBytes = (n: number) => {
  if (n < 1024) return `${n} B`;
  const u = ["KB", "MB", "GB", "TB"]; let i = -1;
  do { n /= 1024; i++; } while (n >= 1024 && i < u.length - 1);
  return `${n.toFixed(n < 10 ? 1 : 0)} ${u[i]}`;
};

export const fmtTime = (d: string | Date) => {
  const date = new Date(d), now = new Date();
  const t = date.toLocaleTimeString(getLocale(), { hour: "2-digit", minute: "2-digit" });
  if (date.toDateString() === now.toDateString()) return `Heute um ${t}`;
  const y = new Date(now); y.setDate(now.getDate() - 1);
  if (date.toDateString() === y.toDateString()) return `Gestern um ${t}`;
  return `${date.toLocaleDateString(getLocale())} ${t}`;
};
