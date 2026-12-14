# syntax=docker/dockerfile:1
# One image: the API server plus the built web app it serves. See docs/DEPLOYMENT.md.

# --- 1. Build the web app ---------------------------------------------------
FROM node:24-slim AS web
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY index.html tsconfig.json vite.config.ts ./
COPY public ./public
COPY src ./src
# VITE_PREVIEW_ROLE is intentionally NOT set: production builds never bypass sign-in.
RUN npm run build

# --- 2. Build the server ----------------------------------------------------
FROM node:24-slim AS server
WORKDIR /srv
COPY server/package.json server/package-lock.json ./
RUN npm ci
COPY server/tsconfig.json server/tsconfig.build.json ./
COPY server/src ./src
RUN npm run build && npm prune --omit=dev

# --- 3. Runtime -------------------------------------------------------------
FROM node:24-slim
ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=8787 \
    DATABASE_PATH=/data/elego.db \
    BACKUP_DIR=/data/backups \
    STATIC_DIR=/srv/web
WORKDIR /srv
COPY --from=server /srv/package.json ./package.json
COPY --from=server /srv/node_modules ./node_modules
COPY --from=server /srv/dist ./dist
COPY --from=web /app/dist ./web
# The entrypoint fixes /data ownership (hosts mount volumes as root) and then drops to the unprivileged
# "node" user, so the server never runs as root.
COPY docker-entrypoint.sh /usr/local/bin/docker-entrypoint.sh
RUN chmod 755 /usr/local/bin/docker-entrypoint.sh && mkdir -p /data && chown node:node /data
VOLUME /data
EXPOSE 8787
HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+process.env.PORT+'/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
# ALLOWED_ORIGINS is required (the server refuses to start without it).
ENTRYPOINT ["docker-entrypoint.sh"]
CMD ["node", "dist/index.js"]
