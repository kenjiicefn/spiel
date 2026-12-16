// Einstiegspunkte: früh (Service Worker, Installations-Hinweis) und nach der Anmeldung (Echtzeit, Push-Klicks).
import { t } from "../i18n";
import { toast } from "../components/ui";

let early = false;
export async function earlyInstall() {
  if (early) return; early = true;
  const pwa = await import("./pwa");
  pwa.captureInstallPrompt();
  pwa.registerServiceWorker((apply) => toast(t("notificationsinstall.eine_neue_version_von_nexus"), { kind: "info", duration: 15000, action: { label: t("chatCodePanel.neu_laden"), onClick: apply } }));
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
  // Nexus wurde über eine Systemmeldung geöffnet: #nx-notification=<id> (beim Laden festgehalten, da select() den Hash überschreibt)
  const { takeColdNotification } = await import("../deeplink");
  const coldId = takeColdNotification();
  if (coldId) { if (/nx-notification=/.test(location.hash)) history.replaceState(null, "", location.pathname + location.search); setTimeout(() => void store.openById(coldId), 400); }
  // Besteht auf diesem Gerät ein Push-Abo, wird es mit dem Server abgeglichen (neuer Schlüssel, Konto-Wechsel)
  pwa.syncPush().catch(() => {});
}
