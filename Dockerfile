# Viddelfarven: static SvelteKit site served by nginx (deployed with Dokploy, see docs/deploy.md).
#
#   docker build -t viddelfarven .
#   docker run --rm -p 8080:80 viddelfarven      → http://localhost:8080
#
# The land-use tiles (static/tiles, ~95 MB) come from the repo; CI rebuilds and commits them
# daily, so every push to main (auto-deploy) ships fresh tiles.

# --- 1. Build -------------------------------------------------------------------------
FROM node:22-alpine AS build
WORKDIR /app

COPY package.json package-lock.json ./
# postinstall runs `svelte-kit sync`, which needs the config files
COPY svelte.config.js vite.config.js ./
RUN npm ci --no-audit --no-fund

COPY . .
# Served from the domain root; set BASE_PATH (e.g. /viddelfarven) for a sub-path deploy.
ARG BASE_PATH=""
ENV BASE_PATH=$BASE_PATH
RUN npm run build

# --- 2. Serve -------------------------------------------------------------------------
FROM nginx:1.27-alpine
COPY docker/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/build /usr/share/nginx/html
EXPOSE 80
HEALTHCHECK --interval=30s --timeout=3s CMD wget -q -O /dev/null http://127.0.0.1/ || exit 1
