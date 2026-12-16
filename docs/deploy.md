# Deploying with Dokploy

The app is a static site. The repo's `Dockerfile` builds it (`npm ci && npm run build`) and
serves `build/` with nginx (`docker/nginx.conf`); Dokploy's Traefik handles HTTPS.

Domain: **`viddelfarven.stadtpuzzeln.de`** (a wildcard A record already points to the Dokploy
server). The QR code on the back of every postcard points there, so keep it stable.

## One-time setup in Dokploy

1. **Project → Create Service → Application**, e.g. name `viddelfarven`.
2. **Provider: Git (SSH)**
   - Repository: `git@github.com:stadt-puzzeln/quartiersfarben-hh.git`, branch `main`
   - SSH key: the key prepared in Dokploy. Its public half must be a **deploy key** of the GitHub
     repo (Settings → Deploy keys, read-only is enough).
3. **Build type: Dockerfile**, Dockerfile path `Dockerfile`, build context `.` (repo root).
   No environment variables needed. (Optional build arg `BASE_PATH` only for a sub-path deploy.)
4. **Domains → Add domain**
   - Host `viddelfarven.stadtpuzzeln.de`, path `/`, **container port 80**
   - HTTPS on, certificate provider **Let's Encrypt**
5. **Deploy.** The first build takes a few minutes (npm install + build + ~95 MB of tiles).

## Deploying updates

**Current practice: Paul deploys by hand** (Dokploy → the application → Deploy). A push to
`main` does not go live by itself, and neither do the daily tile/district updates from CI.

Optional, if that should change: turn on **Auto Deploy** and add the application's **webhook URL** (shown in Dokploy under the
application's deployment settings) to GitHub: repo Settings → Webhooks → Add webhook, content type
`application/json`, "Just the push event". With a plain Git/SSH provider, Dokploy only hears about
pushes through this webhook.

With that, every push to `main` would redeploy, including the daily commit from the tile workflow
(`.github/workflows/build-tiles.yml`), so the live site would get fresh land-use data each day.

## Checking a deploy

```bash
curl -sI https://viddelfarven.stadtpuzzeln.de/ | grep -i cache-control        # no-cache
curl -sI https://viddelfarven.stadtpuzzeln.de/tiles/14/8657/5305.pbf          # application/x-protobuf, max-age=86400
uv run scripts/export_smoke.py --url https://viddelfarven.stadtpuzzeln.de/    # full export check
```

## Testing the container locally

```bash
docker build -t viddelfarven .
docker run --rm -p 8099:80 viddelfarven
uv run scripts/export_smoke.py --url http://localhost:8099/
```

## Before a public launch

- The background map loads tiles from `tile.openstreetmap.org`, whose usage policy doesn't
  cover production sites like this one: switch the provider first (see BACKLOG.md).
- The image is ~225 MB (nginx + build); old images pile up on the server, so prune them now and
  then (Dokploy: Settings → Cleanup).
