# Claude-Brücke: Claude Code (dein Abo) + Verbindung zu Nexus
ARG NODE_IMAGE=node:22-bookworm-slim
FROM ${NODE_IMAGE}
RUN npm install -g @anthropic-ai/claude-code@latest && npm cache clean --force
WORKDIR /app
COPY package.json ./
RUN npm install --omit=dev && npm cache clean --force
COPY bridge.mjs ./
USER node
ENV HOME=/home/node
CMD ["node", "bridge.mjs"]
