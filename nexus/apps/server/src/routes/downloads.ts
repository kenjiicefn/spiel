import type { FastifyInstance } from "fastify";
import fs from "node:fs";
import path from "node:path";
import { config } from "../lib/config.js";

/** Desktop-Installer direkt vom eigenen Server ausliefern (Ordner DATA_DIR/downloads). */
const platformOf = (n: string) =>
  /\.(exe|msi)$/i.test(n) ? "windows" : /\.(dmg|pkg)$/i.test(n) || /mac/i.test(n) && /\.zip$/i.test(n) ? "mac" : /\.(AppImage|deb|rpm|snap)$/i.test(n) ? "linux" : null;

export function listDownloads() {
  if (!fs.existsSync(config.downloadsDir)) return [];
  return fs.readdirSync(config.downloadsDir)
    .filter((n) => !n.startsWith(".") && platformOf(n))
    .map((n) => { const st = fs.statSync(path.join(config.downloadsDir, n)); return { name: n, platform: platformOf(n)!, size: st.size, updatedAt: st.mtime.toISOString(), url: `/downloads/${encodeURIComponent(n)}` }; })
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export default async function downloadRoutes(app: FastifyInstance) {
  app.get("/api/downloads", async () => ({ files: listDownloads(), releaseUrl: config.desktopReleaseUrl || null }));
  app.get<{ Params: { name: string } }>("/downloads/:name", async (req, reply) => {
    const name = path.basename(req.params.name);
    const file = path.join(config.downloadsDir, name);
    if (!platformOf(name) || !fs.existsSync(file)) return reply.code(404).send({ error: "Nicht gefunden" });
    const st = fs.statSync(file);
    reply.header("content-type", "application/octet-stream").header("content-length", st.size)
      .header("content-disposition", `attachment; filename="${name.replace(/"/g, "")}"`);
    return reply.send(fs.createReadStream(file));
  });
}
