/** „Link zum Call“: /call/<kanal-id> öffnet nach dem Start den Kanal (ohne automatisch beizutreten). */
import { useStore } from "../store";

export function callLink(channelId: string) { return `${location.origin}/call/${channelId}`; }

const m = location.pathname.match(/^\/call\/([\w-]+)/);
if (m) {
  const id = m[1];
  sessionStorage.setItem("nexus.callLink", id);
  history.replaceState(null, "", "/");
}
function tryOpen(): boolean {
  const id = sessionStorage.getItem("nexus.callLink");
  if (!id) return true;
  const st = useStore.getState();
  if (!st.me) return false;
  const g = st.guilds.find((x) => x.channels.some((c) => c.id === id));
  if (g) { sessionStorage.removeItem("nexus.callLink"); st.select(g.id, id); return true; }
  if (st.dms.some((d) => d.id === id)) { sessionStorage.removeItem("nexus.callLink"); st.select(null, id); return true; }
  return false;
}
if (sessionStorage.getItem("nexus.callLink")) {
  const unsub = useStore.subscribe(() => { if (tryOpen()) unsub(); });
}
