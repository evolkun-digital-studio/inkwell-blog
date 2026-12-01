# PlaySphereWorld production deployment

The GitHub workflow builds on Rocky Linux 8 (x86_64, glibc 2.28), produces a checksummed Next.js
standalone artifact, validates it internally on port 3021, then activates it through systemd on
port 3020. It never runs migrations or seed commands.

## GitHub configuration

Create a protected GitHub Environment named `production`. Restrict it to the `production` branch
and add required reviewers. Configure these environment secrets:

- `SSH_PRIVATE_KEY`: private deployment key for user `play`.
- `SSH_KNOWN_HOSTS`: verified host-key line for `[103.139.59.226]:35610`.

Configure these environment variables:

| Name | Value |
|---|---|
| `SSH_HOST` | `103.139.59.226` |
| `SSH_PORT` | `35610` |
| `SSH_USER` | `play` |
| `APP_DIR` | `/home/play/apps/playsphereworld` |
| `SITE_URL` | `https://playsphereworld.com` |
| `PUBLIC_HTTPS_CHECK` | `true` (SSL is verified for the root and `www` domains) |

Obtain the host-key line from a trusted workstation, then compare its fingerprint with the value
shown from the server console before storing it:

```bash
ssh-keyscan -p 35610 -t ed25519 103.139.59.226 > playsphereworld-known-hosts
ssh-keygen -lf playsphereworld-known-hosts
# On the server console, compare against:
ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub
```

Do not accept an unverified scan result merely because it came from the target IP.

## One-time WHM/root setup

Node is already installed. Do not reinstall it. Transfer the contents of the repository `deploy/`
directory to `/root/playsphereworld-deploy/`, then run:

```bash
set -euo pipefail

id play
/opt/playsphereworld-runtime/node-v24.23.0-linux-x64/bin/node --version
/opt/playsphereworld-runtime/node-v24.23.0-linux-x64/bin/npm --version

install -d -o play -g play -m 0750 \
  /home/play/apps/playsphereworld \
  /home/play/apps/playsphereworld/incoming \
  /home/play/apps/playsphereworld/releases \
  /home/play/apps/playsphereworld/shared \
  /home/play/apps/playsphereworld/shared/bin \
  /home/play/apps/playsphereworld/shared/logs

test -f /home/play/apps/playsphereworld/shared/production.env
chown play:play /home/play/apps/playsphereworld/shared/production.env
chmod 0600 /home/play/apps/playsphereworld/shared/production.env

install -d -o play -g play -m 0750 \
  /home/play/apps/playsphereworld/shared/data \
  /home/play/apps/playsphereworld/shared/data/uploads

install -o root -g root -m 0644 \
  /root/playsphereworld-deploy/playsphereworld-nextjs.service \
  /etc/systemd/system/playsphereworld-nextjs.service
install -o root -g root -m 0644 \
  /root/playsphereworld-deploy/playsphereworld-publish.service \
  /etc/systemd/system/playsphereworld-publish.service
install -o root -g root -m 0644 \
  /root/playsphereworld-deploy/playsphereworld-publish.timer \
  /etc/systemd/system/playsphereworld-publish.timer

cat >/etc/sudoers.d/playsphereworld-deploy <<'EOF'
play ALL=(root) NOPASSWD: /usr/bin/systemctl restart playsphereworld-nextjs.service
play ALL=(root) NOPASSWD: /usr/bin/systemctl stop playsphereworld-nextjs.service
EOF
chmod 0440 /etc/sudoers.d/playsphereworld-deploy
visudo -cf /etc/sudoers.d/playsphereworld-deploy

systemctl daemon-reload
systemctl enable playsphereworld-nextjs.service
systemctl enable playsphereworld-publish.timer
```

The existing `/home/play/apps/playsphereworld/shared/production.env` is authoritative and must not
be overwritten. It uses database `inkwell`, filesystem storage at
`/home/play/apps/playsphereworld/shared/data/uploads`, `ENABLE_HSTS=false`, and
`TRUST_PROXY=false`. Do not put migration credentials in this file. The initial service is enabled
but should not be started before the first artifact exists.

Verify or update the non-SSL Apache userdata include:

```bash
install -d -m 0755 /etc/apache2/conf.d/userdata/std/2_4/play/playsphereworld.com
install -o root -g root -m 0644 \
  /root/playsphereworld-deploy/apache-reverse-proxy.conf \
  /etc/apache2/conf.d/userdata/std/2_4/play/playsphereworld.com/playsphereworld-proxy.conf

/usr/local/cpanel/scripts/rebuildhttpdconf
/usr/sbin/httpd -t
/usr/local/cpanel/scripts/restartsrv_httpd
```

SSL is already installed and verified for both `playsphereworld.com` and
`www.playsphereworld.com`. Verify or update the SSL userdata include:

```bash
install -d -m 0755 /etc/apache2/conf.d/userdata/ssl/2_4/play/playsphereworld.com
install -o root -g root -m 0644 \
  /root/playsphereworld-deploy/apache-reverse-proxy.conf \
  /etc/apache2/conf.d/userdata/ssl/2_4/play/playsphereworld.com/playsphereworld-proxy.conf

/usr/local/cpanel/scripts/rebuildhttpdconf
/usr/sbin/httpd -t
/usr/local/cpanel/scripts/restartsrv_httpd
curl --fail --show-error --silent https://playsphereworld.com/api/health/live
curl --fail --show-error --silent https://playsphereworld.com/api/health/ready
```

Keep `ENABLE_HSTS=false`. Set `PUBLIC_HTTPS_CHECK=true` in GitHub so the pipeline checks the already
verified certificate without disabling SSL verification. Keep `TRUST_PROXY=false` until Apache's
trusted-header replacement has been verified end-to-end.

## Release behavior

The server installer uses `flock` to prevent concurrent work, verifies the SHA256 checksum and
embedded commit, extracts to `releases/<sha>`, and rejects environment files. Activation starts the
candidate on `127.0.0.1:3021`, checks liveness and database readiness, stops the candidate, switches
the `current` symlink atomically, and restarts `playsphereworld-nextjs.service` on port 3020.

If production health fails, the script restores the previous symlink and restarts it. On a first
deployment with no previous release, it stops the failed service and removes the active symlink.
At most three release directories are retained.

After the first successful release, start scheduled publishing:

```bash
systemctl start playsphereworld-publish.timer
systemctl status playsphereworld-nextjs.service --no-pager
systemctl list-timers playsphereworld-publish.timer --no-pager
```

Manual rollback from WHM/root:

```bash
su -s /bin/bash - play -c '/home/play/apps/playsphereworld/shared/bin/rollback-release.sh'
```

## Activating the pipeline

1. Complete the WHM setup and verify the existing production `production.env` without overwriting it.
2. Add the verified GitHub secrets/variables and required reviewers.
3. Open a pull request from `ref/blogui` to `production` and require the verification job.
4. Approve and merge only after CI passes.
5. Approve the `production` environment deployment.
6. Verify internal candidate health and the separate public HTTPS checks for the root domain.

Manual deployment is available by selecting the `production` branch in **Actions → CI / Production
CD → Run workflow** and setting `deploy=true`. Dispatches from other branches never deploy.
