import type { FastifyInstance } from "fastify";
import { AccessToken, RoomServiceClient, TrackSource, TrackType } from "livekit-server-sdk";
import { z } from "zod";
import { sql } from "../lib/db.js";
import { requireUser } from "../lib/auth.js";
import { P, has } from "../lib/perms.js";
import { requireChannelPerm, channelPerms, forbid, bad, audit } from "../lib/access.js";
import { VOICE_TYPES, joinGrant, canModerateVoice, canManageStage, canModerateTarget, voiceRole } from "../lib/voicePerms.js";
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
    if (!VOICE_TYPES.includes(channel.type)) throw bad("Kein Sprachkanal");
    const [u] = await sql`SELECT display_name, avatar_url FROM users WHERE id = ${uid}`;
    const grant = joinGrant(perms, channel.type);
    const at = new AccessToken(config.livekit.apiKey, config.livekit.apiSecret, {
      identity: uid, name: u.display_name, metadata: JSON.stringify({ avatar: u.avatar_url }), ttl: "12h",
    });
    at.addGrant({
      room: cid, roomJoin: true, canSubscribe: true, canPublishData: true,
      canPublish: grant.canPublish, canUpdateOwnMetadata: true,
    });
    // Audio-Bitrate: Kanal-Einstellung vor Server-Einstellung (Boost-Vorteil, bis 384 kbps)
    const [g] = channel.guild_id ? await sql`SELECT audio_bitrate FROM guilds WHERE id = ${channel.guild_id}` : [];
    const audioBitrate = Number(channel.data?.bitrate) || g?.audio_bitrate || 128000;
    return { token: await at.toJwt(), url: livekitUrlFor(req), canStream: has(perms, P.STREAM), audioBitrate, canSpeak: grant.canPublish, canModerate: grant.canModerate, canManageStage: grant.canManageStage, channelType: channel.type };
  });

  const rooms = () => new RoomServiceClient(config.livekit.url.replace(/^ws/, "http"), config.livekit.apiKey, config.livekit.apiSecret);
  const body = z.object({ userId: z.string().min(1).max(64), muted: z.boolean().optional(), speaker: z.boolean().optional() });

  /** Prüft Rechte des Handelnden und Schutz des Ziels (Besitzer/Administratoren). */
  async function authorize(req: any, need: "moderate" | "stage") {
    const uid = await requireUser(req);
    const { cid } = req.params as any;
    const { userId } = body.parse(req.body);
    const { perms, channel } = await requireChannelPerm(uid, cid, P.CONNECT);
    if (!VOICE_TYPES.includes(channel.type)) throw bad("Kein Sprachkanal");
    const self = userId === uid;
    if (need === "moderate" && !self && !canModerateVoice(perms, channel.type)) throw forbid("Dir fehlt das Recht „Mitglieder moderieren“");
    if (need === "stage" && !self && !canManageStage(perms, channel.type)) throw forbid("Nur Moderatoren verwalten die Bühne");
    if (need === "stage" && self && channel.type !== "stage") throw bad("Keine Bühne");
    if (!self && channel.guild_id) {
      const [g] = await sql`SELECT owner_id FROM guilds WHERE id = ${channel.guild_id}`;
      const target = await channelPerms(userId, cid).catch(() => null);
      if (!target) throw bad("Nutzer ist kein Mitglied");
      if (!canModerateTarget(perms, target.perms, g?.owner_id === userId, g?.owner_id === uid)) throw forbid("Dieses Mitglied ist geschützt");
    }
    return { uid, cid, userId, channel, self, data: body.parse(req.body) };
  }

  /** Teilnehmerliste mit Rechten (Rolle, Sprechrecht, Bühnenstatus) für alle im Call. */
  app.get("/api/channels/:cid/voice/roster", async (req) => {
    const uid = await requireUser(req);
    const { cid } = req.params as any;
    const { channel } = await requireChannelPerm(uid, cid, P.CONNECT);
    if (!VOICE_TYPES.includes(channel.type)) throw bad("Kein Sprachkanal");
    const [g] = channel.guild_id ? await sql`SELECT owner_id FROM guilds WHERE id = ${channel.guild_id}` : [];
    const parts = await rooms().listParticipants(cid).catch(() => []);
    const out = [];
    for (const p of parts) {
      const t = await channelPerms(p.identity, cid).catch(() => null);
      if (!t) continue;
      out.push({ userId: p.identity, role: voiceRole(t.perms, g?.owner_id === p.identity, channel.type), canSpeakPerm: has(t.perms, P.SPEAK), onStage: !!p.permission?.canPublish });
    }
    return out;
  });

  /** Mikrofon eines Teilnehmers stummschalten (Moderatoren; man selbst immer). */
  app.post("/api/channels/:cid/voice/mute", async (req) => {
    const { uid, cid, userId, channel, data } = await authorize(req, "moderate");
    const muted = data.muted ?? true;
    // LiveKit erlaubt kein Fern-Einschalten fremder Mikrofone (Datenschutz): jeder schaltet sich selbst wieder ein.
    if (!muted) throw bad("Mikrofone schaltet nur der Teilnehmer selbst wieder ein");
    const lk = rooms();
    const p = await lk.getParticipant(cid, userId).catch(() => null);
    if (!p) throw bad("Teilnehmer ist nicht im Call");
    for (const t of p.tracks) if (t.source === TrackSource.MICROPHONE && t.type === TrackType.AUDIO) await lk.mutePublishedTrack(cid, userId, t.sid, muted);
    if (channel.guild_id && userId !== uid) audit(channel.guild_id, uid, muted ? "voice.mute" : "voice.unmute", userId, { channelId: cid }).catch(() => {});
    return { ok: true };
  });

  /** Teilnehmer aus dem Call werfen (Moderatoren). */
  app.post("/api/channels/:cid/voice/kick", async (req) => {
    const { uid, cid, userId, channel, self } = await authorize(req, "moderate");
    if (self) throw bad("Nutze „Verlassen“");
    await rooms().removeParticipant(cid, userId).catch(() => { throw bad("Teilnehmer ist nicht im Call"); });
    if (channel.guild_id) audit(channel.guild_id, uid, "voice.kick", userId, { channelId: cid }).catch(() => {});
    return { ok: true };
  });

  /** Bühne: Zuhörer zum Sprecher machen oder Sprecher zurück ins Publikum schicken. */
  app.post("/api/channels/:cid/voice/stage", async (req) => {
    const { cid, userId, data } = await authorize(req, "stage");
    const speaker = data.speaker ?? true;
    const target = await channelPerms(userId, cid);
    if (speaker && !has(target.perms, P.SPEAK)) throw bad("Dieses Mitglied darf nicht sprechen");
    const lk = rooms();
    const p = await lk.getParticipant(cid, userId).catch(() => null);
    if (!p) throw bad("Teilnehmer ist nicht im Call");
    await lk.updateParticipant(cid, userId, undefined, { canSubscribe: true, canPublish: speaker, canPublishData: true, canUpdateMetadata: true } as any);
    if (!speaker) for (const t of p.tracks) await lk.mutePublishedTrack(cid, userId, t.sid, true).catch(() => {});
    return { ok: true };
  });
}
