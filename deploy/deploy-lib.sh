#!/usr/bin/env bash

set -Eeuo pipefail

readonly APP_DIR="/home/play/apps/playsphereworld"
readonly RELEASES_DIR="$APP_DIR/releases"
readonly SHARED_DIR="$APP_DIR/shared"
readonly CURRENT_LINK="$APP_DIR/current"
readonly PREVIOUS_LINK="$APP_DIR/previous"
readonly ENV_FILE="$SHARED_DIR/production.env"
readonly RELEASE_ENV_FILE="$SHARED_DIR/release.env"
readonly NODE_BIN="/opt/playsphereworld-runtime/node-v24.23.0-linux-x64/bin/node"
readonly SERVICE_NAME="playsphereworld-nextjs.service"
readonly ACTIVE_PORT="3020"
readonly CANDIDATE_PORT="3021"

CANDIDATE_PID=""

ensure_layout() {
  install -d -m 0750 "$RELEASES_DIR" "$SHARED_DIR" "$SHARED_DIR/logs" "$SHARED_DIR/bin" "$APP_DIR/incoming"
  test -f "$ENV_FILE" || { echo "Missing $ENV_FILE" >&2; return 1; }
  test -x "$NODE_BIN" || { echo "Missing Node runtime $NODE_BIN" >&2; return 1; }
  test "$($NODE_BIN --version)" = "v24.23.0" || { echo "Unexpected Node runtime version" >&2; return 1; }
}

acquire_deploy_lock() {
  if [[ "${DEPLOY_LOCK_HELD:-false}" == "true" ]]; then return; fi
  exec 9>"$SHARED_DIR/deploy.lock"
  flock -n 9 || { echo "Another deployment or rollback is active" >&2; return 1; }
}

validate_release() {
  local release="$1" real
  real="$(realpath -e "$release")"
  [[ "$real" == "$RELEASES_DIR/"* ]] || { echo "Release is outside $RELEASES_DIR" >&2; return 1; }
  test -f "$real/server.js" || { echo "Release server.js is missing" >&2; return 1; }
  test -f "$real/RELEASE_SHA" || { echo "Release SHA is missing" >&2; return 1; }
  if find "$real" -name '.env*' -print -quit | grep -q .; then
    echo "Release contains an environment file" >&2
    return 1
  fi
  printf '%s\n' "$real"
}

release_sha() {
  local sha
  sha="$(tr -d '\r\n' < "$1/RELEASE_SHA")"
  [[ "$sha" =~ ^[0-9a-f]{40}$ ]] || { echo "Invalid release SHA" >&2; return 1; }
  printf '%s\n' "$sha"
}

wait_health() {
  local port="$1" path="$2" attempts="${3:-20}" i
  for ((i = 1; i <= attempts; i++)); do
    if curl --fail --silent --show-error --max-time 8 "http://127.0.0.1:${port}${path}" >/dev/null; then
      return 0
    fi
    sleep 2
  done
  return 1
}

wait_release() {
  local port="$1" sha="$2" attempts="${3:-20}" i body
  for ((i = 1; i <= attempts; i++)); do
    body="$(curl --fail --silent --show-error --max-time 8 "http://127.0.0.1:${port}/api/health/live" 2>/dev/null || true)"
    if [[ "$body" == *"\"release\":\"${sha}\""* ]]; then
      return 0
    fi
    sleep 2
  done
  return 1
}

start_candidate() {
  local release="$1" sha log
  sha="$(release_sha "$release")"
  log="$SHARED_DIR/logs/candidate-${sha}.log"
  (
    cd "$release"
    exec env NODE_ENV=production PORT="$CANDIDATE_PORT" HOSTNAME=127.0.0.1 RELEASE_COMMIT="$sha" \
      "$NODE_BIN" --env-file="$ENV_FILE" "$release/server.js"
  ) >>"$log" 2>&1 &
  CANDIDATE_PID="$!"
}

stop_candidate() {
  if [[ -z "$CANDIDATE_PID" ]] || ! kill -0 "$CANDIDATE_PID" 2>/dev/null; then return; fi
  kill -TERM "$CANDIDATE_PID" 2>/dev/null || true
  for _ in {1..10}; do
    if ! kill -0 "$CANDIDATE_PID" 2>/dev/null; then return; fi
    sleep 1
  done
  kill -KILL "$CANDIDATE_PID" 2>/dev/null || true
}

verify_candidate() {
  local release="$1" sha
  sha="$(release_sha "$release")"
  start_candidate "$release"
  if ! wait_release "$CANDIDATE_PORT" "$sha" 20 || ! wait_health "$CANDIDATE_PORT" /api/health/ready 20; then
    stop_candidate
    echo "Candidate health verification failed" >&2
    return 1
  fi
  stop_candidate
  CANDIDATE_PID=""
}

atomic_symlink() {
  local target="$1" link="$2" temporary
  temporary="${link}.tmp.$$"
  if [[ -e "$link" ]] && [[ ! -L "$link" ]]; then
    echo "$link exists and is not a symlink" >&2
    return 1
  fi
  ln -s "$target" "$temporary"
  mv -Tf "$temporary" "$link"
}

write_release_env() {
  local sha="$1" temporary="${RELEASE_ENV_FILE}.tmp.$$"
  printf 'RELEASE_COMMIT=%s\n' "$sha" > "$temporary"
  chmod 0640 "$temporary"
  mv -f "$temporary" "$RELEASE_ENV_FILE"
}

restart_service() {
  sudo -n /usr/bin/systemctl restart "$SERVICE_NAME"
}

stop_service() {
  sudo -n /usr/bin/systemctl stop "$SERVICE_NAME" || true
}

verify_active() {
  local sha="$1"
  wait_release "$ACTIVE_PORT" "$sha" 20 && wait_health "$ACTIVE_PORT" /api/health/ready 20
}

install_operational_scripts() {
  local release="$1"
  install -m 0750 "$release/ops/rollback-release.sh" "$SHARED_DIR/bin/rollback-release.sh"
  install -m 0750 "$release/ops/publish-due.sh" "$SHARED_DIR/bin/publish-due.sh"
  install -m 0640 "$release/ops/deploy-lib.sh" "$SHARED_DIR/bin/deploy-lib.sh"
}

cleanup_releases() {
  local current="" previous="" path
  declare -A keep=()
  local -a ordered=()
  current="$(readlink -f "$CURRENT_LINK" 2>/dev/null || true)"
  previous="$(readlink -f "$PREVIOUS_LINK" 2>/dev/null || true)"
  [[ -n "$current" ]] && keep["$current"]=1
  [[ -n "$previous" ]] && keep["$previous"]=1
  while IFS= read -r path; do ordered+=("$path"); done < <(find "$RELEASES_DIR" -mindepth 1 -maxdepth 1 -type d -printf '%T@ %p\n' | sort -nr | cut -d' ' -f2-)
  for path in "${ordered[@]}"; do
    if [[ ${#keep[@]} -lt 3 ]] && [[ -z "${keep[$path]:-}" ]]; then keep["$path"]=1; fi
  done
  for path in "${ordered[@]}"; do
    [[ -n "${keep[$path]:-}" ]] && continue
    [[ "$path" == "$RELEASES_DIR/"* ]] || { echo "Refusing unsafe release cleanup target" >&2; return 1; }
    rm -rf -- "$path"
  done
}
