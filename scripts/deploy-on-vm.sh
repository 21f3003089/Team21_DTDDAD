#!/usr/bin/env bash
set -Eeuo pipefail

archive="${1:?usage: deploy-on-vm.sh ARCHIVE GIT_SHA}"
git_sha="${2:?usage: deploy-on-vm.sh ARCHIVE GIT_SHA}"
app_root="/opt/creator-compass"
release_id="${git_sha}-$(date -u +%Y%m%d%H%M%S)"
release_dir="$app_root/releases/$release_id"
env_file="/etc/creator-compass/app.env"
previous_release=""

if [[ "$(id -u)" -ne 0 ]]; then
  echo "Run this script with sudo." >&2
  exit 1
fi
if [[ ! "$git_sha" =~ ^[0-9a-f]{40}$ ]]; then
  echo "Invalid Git SHA." >&2
  exit 1
fi
if [[ ! -f "$archive" ]]; then
  echo "Deployment archive not found: $archive" >&2
  exit 1
fi
if [[ ! -f "$env_file" ]]; then
  echo "$env_file is missing. Run scripts/bootstrap-vm.sh and configure it first." >&2
  exit 1
fi
if ! command -v docker >/dev/null || ! docker compose version >/dev/null 2>&1; then
  echo "Docker Compose is unavailable. Run scripts/bootstrap-vm.sh first." >&2
  exit 1
fi

mkdir -p "$app_root/releases"
if [[ -L "$app_root/current" ]]; then
  previous_release="$(readlink -f "$app_root/current")"
fi

rm -rf "$release_dir"
mkdir -p "$release_dir"
tar -xzf "$archive" -C "$release_dir"

export APP_ENV_FILE="$env_file"
docker compose --project-name creator-compass \
  --file "$release_dir/compose.yaml" config --quiet
docker compose --project-name creator-compass \
  --file "$release_dir/compose.yaml" build

ln -sfn "$release_dir" "$app_root/current.new"
mv -Tf "$app_root/current.new" "$app_root/current"

if ! docker compose --project-name creator-compass \
  --file "$app_root/current/compose.yaml" up -d --remove-orphans; then
  if [[ -n "$previous_release" ]]; then
    ln -sfn "$previous_release" "$app_root/current"
    docker compose --project-name creator-compass \
      --file "$app_root/current/compose.yaml" up -d --remove-orphans
  fi
  exit 1
fi

healthy=false
for attempt in {1..18}; do
  if curl --fail --silent --show-error \
    "http://127.0.0.1:4173/api/health" >/dev/null; then
    healthy=true
    break
  fi
  sleep 5
done

if [[ "$healthy" != true ]]; then
  docker compose --project-name creator-compass \
    --file "$app_root/current/compose.yaml" logs --tail=100
  if [[ -n "$previous_release" ]]; then
    echo "Health check failed; rolling back to $previous_release" >&2
    ln -sfn "$previous_release" "$app_root/current"
    docker compose --project-name creator-compass \
      --file "$app_root/current/compose.yaml" up -d --remove-orphans
  fi
  exit 1
fi

find "$app_root/releases" -mindepth 1 -maxdepth 1 -type d \
  ! -path "$release_dir" \
  ! -path "${previous_release:-/nonexistent}" \
  -mtime +14 -exec rm -rf -- {} +
rm -f "$archive" /tmp/deploy-on-vm.sh
echo "Creator Compass is healthy at commit $git_sha."
