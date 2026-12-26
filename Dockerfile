# Stage 1: reproducible production bundle build
FROM node:22-bookworm-slim AS build

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
RUN npm run build

# Stage 2: minimal runtime with Tor daemon, non-root user
FROM node:22-bookworm-slim AS runtime

ENV NODE_ENV=production \
    PORT=10000 \
    TOR_PROXY=socks5h://127.0.0.1:9050

RUN apt-get update \
    && apt-get install -y --no-install-recommends tor ca-certificates \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force

COPY --from=build /app/dist ./dist
COPY server ./server
COPY scripts/docker-entrypoint.mjs ./scripts/docker-entrypoint.mjs

# Tor DataDirectory lives in a node-writable path; the app only listens on HTTP inside the container.
RUN mkdir -p /tmp/tor-data && chown -R node:node /app /tmp/tor-data

USER node

EXPOSE 10000

CMD ["node", "scripts/docker-entrypoint.mjs"]
