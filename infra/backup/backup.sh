#!/usr/bin/env bash
set -euo pipefail

DIR="${BACKUP_DIR:-/opt/agri-agent}"
COMPOSE=(docker compose -f "$DIR/docker-compose.prod.yml")
ENV_FILE="${BACKUP_ENV_FILE:-$DIR/backup.env}"

log() { echo "[backup] $(date -u +%Y-%m-%dT%H:%M:%SZ) $*"; }
die() { echo "[backup] $(date -u +%Y-%m-%dT%H:%M:%SZ) ERROR: $*" >&2; exit 1; }

main() {
  [ -f "$ENV_FILE" ] || die "$ENV_FILE is missing (copy infra/backup/backup.env.example and fill it in)"
  # shellcheck source=/dev/null
  . "$ENV_FILE"
  require_config
  export AWS_ACCESS_KEY_ID AWS_SECRET_ACCESS_KEY AWS_DEFAULT_REGION
  [ -r "$BACKUP_PASSPHRASE_FILE" ] || die "passphrase file $BACKUP_PASSPHRASE_FILE is not readable"

  WORK="$(mktemp -d)"
  trap 'rm -rf "$WORK"' EXIT
  chmod 700 "$WORK"

  STAMP="$(date -u +%Y%m%dT%H%M%SZ)"
  NAME="agri-$STAMP.dump.enc"

  cd "$DIR"
  log "dumping database"
  "${COMPOSE[@]}" exec -T db sh -c "pg_dump -U \"\$POSTGRES_USER\" -d \"\$POSTGRES_DB\" -Fc" > "$WORK/db.dump" \
    || die "pg_dump failed"
  [ -s "$WORK/db.dump" ] || die "pg_dump produced an empty file"

  "${COMPOSE[@]}" exec -T db sh -c 'pg_restore --list' < "$WORK/db.dump" >/dev/null \
    || die "the dump is not readable by pg_restore"
  log "dump readable by pg_restore ($(wc -c < "$WORK/db.dump") bytes)"

  encrypt "$WORK/db.dump" "$WORK/$NAME"
  rm -f "$WORK/db.dump"

  prune_old_backups
  enforce_size_cap "$(wc -c < "$WORK/$NAME" | tr -d ' ')"

  log "uploading $NAME to $BACKUP_R2_BUCKET"
  aws_cli s3 cp "/work/$NAME" "s3://$BACKUP_R2_BUCKET/$BACKUP_R2_PREFIX/$NAME" >/dev/null \
    || die "upload failed"
  verify_upload "$NAME" "$WORK/$NAME"
  log "done: $NAME"
}

require_config() {
  local name
  for name in BACKUP_R2_ENDPOINT BACKUP_R2_BUCKET BACKUP_R2_PREFIX AWS_ACCESS_KEY_ID AWS_SECRET_ACCESS_KEY AWS_DEFAULT_REGION BACKUP_PASSPHRASE_FILE BACKUP_RETENTION_DAYS BACKUP_MAX_BUCKET_BYTES BACKUP_AWS_CLI_IMAGE; do
    [ -n "${!name:-}" ] || die "$name is not set in $ENV_FILE"
  done
  [[ "$BACKUP_RETENTION_DAYS" =~ ^[1-9][0-9]*$ ]] || die "BACKUP_RETENTION_DAYS must be a positive integer"
  [[ "$BACKUP_MAX_BUCKET_BYTES" =~ ^[1-9][0-9]*$ ]] || die "BACKUP_MAX_BUCKET_BYTES must be a positive integer"
}

encrypt() {
  openssl enc -aes-256-cbc -pbkdf2 -iter 600000 -salt -pass "file:$BACKUP_PASSPHRASE_FILE" -in "$1" -out "$2" \
    || die "encryption failed"
}

aws_cli() {
  docker run --rm -i \
    -e AWS_ACCESS_KEY_ID -e AWS_SECRET_ACCESS_KEY -e AWS_DEFAULT_REGION \
    -v "$WORK:/work" \
    "$BACKUP_AWS_CLI_IMAGE" --endpoint-url "$BACKUP_R2_ENDPOINT" "$@"
}

verify_upload() {
  local name="$1" local_file="$2" remote_size local_size
  remote_size="$(aws_cli s3api head-object --bucket "$BACKUP_R2_BUCKET" --key "$BACKUP_R2_PREFIX/$name" --query ContentLength --output text)" \
    || die "cannot read back $name"
  local_size="$(wc -c < "$local_file" | tr -d ' ')"
  [ "$remote_size" = "$local_size" ] || die "uploaded $name has $remote_size bytes, expected $local_size"
  log "upload verified ($local_size bytes)"
}

stored_bytes() {
  local listing
  listing="$(aws_cli s3api list-objects-v2 --bucket "$BACKUP_R2_BUCKET" --prefix "$BACKUP_R2_PREFIX/agri-" --query 'Contents[].Size' --output text)" \
    || die "cannot list the bucket to check its size"
  printf '%s\n' "$listing" | awk '{ for (i = 1; i <= NF; i++) if ($i ~ /^[0-9]+$/) s += $i } END { print s + 0 }'
}

enforce_size_cap() {
  local new_size="$1" stored
  stored="$(stored_bytes)"
  if [ $((stored + new_size)) -gt "$BACKUP_MAX_BUCKET_BYTES" ]; then
    die "bucket would hold $((stored + new_size)) bytes after this upload, above the cap of $BACKUP_MAX_BUCKET_BYTES (lower BACKUP_RETENTION_DAYS or raise the cap knowingly; R2 free storage is 10 GB)"
  fi
  log "stored $stored bytes + new $new_size bytes, cap $BACKUP_MAX_BUCKET_BYTES"
}

prune_old_backups() {
  local cutoff keys key
  cutoff="agri-$(date -u -d "-$BACKUP_RETENTION_DAYS days" +%Y%m%dT%H%M%SZ).dump.enc"
  keys="$(aws_cli s3api list-objects-v2 --bucket "$BACKUP_R2_BUCKET" --prefix "$BACKUP_R2_PREFIX/agri-" --query 'Contents[].Key' --output text 2>/dev/null || true)"
  for key in $keys; do
    local name="${key##*/}"
    if [[ "$name" =~ ^agri-[0-9]{8}T[0-9]{6}Z\.dump\.enc$ ]] && [[ "$name" < "$cutoff" ]]; then
      aws_cli s3 rm "s3://$BACKUP_R2_BUCKET/$key" >/dev/null || die "cannot delete $key"
      log "pruned $name"
    fi
  done
}

main "$@"
