# Step 2a report — separate API, production hardening

Status: **code for Stage 2.8 is in the PR; the production steps are not run yet.** Items marked *pending* need the developer (Cloudflare account, server access, passphrase copy) and are listed at the end.

## What works (in `main` before 2.8)
- API on the Hetzner-class VPS (OVH, Ubuntu 24.04) behind Caddy with HTTPS; web on Vercel through rewrites with first-party cookies.
- Deploys from green `main` with pre-deploy snapshots, migration step, readiness check and automatic rollback to the previous tag.
- Identity, field memory with approval, Inngest action lifecycle, Telegram channel, pgvector RAG (2.3–2.7).
- Netdata behind basic auth on port 8443, cloud off (2.7b).

## What 2.8 adds (this PR)
- **Container limits and hardening:** `api` 1 GB, `caddy` 256 MB, `db` 1.5 GB; `api` runs with `cap_drop: ALL` and `no-new-privileges`; `caddy` with `no-new-privileges`.
- **ACME contact email:** `ACME_EMAIL` in `.env` and the Caddyfile global block. Required: a deploy fails until it is set on the server.
- **Firewall:** port 8443 (monitor) added to the bootstrap rules, which had been left out; `bootstrap-test.sh` checks it.
- **Nightly encrypted off-site backup** to Cloudflare R2 (`infra/backup/backup.sh`): `pg_dump -Fc`, readability check with `pg_restore --list`, AES-256 encryption with a server-side passphrase, upload and size check, pruning of objects older than 14 days.
- **Restore drill** (`infra/backup/restore-check.sh`): fetches the newest backup, decrypts it, restores into a scratch pgvector container, prints row counts for `users`, `sessions` and `doc_chunks`.
- **`docs/ops.md`:** access, firewall, containers, secrets, backups and drill, monitoring, incident quick reference.
- **CI and deploy:** backup scripts are linted by CI and copied to `/opt/agri-agent` by the deploy workflow.

## Verification done
- `shellcheck` passes on all `infra/` scripts including the new ones.
- The encryption used by the backup (AES-256-CBC, PBKDF2, 600 000 iterations) was round-tripped locally; a wrong passphrase is rejected.
- Not run here: Docker is not available on the development machine, so the smoke tests (`infra/smoke/*.sh`) and the bootstrap container test were **not run locally**; CI runs them on the PR. The R2 upload and the restore drill need a real bucket.

## Decisions
1. **Encryption:** `openssl enc` with a passphrase file on the server, not a key in the repo. Trade-off: the passphrase must be kept off the VPS too (ops.md §3).
2. **R2 client:** the official `amazon/aws-cli` image run with `docker run`, so nothing is installed on the host. The image tag is not pinned yet; pin it after the first successful run.
3. **Retention by name:** pruning uses the timestamp in the object name, so a manually renamed file is never deleted.
4. **Db not capability-dropped:** the Postgres entrypoint needs root to fix volume ownership. Recorded in tech debt.
5. **Monitor port in ufw:** Docker publishes ports past ufw anyway, so the rule documents the real surface rather than adding protection.

## Findings
- `docs/tech-debt.md` listed the monitor port as absent from the firewall; the rules did not include 8443 (fixed here).
- Stack files are still copied by `scp` outside the deploy lock (tech debt, not fixed in 2.8: the fix needs a change to how `deploy.sh` is delivered).

## Deferred or open
- **Pending, developer:** create the R2 bucket and token; create `backup.env` and the passphrase on the server; copy the passphrase off the VPS; run the first backup and then the restore drill; record the drill in `docs/ops.md` §4.
- **Pending, developer:** choose the external uptime monitor and set it on `https://api.<domain>/health/live` (ops.md §5).
- **Pending, developer:** set the AI Gateway spend alert threshold in the dashboard.
- **Pending, developer:** set `ACME_EMAIL` in the server `.env` before the deploy that ships this PR, otherwise the deploy will stop at the Compose parse step.
- Part B (2.9 MCP, 2.10 observability) or Step 3 first — **developer decision** at the end of Step 2.
