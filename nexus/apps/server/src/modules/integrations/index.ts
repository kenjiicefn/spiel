import type { FastifyInstance } from "fastify";
import { connectorRoutes } from "./routes.js";
import { socialRoutes, startSocialReminders } from "./social.js";

export async function routes(app: FastifyInstance) {
  await connectorRoutes(app);
  await socialRoutes(app);
  startSocialReminders();
}
export { tools } from "./tools.js";
export { getAccessToken } from "./connections.js";
