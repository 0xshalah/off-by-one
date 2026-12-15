# Off by One production image.
#
# Decision D9: one container, one public port, one SQLite volume.
#   Caddy :$PUBLIC_PORT --- /ws ---------> relay :$RELAY_PORT (internal)
#                        --- everything --> Next.js :$APP_PORT (internal)
#
# Port contract: the platform owns the public port (Railway/Render inject PORT,
# Fly/Northflank set PUBLIC_PORT) and start-all.mjs makes Caddy listen there.
# Next and the relay always get private ports, so no process races Caddy for
# the public one. Deliberately no PORT/PUBLIC_PORT default in this image: an
# unset platform falls back to 8080 inside start-all.mjs.
#
# The relay runs through `tsx` because src/server/relay.ts is TypeScript, so the
# runtime image keeps the node_modules produced by `npm ci`. Pruning devDeps
# would remove `tsx` and break the relay. If image size becomes a problem, add a
# prune step plus an explicit `npm install --omit=dev tsx@<version>` and
# re-test the relay before shipping it.

# ---------------------------------------------------------------------------
# 1. deps: install every dependency, including the native better-sqlite3 build
# ---------------------------------------------------------------------------
FROM node:22-bookworm-slim AS deps

WORKDIR /app

# better-sqlite3 ships prebuilt binaries for most platforms, but keep a
# toolchain so a source build still succeeds.
RUN apt-get update \
 && apt-get install -y --no-install-recommends python3 make g++ \
 && rm -rf /var/lib/apt/lists/*

COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

# ---------------------------------------------------------------------------
# 2. builder: compile the Next.js production bundle
# ---------------------------------------------------------------------------
FROM node:22-bookworm-slim AS builder

WORKDIR /app

ENV NEXT_TELEMETRY_DISABLED=1

COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build

# ---------------------------------------------------------------------------
# 3. caddy: source of the static Caddy 2.8 binary
# ---------------------------------------------------------------------------
FROM caddy:2.8-alpine AS caddy

# ---------------------------------------------------------------------------
# 4. runner: Node runtime, Caddy binary, built app, persistent /data volume
# ---------------------------------------------------------------------------
FROM node:22-bookworm-slim AS runner

WORKDIR /app

ENV NODE_ENV=production \
    APP_PORT=3000 \
    RELAY_PORT=8081 \
    DATABASE_PATH=/data/off-by-one.db \
    METRICS_PATH=/data/metrics.jsonl \
    NEXT_TELEMETRY_DISABLED=1

# ca-certificates are required for outbound TLS to Twilio, Gemini and OpenAI.
RUN apt-get update \
 && apt-get install -y --no-install-recommends ca-certificates \
 && rm -rf /var/lib/apt/lists/* \
 && mkdir -p /data

COPY --from=caddy /usr/bin/caddy /usr/bin/caddy

COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/.next ./.next
COPY --from=builder /app/public ./public
COPY --from=builder /app/package.json ./package.json
COPY --from=builder /app/next.config.ts ./next.config.ts
COPY --from=builder /app/tsconfig.json ./tsconfig.json
COPY --from=builder /app/src ./src
COPY --from=builder /app/scripts ./scripts
COPY Caddyfile ./Caddyfile

# The Fly volume is mounted root-owned at /data, so the container runs as root.
# A non-root user would need a chown-then-drop-privileges entrypoint; that is a
# post-submission hardening item.
EXPOSE 8080

# Probe through Caddy on the public port. The exec form avoids a shell, and the
# script derives the URL itself (PORT, else 8080), so the image never hardcodes
# a platform-specific port.
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
  CMD ["node", "scripts/healthcheck.mjs"]

CMD ["node", "scripts/start-all.mjs"]
