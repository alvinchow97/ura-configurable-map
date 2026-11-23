# Web app image: a production Vite build served by nginx, which also proxies /api and
# /docs to the API container. Build context: the repo root (see docker-compose.yml).
FROM node:26-alpine AS build
RUN npm install -g pnpm@12.21.0
WORKDIR /repo
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
COPY packages/config-schema/package.json packages/config-schema/
RUN pnpm install --frozen-lockfile --filter "@configurable-map/web..."
COPY tsconfig.base.json ./
COPY packages/config-schema packages/config-schema
COPY apps/web apps/web
# No VITE_API_BASE_URL: the app calls /api on its own origin, and nginx proxies it.
RUN pnpm --filter @configurable-map/web build

FROM nginx:1.29-alpine
COPY apps/web/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /repo/apps/web/dist /usr/share/nginx/html
HEALTHCHECK --interval=5s --timeout=3s --retries=10 CMD wget -q -O /dev/null http://127.0.0.1/ || exit 1
