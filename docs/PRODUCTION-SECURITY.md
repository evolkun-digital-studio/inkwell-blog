# Production security and operations

## Release gates

Do not call a release production-ready until it has passed Linux CI, staging CSP review,
an isolated migration rehearsal, a rollback rehearsal, and deployment/infrastructure review.
The production build uses Next.js standalone output. Run `npm run build` followed by
`npm run standalone:prepare`, then start it with `node .next/standalone/server.js`. The prepare
step copies `.next/static` and `public` into their runtime locations and removes the `.env` files
that Next.js copies by default. Runtime secrets must be injected externally and must not be copied
into the artifact.

The migration CLI is intentionally not part of the standalone web artifact. Run it from the
same immutable source checkout with Node 24.23.0 and production dependencies before switching the
release. The authenticated `/api/internal/publish-due` endpoint is available to standalone
deployments; the TypeScript CLI is an operator convenience when the source checkout is present.

## Database changes

Application startup only connects and pings. It does not migrate, create indexes, seed, or
publish scheduled posts. Use a dedicated MongoDB account with schema/index privileges:

```bash
npm run db:migrate:status
npm run db:migrate:plan
MIGRATION_ALLOW_WRITE=true npm run db:migrate
```

All three commands require `MIGRATION_MONGODB_URI` and an exact database identity in
`MIGRATION_MONGODB_DB`/`MIGRATION_EXPECTED_DB`. Applying to `NODE_ENV=production` additionally
requires `MIGRATION_ALLOW_PRODUCTION=true`. Plan and status perform reads only. The versioned
runner uses a database-backed lease and records completed migration IDs. The initial migrations
are expand-only: legacy category/comment/user interaction fields and indexes are retained, so the
previous application can still read them. Destructive cleanup must be a later, separately
authorized contract migration after rollback is no longer required.

## Reverse proxy and client identity

The default is `TRUST_PROXY=false`; forwarded IP headers are ignored. For proxy mode, prevent
all direct network access to the Node port, set `TRUST_PROXY=true`, select exactly one supported
`TRUSTED_PROXY_HEADER`, and configure the trusted proxy to overwrite (not append to) that header.
TLS must terminate at the verified proxy. Set `ENABLE_HSTS=true` only after HTTPS is verified for
the canonical host and every intended subdomain; HSTS is otherwise omitted.

## CSP and headers

Production emits `X-Content-Type-Options`, Referrer Policy, Permissions Policy, HSTS, frame
protection through `frame-ancestors`, and a report-only CSP. The policy permits same-origin
Next.js/TipTap resources, HTTPS images, R2/Cloudinary media, and YouTube privacy-mode embeds.
Inline script/style remains report-only because Next.js bootstrap scripts and editor output need
staging validation before nonce enforcement. Collect and review violations in staging, eliminate
unexpected sources, then change the header to enforced `Content-Security-Policy` as a release gate.

## Media storage

Use `STORAGE_MODE=r2` for production. Grant the R2 key only object read/write permissions for the
selected bucket; do not grant account administration. Objects are restricted to `STORAGE_PREFIX`.
`R2_PUBLIC_URL` must be an HTTPS custom domain or intentionally public bucket URL. If media is
private, serve signed URLs through a separate policy-aware delivery layer; the current stored URLs
assume public read access. R2 credentials are server-only and must never use a `NEXT_PUBLIC_` name.

Cloudinary remains supported. `STORAGE_MODE=filesystem` requires an absolute shared persistent
path outside the versioned release directory. Production never falls back to `.data/uploads`.

## Health and scheduled publishing

- `GET /api/health/live`: 200 without database access.
- `GET /api/health/ready` and `GET /api/health`: 200 after config validation and bounded MongoDB
  ping; otherwise 503. Responses contain no connection details.
- `POST /api/internal/publish-due`: requires `Authorization: Bearer $SCHEDULE_PUBLISH_SECRET`.

Run scheduled publishing from a future cron/systemd timer every few minutes. Keep the bearer
secret in the scheduler, use HTTPS, allowlist the scheduler at the proxy when practical, and do
not expose the internal endpoint publicly without authentication. The operation is idempotent and
atomically changes only posts still due and scheduled.
