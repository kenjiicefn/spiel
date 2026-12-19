import path from "node:path";

const env = process.env;

export const config = {
  port: Number(env.PORT ?? 3000),
  host: env.HOST ?? "0.0.0.0",
  databaseUrl: env.DATABASE_URL ?? "postgres://nexus:nexus@localhost:5432/nexus",
  dataDir: path.resolve(env.DATA_DIR ?? "./data"),
  maxUploadBytes: Number(env.MAX_UPLOAD_BYTES ?? 50 * 1024 ** 3),
  chunkBytes: Number(env.UPLOAD_CHUNK_BYTES ?? 64 * 1024 ** 2),
  maxMessageLength: 4000,
  secretKey: env.SECRET_KEY ?? "dev-secret-change-me-dev-secret-change-me",
  publicUrl: env.PUBLIC_URL ?? "http://localhost:3000",
  livekit: {
    url: env.LIVEKIT_URL ?? "ws://localhost:7880",
    apiKey: env.LIVEKIT_API_KEY ?? "devkey",
    apiSecret: env.LIVEKIT_API_SECRET ?? "secret-secret-secret-secret-secret",
  },
  anthropicApiKey: env.ANTHROPIC_API_KEY ?? "",
  claudeModel: env.CLAUDE_MODEL ?? "claude-opus-5-5",
  registrationOpen: (env.REGISTRATION ?? "open") === "open",
  webDist: path.resolve(env.WEB_DIST ?? "../web/dist"),
  downloadsDir: path.resolve(env.DOWNLOADS_DIR ?? path.join(env.DATA_DIR ?? "./data", "downloads")),
  desktopReleaseUrl: env.DESKTOP_RELEASE_URL ?? "",
  secureCookies: env.PUBLIC_URL?.startsWith("https://") ?? false,
};
