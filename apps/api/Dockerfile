# Configuration API image. Build context: the repo root (see docker-compose.yml).
# The API runs its TypeScript source directly on Node's native type stripping (D11), so
# there's no compile step: install production deps, copy the sources, run.
FROM node:26-alpine AS build
# corepack isn't bundled with Node 25+, so pnpm comes from npm, pinned like package.json.
RUN npm install -g pnpm@12.21.0
WORKDIR /repo
# Manifests first, so the dependency layer is cached until they change.
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
COPY packages/config-schema/package.json packages/config-schema/
RUN pnpm install --frozen-lockfile --prod --filter "@configurable-map/api..."
COPY tsconfig.base.json ./
COPY packages/config-schema packages/config-schema
COPY apps/api apps/api

FROM node:26-alpine
ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    API_PORT=3000
COPY --from=build --chown=node:node /repo /repo
USER node
WORKDIR /repo/apps/api
EXPOSE 3000
HEALTHCHECK --interval=5s --timeout=3s --start-period=10s --retries=10 \
  CMD node -e "fetch('http://127.0.0.1:3000/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "src/server.ts"]
