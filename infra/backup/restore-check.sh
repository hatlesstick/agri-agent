#!/usr/bin/env bash
set -euo pipefail

DIR="${BACKUP_DIR:-/opt/agri-agent}"
ENV_FILE="${BACKUP_ENV_FILE:-$DIR/backup.env}"
CONTAINER="agri-restore-check-$$"

log() { echo "[restore-check] $(date -u +%Y-%m-%dT%H:%M:%SZ) $*"; }
die() { echo "[restore-check] $(date -u +%Y-%m-%dT%H:%M:%SZ) ERROR: $*" >&2; exit 1; }

main() {
  [ -f "$ENV_FILE" ] || die "$ENV_FILE is missing"
  # shellcheck source=/dev/null
  . "$ENV_FILE"
  [ -n "${BACKUP_R2_BUCKET:-}" ] && [ -n "${BACKUP_PASSPHRASE_FILE:-}" ] && [ -n "${BACKUP_AWS_CLI_IMAGE:-}" ] \
    || die "backup.env is incomplete"
  export AWS_ACCESS_KEY_ID AWS_SECRET_ACCESS_KEY AWS_DEFAULT_REGION

  WORK="$(mktemp -d)"
  trap cleanup EXIT
  chmod 700 "$WORK"

  local latest name
  latest="$(aws_cli s3api list-objects-v2 --bucket "$BACKUP_R2_BUCKET" --prefix "$BACKUP_R2_PREFIX/agri-" --query 'Contents[].Key' --output text \
    | tr '\t' '\n' | grep -E '/agri-[0-9]{8}T[0-9]{6}Z\.dump\.enc$' | sort | tail -n 1)" || true
  [ -n "$latest" ] || die "no backups found under $BACKUP_R2_BUCKET/$BACKUP_R2_PREFIX"
  name="${latest##*/}"
  log "latest backup: $name"

  aws_cli s3 cp "s3://$BACKUP_R2_BUCKET/$latest" "/work/$name" >/dev/null || die "download failed"
  openssl enc -d -aes-256-cbc -pbkdf2 -iter 600000 -pass "file:$BACKUP_PASSPHRASE_FILE" -in "$WORK/$name" -out "$WORK/db.dump" \
    || die "decryption failed (wrong passphrase file?)"
  log "decrypted ($(wc -c < "$WORK/db.dump" | tr -d ' ') bytes)"

  docker run -d --name "$CONTAINER" -e POSTGRES_PASSWORD=restore-check pgvector/pgvector:pg17 >/dev/null
  for _ in $(seq 1 60); do
    if docker exec "$CONTAINER" pg_isready -U postgres >/dev/null 2>&1; then break; fi
    sleep 1
  done
  docker exec "$CONTAINER" pg_isready -U postgres >/dev/null 2>&1 || die "scratch database did not start"
  docker exec "$CONTAINER" createdb -U postgres agri
  docker cp "$WORK/db.dump" "$CONTAINER:/tmp/db.dump"
  docker exec "$CONTAINER" pg_restore --no-owner --exit-on-error -U postgres -d agri /tmp/db.dump || die "pg_restore failed"
  log "restored into a scratch database"

  check_counts
  log "restore check passed for $name"
}

check_counts() {
  local table count
  for table in users sessions doc_chunks; do
    count="$(docker exec "$CONTAINER" psql -U postgres -d agri -tAc "select count(*) from $table")" \
      || die "table $table is missing or unreadable"
    log "$table: $count rows"
  done
}

aws_cli() {
  docker run --rm -i \
    -e AWS_ACCESS_KEY_ID -e AWS_SECRET_ACCESS_KEY -e AWS_DEFAULT_REGION \
    -v "$WORK:/work" \
    "$BACKUP_AWS_CLI_IMAGE" --endpoint-url "$BACKUP_R2_ENDPOINT" "$@"
}

cleanup() {
  local status=$?
  docker rm -f "$CONTAINER" >/dev/null 2>&1 || true
  rm -rf "$WORK"
  exit "$status"
}

main "$@"
