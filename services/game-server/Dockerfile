# Contexto: a raiz do projeto, porque o servidor usa packages/games-core.
FROM node:22-bookworm-slim AS dependencies
WORKDIR /app/services/game-server
COPY services/game-server/package.json services/game-server/package-lock.json ./
RUN npm ci --omit=dev --no-fund --no-audit

FROM node:22-bookworm-slim
ENV NODE_ENV=production
WORKDIR /app/services/game-server
COPY packages/games-core /app/packages/games-core
COPY services/game-server/package.json ./
COPY services/game-server/src ./src
COPY --from=dependencies /app/services/game-server/node_modules ./node_modules
USER node
EXPOSE 8090 8091
HEALTHCHECK --interval=10s --timeout=3s --start-period=10s --retries=3 CMD ["node", "-e", "fetch('http://127.0.0.1:8091/health/live').then(r => process.exit(r.ok ? 0 : 1), () => process.exit(1))"]
CMD ["node", "src/main.ts"]
