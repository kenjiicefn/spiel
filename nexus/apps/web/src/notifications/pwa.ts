// PWA: Service Worker, Update-Hinweis, Installierbarkeit und Web-Push-Abos pro Gerät.
import { t } from "../i18n";
import { api } from "../api";

export type PushSupport = { ok: true } | { ok: false; reason: string; hint?: string };

const isStandalone = () => window.matchMedia?.("(display-mode: standalone)").matches || (navigator as any).standalone === true;
const isIos = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

/** Kann dieses Gerät Web-Push nutzen? Ehrliche Begründung, wenn nicht. */
export function pushSupport(): PushSupport {
  if ((window as any).nexusDesktop) return { ok: false, reason: t("notificationspwa.in_der_desktop_app_erscheinen") };
  if (!window.isSecureContext) {
    return { ok: false, reason: t("notificationspwa.web_push_braucht_eine_verschluesselte", { protocol: location.protocol, host: location.host }),
      hint: t("notificationspwa.im_lokalen_netzwerk_ohne_https") };
  }
  if (!("serviceWorker" in navigator)) return { ok: false, reason: t("notificationspwa.dein_browser_unterstuetzt_keine_service") };
  if (!("PushManager" in window) || !("Notification" in window)) {
    if (isIos() && !isStandalone()) return { ok: false, reason: t("notificationspwa.auf_iphone_und_ipad_funktioniert"), hint: t("notificationspwa.tippe_in_safari_auf_teilen_2") };
    return { ok: false, reason: t("notificationspwa.dieser_browser_unterstuetzt_kein_web") };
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
  ? t("notificationspwa.tippe_in_safari_auf_teilen")
  : t("notificationspwa.oeffne_das_browser_menue_und");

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
  const os = /Windows/.test(ua) ? "Windows" : /Android/.test(ua) ? "Android" : /iPhone|iPad/.test(ua) ? "iOS" : /Mac OS X/.test(ua) ? "macOS" : /Linux/.test(ua) ? "Linux" : t("calendarPlusDialogs.geraet");
  const br = /Edg\//.test(ua) ? "Edge" : /Firefox\//.test(ua) ? "Firefox" : /Chrome\//.test(ua) ? "Chrome" : /Safari\//.test(ua) ? "Safari" : "Browser";
  return `${br} auf ${os}${isStandalone() ? " (App)" : ""}`;
};

/** Muss aus einem Klick heraus aufgerufen werden (Berechtigungsabfrage). Wirft mit deutscher Meldung. */
export async function enablePush(): Promise<void> {
  const s = pushSupport();
  if (!s.ok) throw new Error(s.reason);
  const perm = Notification.permission === "granted" ? "granted" : await Notification.requestPermission();
  if (perm !== "granted") throw new Error(perm === "denied" ? t("notificationspwa.benachrichtigungen_sind_im_browser_blockiert") : t("notificationspwa.du_hast_die_erlaubnis_nicht"));
  const r = await getRegistration() ?? await navigator.serviceWorker.ready;
  const { publicKey } = await api<{ publicKey: string }>("/notifications/push/key");
  let sub = await r.pushManager.getSubscription();
  if (sub) {
    // Abo gehört evtl. zu einem alten Server-Schlüssel → erneuern
    const cur = sub.options?.applicationServerKey ? btoa(String.fromCharCode(...new Uint8Array(sub.options.applicationServerKey))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "") : "";
    if (cur && cur !== publicKey) { await sub.unsubscribe(); sub = null; }
  }
  try { sub ??= await r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlB64ToBytes(publicKey) }); }
  catch (e: any) { throw new Error(t("notificationspwa.der_push_dienst_deines_browsers", { v: e?.name ?? t("designsounds.fehler") })); }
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
