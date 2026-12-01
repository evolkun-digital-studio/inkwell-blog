# CI/CD and branches

| Branch        | What happens on push                                        | Server                        |
|---------------|-------------------------------------------------------------|-------------------------------|
| `production`  | checks → deploy                                             | live site                     |
| `development` | checks → deploy                                             | review / staging site         |
| anything else | checks only                                                 | —                             |
| pull requests into `development` / `production` | checks only (must pass to merge) | —          |

Checks = `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`. A deploy only starts if all of them pass.
The workflow is `.github/workflows/pipeline.yml`.

## Day-to-day flow

1. Branch off `development`: `git checkout development && git pull && git checkout -b feat/my-change`
2. Push and open a pull request into `development`. CI runs on the PR.
3. Merge → the development server updates automatically. Review it there.
4. When it is ready to go live, open a pull request `development → production` and merge → the live site updates.

## One-time setup

### 1. Create the branches

```bash
git checkout main && git pull
git checkout -b production && git push -u origin production
git checkout -b development && git push -u origin development
```

Then in GitHub → Settings → General, set the default branch to `development`.

### 2. Prepare each server (once per server)

```bash
# Node 20 + PM2
npm i -g pm2
git clone https://github.com/evolkun-digital-studio/inkwell-blog.git /var/www/inkwell   # e.g. /var/www/inkwell-dev for development
cd /var/www/inkwell
cp .env.example .env    # fill in real values (MongoDB, keys, PORT); .env stays on the server, never in git
npm ci && npm run build
pm2 start npm --name inkwell -- start && pm2 save && pm2 startup
```

The server needs read access to the repository (a deploy key under GitHub → Settings → Deploy keys, or an HTTPS token).
Run the development site on a different port / database than production.

### 3. Create GitHub environments

GitHub → Settings → Environments → create **`production`** and **`development`** (names must match the branches).

For each environment add:

| Type      | Name              | Example                                   |
|-----------|-------------------|-------------------------------------------|
| Secret    | `SSH_HOST`        | `203.0.113.10`                            |
| Secret    | `SSH_USER`        | `deploy`                                  |
| Secret    | `SSH_PRIVATE_KEY` | private key whose public key is in the server's `~/.ssh/authorized_keys` |
| Secret    | `SSH_PORT`        | `22` (optional)                           |
| Variable  | `APP_DIR`         | `/var/www/inkwell`                        |
| Variable  | `PM2_NAME`        | `inkwell` (e.g. `inkwell-dev` for development) |
| Variable  | `SITE_URL`        | `https://playsphereworld.com` (optional, enables the health check) |

On `production`, also enable **Required reviewers** so each live deploy waits for approval, and restrict
**Deployment branches** to `production`.

### 4. Protect the branches

GitHub → Settings → Branches → add rules for `production` and `development`:

- Require a pull request before merging (1 approval for `production`)
- Require status checks to pass → select **Lint, typecheck, test, build**
- Block force pushes
