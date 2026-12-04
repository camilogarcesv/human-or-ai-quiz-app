# Human or AI? — one container, one port (HTTP + WebSocket).
#   docker build -t human-or-ai .
#   docker run --rm -p 3000:3000 -e HOST_PASSWORD=change-me human-or-ai

# ---- build: install everything, compile client + server, then drop dev dependencies
FROM node:22.23.5-slim AS build
WORKDIR /app
COPY package.json package-lock.json .npmrc ./
RUN npm ci --include=dev
COPY . .
RUN npm run check-content && npm run build && npm prune --omit=dev

# ---- runtime: only what the server needs, running as the unprivileged "node" user
FROM node:22.23.5-slim
ENV NODE_ENV=production \
    PORT=3000
WORKDIR /app
COPY --from=build --chown=node:node /app/package.json ./
COPY --from=build --chown=node:node /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/dist ./dist
COPY --from=build --chown=node:node /app/content ./content
RUN mkdir results && chown node:node results
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s \
  CMD ["node", "-e", "fetch(`http://localhost:${process.env.PORT}/health`).then((r) => process.exit(r.ok ? 0 : 1), () => process.exit(1))"]
# Run node directly (not npm) so SIGTERM reaches the server's graceful shutdown.
CMD ["node", "dist/node/server/index.js"]
