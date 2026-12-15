// Einstiegspunkte: früh (Service Worker, Installations-Hinweis) und nach der Anmeldung (Echtzeit, Push-Klicks).
import { toast } from "../components/ui";

let early = false;
export async function earlyInstall() {
  if (early) return; early = true;
  const pwa = await import("./pwa");
  pwa.captureInstallPrompt();
  pwa.registerServiceWorker((apply) => toast("Eine neue Version von Nexus ist bereit.", { kind: "info", duration: 15000, action: { label: "Neu laden", onClick: apply } }));
}

let wired = false;
export async function installNotifications() {
  const [store, pwa] = await Promise.all([import("./store"), import("./pwa")]);
  store.installNotificationRealtime();
  if (wired) return; wired = true;
  // Klick auf eine Systemmeldung, während Nexus schon offen ist
  navigator.serviceWorker?.addEventListener("message", (e) => {
    if (e.data?.type === "open-notification") void store.openById(e.data.id);
    else if (e.data?.type === "push") void store.refreshCount();
  });
  // Nexus wurde über eine Systemmeldung geöffnet: #nx-notification=<id>
  const m = location.hash.match(/nx-notification=([\w-]+)/);
  if (m) { history.replaceState(null, "", location.pathname + location.search); setTimeout(() => void store.openById(m[1]), 400); }
  // Besteht auf diesem Gerät ein Push-Abo, wird es mit dem Server abgeglichen (neuer Schlüssel, Konto-Wechsel)
  pwa.syncPush().catch(() => {});
}
