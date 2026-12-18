# Operations runbook (production VPS)

Host: OVHcloud VPS, Ubuntu 24.04, `/opt/agri-agent`. Public ports: 22 (SSH), 80 and 443 (Caddy → API), 443/udp (HTTP/3), 8443 (Netdata behind basic auth). Nothing else is published: the database has no port.

Deploy and first-time setup are in [deploy.md](deploy.md); this file is for what runs afterwards.

## 1. Access and host

| Control | State | How to check |
|---|---|---|
| SSH keys only, no passwords, no root login | set by `infra/bootstrap.sh` (`/etc/ssh/sshd_config.d/10-agri-hardening.conf`) | `sudo sshd -T \| grep -E 'passwordauthentication\|permitrootlogin'` → `no` |
| Firewall: default deny in; 22, 80, 443, 443/udp, 8443 | `ufw` | `sudo ufw status verbose` |
| Docker publishes ports past `ufw` | only Caddy publishes ports; `db` and `api` do not | `docker ps --format '{{.Names}} {{.Ports}}'` |
| Unattended security upgrades | `unattended-upgrades` | `systemctl is-active unattended-upgrades` |
| Users | `ubuntu` (provisioning, keys only), `deploy` (Docker group, CI and operator) | — |

The `deploy` user is in the `docker` group, which is root-equivalent on the host. Treat its SSH keys as root keys. CI uses its own key (`authorized_keys_ci`), never a personal key.

Routine: once a month run `sudo apt-get update && apt list --upgradable` and check that `unattended-upgrades` log (`/var/log/unattended-upgrades/`) shows no errors. Reboot when `/var/run/reboot-required` exists, during a quiet hour; the containers have `restart: unless-stopped`.

## 2. Containers

| Service | Image | Memory limit | Hardening |
|---|---|---|---|
| `caddy` | `caddy:2.10-alpine` | 256 MB | `no-new-privileges`; only public entry |
| `netdata` | `netdata/netdata:v1.47.5` | 512 MB | no Docker socket, read-only host mounts, no published port except through Caddy |
| `api` | GHCR image, runs as `node` (non-root) | 1 GB | `cap_drop: ALL`, `no-new-privileges` |
| `db` | `pgvector/pgvector:pg17` | 1.5 GB | not capability-dropped: the official Postgres entrypoint needs root to fix volume ownership; no published port |

Logs: every service uses the `json-file` driver with `max-size: 10m` and `max-file: 3`, so each container keeps at most 30 MB of logs. Caddy access logs drop `Authorization`, `Cookie`, `X-Proxy-Auth` and mask client IPs to /16 and /32 (`ip_mask`).

Useful commands (as `deploy`):

```bash
cd /opt/agri-agent
docker compose -f docker-compose.prod.yml ps
docker compose -f docker-compose.prod.yml logs --tail 100 api
docker stats --no-stream
```

## 3. Secrets on the server

Only these files hold secrets. None of them is in git or in CI logs.

| File | Contents | Mode |
|---|---|---|
| `/opt/agri-agent/.env` | Compose variables (`POSTGRES_*`, `API_TAG`, `ACME_EMAIL`, monitor auth) | 600 |
| `/opt/agri-agent/api.env` | API secrets (AI Gateway key, Telegram, Inngest, OAuth, `PROXY_AUTH_SECRET`) | 600 |
| `/opt/agri-agent/backup.env` | R2 access key, bucket, retention | 600 |
| `/opt/agri-agent/state/backup-passphrase` | passphrase that encrypts every backup | 600 |

Rotate a secret: edit the file, then `docker compose -f docker-compose.prod.yml up -d api` (for `api.env`) or the affected service. Rotation of `PROXY_AUTH_SECRET` also needs the same value in the Vercel project and a web redeploy.

**The backup passphrase must also be stored outside the VPS** (a password manager). The backups live in Cloudflare R2, but the passphrase lives only on the server. If the VPS is lost and the passphrase file went with it, the backups cannot be decrypted.

## 4. Backups

Backups are nightly `pg_dump -Fc` files, encrypted with AES-256 (`openssl enc -aes-256-cbc -pbkdf2 -iter 600000`), uploaded to a Cloudflare R2 bucket, and read back to check the size. Scripts: `infra/backup/backup.sh` and `infra/backup/restore-check.sh`, copied to `/opt/agri-agent/` on every deploy.

### One-time setup

1. In Cloudflare: use the R2 bucket `agri` (created 2026-12-07; it must hold only backups) and create an API token with **Object Read & Write** on that bucket only. Keep the token's access key and secret.
2. On the server, as `deploy`:
   ```bash
   cd /opt/agri-agent
   openssl rand -base64 32 > state/backup-passphrase && chmod 600 state/backup-passphrase
   nano backup.env                    # start from infra/backup/backup.env.example
   chmod 600 backup.env
   ```
   Fill `BACKUP_R2_ENDPOINT` (`https://<account-id>.r2.cloudflarestorage.com`), `BACKUP_R2_BUCKET`, the token keys.
3. Copy the passphrase to a password manager, then check the file is there.
4. Run one backup by hand and read the output:
   ```bash
   ./backup.sh
   ```
   Expect: `dump readable by pg_restore`, `upload verified`, `done`.
5. Install the nightly job (done 2026-12-07 for the `deploy` user):
   ```
   30 3 * * * /opt/agri-agent/backup.sh >> /opt/agri-agent/state/backup.log 2>&1
   ```

Keeping it free: Cloudflare R2 includes 10 GB of Standard storage per month and free operations well above our use (a nightly run is about 4 requests). The script enforces this itself:

- `BACKUP_RETENTION_DAYS` (default 14): before each upload, objects with an older timestamp in their name are deleted. Deletion is by name, so a file renamed by hand is never pruned.
- `BACKUP_MAX_BUCKET_BYTES` (default 9 000 000 000, under the 10 GB free tier): the sum of everything under the prefix plus the new file must stay below it, otherwise the run stops before uploading and logs the numbers. Nothing else is deleted to make room. If it trips, either the dump grew (check the database) or the cap needs a deliberate change.
- Keep the bucket for backups only; the cap counts every object under the prefix.
- Storage of a dump is measured by R2 monthly, so the average over a month is what counts; 14 days of a few hundred MB is far below the cap.

Billing guard (not verified by us): in the Cloudflare dashboard, check whether the account has a spending limit or billing notification for R2 and turn on the notification. The script's cap is the primary guard.

The local pre-deploy snapshots (`backups/pre-deploy-*.dump`, last 10) stay on the same disk. They are for a quick rollback, not for disaster recovery.

### Restore drill (monthly)

A backup nobody has restored is not a backup. Once a month:

```bash
cd /opt/agri-agent && ./restore-check.sh
```

It downloads the newest object, decrypts it, restores it into a scratch `pgvector/pgvector:pg17` container, and prints row counts for `users`, `sessions` and `doc_chunks`. It removes the scratch container afterwards. Record the date and the counts in the log below.

| Date | Backup object | Result | Counts (users / sessions / doc_chunks) |
|---|---|---|---|
| 2026-12-07 | agri-20261207T102212Z.dump.enc | passed (decrypt and restore into a scratch database) | 216 / 211 / 23 |

Restoring into production (only after a decision, and with the API stopped): follow the `pg_restore` steps in [deploy.md](deploy.md#rollback). Note from [deploy.md](deploy.md#sessions): browsers with sessions created after the backup lose them.

### What the backup does not cover

- The Postgres data is restored to the time of the dump (nightly, so up to 24 hours of chat and fields can be lost). This is accepted until the business needs more; hourly WAL shipping is not in scope.
- The `api.env`, `.env` and `backup.env` files are not in the backup. Keep them in a password manager as well.
- Netdata history and Caddy certificates are not backed up; Caddy reissues certificates on its own.

## 5. Monitoring and alerts

| What | Where | State |
|---|---|---|
| VPS health (CPU, memory, disk, containers) | Netdata at `https://<host>:8443`, behind basic auth; Cloud off | live since 2.7b (see [deploy.md](deploy.md)) |
| API readiness | `https://api.<domain>/health/ready` (`database: ok`) | the deploy workflow checks it after each deploy |
| Uptime alerts from outside | external monitor on `/health/live` | **not set up**: needs a choice of service and an account |
| AI Gateway spend | hard limit set in 2.2; spend alert threshold | hard limit set; **alert threshold to be set in the AI Gateway dashboard** and checked here |
| TLS expiry | `infra/check-production.sh` (≥ 14 days) and Let's Encrypt email reminders (`ACME_EMAIL`) | email set in `.env` |

To set up the uptime monitor: create a free HTTP monitor on `https://api.<domain>/health/live` with an alert e-mail to the developer. It is not part of the repo.

## 6. Incident quick reference

- **API down, Caddy up:** `docker compose … logs --tail 100 api`; readiness `curl -fsS https://api.<domain>/health/ready`; if `database: down`, check `db`.
- **Bad deploy:** `/opt/agri-agent/deploy.sh "$(cat state/previous-tag)"` or the Deploy workflow with the previous tag. See [deploy.md](deploy.md#rollback).
- **Disk full:** `df -h`; `docker system df`; the logs are capped, so look for old images (`docker image prune`) and the backup folder (`backups/`).
- **Stale deploy lock:** `rm -rf /opt/agri-agent/state/deploy.lock` (only when no deploy runs).
- **Backup failed:** read `state/backup.log`; the job exits non-zero before any delete, so nothing is lost on failure.

## Morning alerts (Step 4)

| Variable | Default | Effect |
| --- | --- | --- |
| `ALERTS_ENABLED` | off | Opens the settings form and endpoints, the 15-minute scan and every send. Off: nothing new is opened and pending rows are skipped |
| `ALERTS_REHEARSAL_USER_IDS` | empty | Comma-separated user ids that can use alerts while `ALERTS_ENABLED` is off |

**Switch alerts off:** edit `/opt/agri-agent/api.env`, set `ALERTS_ENABLED=0` (or delete the line), then `cd /opt/agri-agent && docker compose -f docker-compose.prod.yml up -d api`. Scans stop with the new container. Runs that have not claimed a row yet stop before the claim; a row already claimed is sent by the run that claimed it, so a few messages can still go out right after the switch. Users keep their settings and history.

**Watch them:**
- Inngest Cloud, function `alerts-health` (hourly): a failed run means at least one delivery in the last hour ended `failed` or `unknown`. Open the run and read its error.
- API logs (JSON lines, no user data): `alerts.scan` (users due per tick), `alerts.delivered` (statuses per run), `alerts.status_counts` (hourly counts), `alerts.failed_or_unknown`, `alerts.cleanup`.
- `unknown` means the send may have reached Telegram; it is never resent automatically. Check with the user before any manual message.
- A Telegram block (403) switches the Telegram channel off for that user and writes `alert.channel_disabled` to `audit_log`.

**After each deploy that changes the functions:** sync the app in the Inngest Cloud dashboard and check that `alerts-scan-due`, `alerts-deliver`, `alerts-cleanup` and `alerts-health` are listed.

## Multi-agent feature flags (Step 3)

| Variable | Default | Effect |
| --- | --- | --- |
| `MULTI_AGENT_SPRAY` | off | Spray check runs through the LangGraph graph with Postgres checkpoints; off uses the direct agent |
| `MULTI_AGENT_CHAT` | off | Web chat answers through the chat graph; off uses the direct agent |

Both are read at startup from `API_ENV`. Set them in `apps/api/.env` locally and in the production environment file only after the real-model comparison in `docs/multi-agent-comparison.md`. Checkpoints of flag-on spray requests are not pruned yet (tech debt).

