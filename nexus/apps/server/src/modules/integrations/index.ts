import type { FastifyInstance } from "fastify";
import { connectorRoutes } from "./routes.js";
import { socialRoutes, startSocialReminders } from "./social.js";
import { publishRoutes, startPublisher } from "./socialPublish.js";
import { socialPlusRoutes } from "./socialPlus.js";
import { healthRoutes, startMaintenance } from "./health.js";

export async function routes(app: FastifyInstance) {
  await connectorRoutes(app);
  await healthRoutes(app);
  await socialRoutes(app);
  await publishRoutes(app);
  await socialPlusRoutes(app);
  startSocialReminders();
  startPublisher();
  startMaintenance();
}
export { tools } from "./tools.js";
export { getAccessToken } from "./connections.js";
