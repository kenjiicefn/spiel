import type { FastifyInstance } from "fastify";
import { AccessToken } from "livekit-server-sdk";
import { sql } from "../lib/db.js";
import { requireUser } from "../lib/auth.js";
import { P, has } from "../lib/perms.js";
import { requireChannelPerm, bad } from "../lib/access.js";
import { config } from "../lib/config.js";
import { registerLan, livekitUrlFor } from "../lib/lan.js";

export default async function voiceRoutes(app: FastifyInstance) {
  // LiveKit über denselben Origin (/livekit) und optionaler HTTPS-Zugang fürs Handy im WLAN
  registerLan(app);
  /** Issues a LiveKit token for a voice/stage channel or a DM call. */
  app.post("/api/channels/:cid/voice-token", async (req) => {
    const uid = await requireUser(req);
    const { cid } = req.params as any;
    const { perms, channel } = await requireChannelPerm(uid, cid, P.CONNECT);
    if (!["voice", "stage", "dm", "group_dm"].includes(channel.type)) throw bad("Kein Sprachkanal");
    const [u] = await sql`SELECT display_name, avatar_url FROM users WHERE id = ${uid}`;
    const stageSpeaker = channel.type !== "stage" || has(perms, P.MANAGE_CHANNELS) || has(perms, P.MODERATE_MEMBERS);
    const at = new AccessToken(config.livekit.apiKey, config.livekit.apiSecret, {
      identity: uid, name: u.display_name, metadata: JSON.stringify({ avatar: u.avatar_url }), ttl: "12h",
    });
    at.addGrant({
      room: cid, roomJoin: true, canSubscribe: true, canPublishData: true,
      canPublish: has(perms, P.SPEAK) && stageSpeaker,
    });
    // Audio-Bitrate: Kanal-Einstellung vor Server-Einstellung (Boost-Vorteil, bis 384 kbps)
    const [g] = channel.guild_id ? await sql`SELECT audio_bitrate FROM guilds WHERE id = ${channel.guild_id}` : [];
    const audioBitrate = Number(channel.data?.bitrate) || g?.audio_bitrate || 128000;
    return { token: await at.toJwt(), url: livekitUrlFor(req), canStream: has(perms, P.STREAM), audioBitrate };
  });
}
