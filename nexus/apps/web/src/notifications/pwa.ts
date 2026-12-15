// PWA: Service Worker, Update-Hinweis, Installierbarkeit und Web-Push-Abos pro Gerät.
import { api } from "../api";

export type PushSupport = { ok: true } | { ok: false; reason: string; hint?: string };

const isStandalone = () => window.matchMedia?.("(display-mode: standalone)").matches || (navigator as any).standalone === true;
const isIos = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

/** Kann dieses Gerät Web-Push nutzen? Ehrliche Begründung, wenn nicht. */
export function pushSupport(): PushSupport {
  if ((window as any).nexusDesktop) return { ok: false, reason: "In der Desktop-App erscheinen Benachrichtigungen direkt – Push ist dort nicht nötig." };
  if (!window.isSecureContext) {
    return { ok: false, reason: `Web-Push braucht eine verschlüsselte Verbindung (HTTPS). Du nutzt Nexus gerade über ${location.protocol}//${location.host}.`,
      hint: "Im lokalen Netzwerk ohne HTTPS stellen Browser keine Push-Funktion bereit. Richte HTTPS für deinen Server ein (z. B. über deinen Reverse-Proxy) oder nutze die Desktop-App." };
  }
  if (!("serviceWorker" in navigator)) return { ok: false, reason: "Dein Browser unterstützt keine Service Worker und damit kein Web-Push." };
  if (!("PushManager" in window) || !("Notification" in window)) {
    if (isIos() && !isStandalone()) return { ok: false, reason: "Auf iPhone und iPad funktioniert Push nur, wenn Nexus als App auf dem Home-Bildschirm liegt (iOS 16.4 oder neuer).", hint: "Tippe in Safari auf Teilen → „Zum Home-Bildschirm“ und öffne Nexus von dort." };
    return { ok: false, reason: "Dieser Browser unterstützt kein Web-Push." };
  }
  return { ok: true };
}

export const permissionState = (): NotificationPermission | "unsupported" => ("Notification" in window ? Notification.permission : "unsupported");

// ---------------------------------------------------------------- Service Worker
let reg: ServiceWorkerRegistration | null = null;
let updateAsked = false;

export async function registerServiceWorker(onUpdate?: (apply: () => void) => void) {
  if (!("serviceWorker" in navigator) || !window.isSecureContext) return null;
  try {
    reg = await navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" });
    const watch = (w: ServiceWorker | null) => {
      if (!w) return;
      w.addEventListener("statechange", () => {
        if (w.state === "installed" && navigator.serviceWorker.controller && !updateAsked) {
          updateAsked = true;
          onUpdate?.(() => { navigator.serviceWorker.addEventListener("controllerchange", () => location.reload(), { once: true }); w.postMessage("SKIP_WAITING"); });
        }
      });
    };
    if (reg.waiting && navigator.serviceWorker.controller) watch(reg.waiting);
    reg.addEventListener("updatefound", () => watch(reg!.installing));
    setInterval(() => reg?.update().catch(() => {}), 60 * 60_000).unref?.();
    document.addEventListener("visibilitychange", () => { if (!document.hidden) reg?.update().catch(() => {}); });
    return reg;
  } catch { return null; }
}
export const getRegistration = async () => reg ?? (await navigator.serviceWorker?.getRegistration()) ?? null;

// ---------------------------------------------------------------- Installierbarkeit
let deferred: any = null;
const listeners = new Set<() => void>();
export function captureInstallPrompt() {
  window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); deferred = e; listeners.forEach((l) => l()); });
  window.addEventListener("appinstalled", () => { deferred = null; listeners.forEach((l) => l()); });
}
export const canPromptInstall = () => !!deferred;
export const isInstalled = isStandalone;
export const onInstallChange = (cb: () => void) => { listeners.add(cb); return () => { listeners.delete(cb); }; };
export async function promptInstall(): Promise<boolean> {
  if (!deferred) return false;
  deferred.prompt();
  const r = await deferred.userChoice.catch(() => null);
  deferred = null; listeners.forEach((l) => l());
  return r?.outcome === "accepted";
}
export const installHelp = () => isIos()
  ? "Tippe in Safari auf Teilen → „Zum Home-Bildschirm“."
  : "Öffne das Browser-Menü und wähle „App installieren“ bzw. „Nexus installieren“ (in Chrome und Edge auch das Symbol in der Adressleiste).";

// ---------------------------------------------------------------- Web-Push
const urlB64ToBytes = (s: string) => {
  const pad = "=".repeat((4 - (s.length % 4)) % 4);
  const raw = atob((s + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
};

export async function currentSubscription(): Promise<PushSubscription | null> {
  if (!pushSupport().ok) return null;
  const r = await getRegistration() ?? await navigator.serviceWorker.ready.catch(() => null);
  return (await r?.pushManager.getSubscription()) ?? null;
}

export const deviceLabel = () => {
  const ua = navigator.userAgent;
  const os = /Windows/.test(ua) ? "Windows" : /Android/.test(ua) ? "Android" : /iPhone|iPad/.test(ua) ? "iOS" : /Mac OS X/.test(ua) ? "macOS" : /Linux/.test(ua) ? "Linux" : "Gerät";
  const br = /Edg\//.test(ua) ? "Edge" : /Firefox\//.test(ua) ? "Firefox" : /Chrome\//.test(ua) ? "Chrome" : /Safari\//.test(ua) ? "Safari" : "Browser";
  return `${br} auf ${os}${isStandalone() ? " (App)" : ""}`;
};

/** Muss aus einem Klick heraus aufgerufen werden (Berechtigungsabfrage). Wirft mit deutscher Meldung. */
export async function enablePush(): Promise<void> {
  const s = pushSupport();
  if (!s.ok) throw new Error(s.reason);
  const perm = Notification.permission === "granted" ? "granted" : await Notification.requestPermission();
  if (perm !== "granted") throw new Error(perm === "denied" ? "Benachrichtigungen sind im Browser blockiert. Erlaube sie in den Website-Einstellungen." : "Du hast die Erlaubnis nicht erteilt.");
  const r = await getRegistration() ?? await navigator.serviceWorker.ready;
  const { publicKey } = await api<{ publicKey: string }>("/notifications/push/key");
  let sub = await r.pushManager.getSubscription();
  if (sub) {
    // Abo gehört evtl. zu einem alten Server-Schlüssel → erneuern
    const cur = sub.options?.applicationServerKey ? btoa(String.fromCharCode(...new Uint8Array(sub.options.applicationServerKey))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "") : "";
    if (cur && cur !== publicKey) { await sub.unsubscribe(); sub = null; }
  }
  try { sub ??= await r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlB64ToBytes(publicKey) }); }
  catch (e: any) { throw new Error(`Der Push-Dienst deines Browsers hat die Anmeldung abgelehnt (${e?.name ?? "Fehler"}). Manche Browser (z. B. Brave ohne Google-Dienste) bieten kein Push.`); }
  await api("/notifications/push/subscribe", { body: { subscription: sub.toJSON(), label: deviceLabel() } });
}

/** Beim App-Start: besteht auf diesem Gerät ein Abo, dem Server (erneut) melden – falls er es verloren hat, nach Konto-Wechsel oder Schlüsselwechsel. */
export async function syncPush(): Promise<void> {
  if (!pushSupport().ok || Notification.permission !== "granted") return;
  const sub = await currentSubscription();
  if (sub) await enablePush();
}

export async function disablePush(): Promise<void> {
  const sub = await currentSubscription();
  if (!sub) return;
  await api("/notifications/push/unsubscribe", { body: { endpoint: sub.endpoint } }).catch(() => {});
  await sub.unsubscribe().catch(() => {});
}
