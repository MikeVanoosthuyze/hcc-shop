# syntax=docker/dockerfile:1
#
# Production image (Azure Container Apps, or any container host).
#
# Build (NEXT_PUBLIC_* values are public and inlined into the build):
#   docker build \
#     --build-arg NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_... \
#     --build-arg NEXT_PUBLIC_PHOTOS_BASE_URL=https://<ref>.supabase.co/storage/v1/object/public/photos \
#     -t hcc-shop .
#
# Run (secrets are runtime environment variables, never baked into the image):
#   docker run -p 3000:3000 -e DATABASE_URL=... -e STRIPE_SECRET_KEY=... \
#     -e STRIPE_WEBHOOK_SECRET=... -e CRON_SECRET=... -e ADMIN_PASSWORD=... hcc-shop

ARG NODE_VERSION=22

FROM node:${NODE_VERSION}-bookworm-slim AS base
ENV PNPM_HOME=/pnpm \
    PATH=/pnpm:$PATH \
    NEXT_TELEMETRY_DISABLED=1
RUN corepack enable && corepack prepare pnpm@10.33.3 --activate
WORKDIR /app

# --- Dependencies: cached until package.json or the lockfile changes
FROM base AS deps
COPY package.json pnpm-lock.yaml ./
RUN --mount=type=cache,id=pnpm-store,target=/pnpm/store \
    pnpm install --frozen-lockfile

# --- Build
FROM base AS build
ARG NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY
ARG NEXT_PUBLIC_PHOTOS_BASE_URL
# Both are inlined at build time; without them the shop cannot take payments
# or the site shows no photos (they are not in git)
RUN if [ -z "$NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY" ] || [ -z "$NEXT_PUBLIC_PHOTOS_BASE_URL" ]; then \
      echo "Build args NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY and NEXT_PUBLIC_PHOTOS_BASE_URL are required" >&2; \
      exit 1; \
    fi
ENV NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=$NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY \
    NEXT_PUBLIC_PHOTOS_BASE_URL=$NEXT_PUBLIC_PHOTOS_BASE_URL
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN pnpm build

# --- Runtime: only the standalone server, static assets and public files
FROM node:${NODE_VERSION}-bookworm-slim AS runner
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    HOSTNAME=0.0.0.0
COPY --from=build --chown=node:node /app/.next/standalone ./
COPY --from=build --chown=node:node /app/.next/static ./.next/static
COPY --from=build --chown=node:node /app/public ./public
USER node
EXPOSE 3000
CMD ["node", "server.js"]
