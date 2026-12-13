ARG NODE_IMAGE=node:22-bookworm-slim
# ---- Build: Web-App bauen, Server-Abhängigkeiten installieren ----
FROM ${NODE_IMAGE} AS build
RUN corepack enable
WORKDIR /app
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/server/package.json apps/server/
COPY apps/web/package.json apps/web/
COPY apps/desktop/package.json apps/desktop/
COPY apps/bridge/package.json apps/bridge/
RUN pnpm install --frozen-lockfile --filter @nexus/server --filter @nexus/web
COPY apps/server apps/server
COPY apps/web apps/web
RUN pnpm --filter @nexus/web build \
 && pnpm --filter @nexus/server deploy --prod --legacy /out

# ---- Laufzeit ----
FROM ${NODE_IMAGE}
ENV NODE_ENV=production DATA_DIR=/data WEB_DIST=/app/web PORT=3000
WORKDIR /app/server
COPY --from=build /out ./
COPY --from=build /app/apps/web/dist /app/web
# Claude Code CLI für „Claude über mein Abo“ (abschaltbar: --build-arg CLAUDE_CODE=0)
ARG CLAUDE_CODE=1
RUN if [ "$CLAUDE_CODE" = "1" ]; then npm install -g @anthropic-ai/claude-code && npm cache clean --force; fi
RUN mkdir -p /data && chown -R node:node /data
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s CMD node -e "fetch('http://localhost:3000/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "--import", "tsx", "src/index.ts"]
