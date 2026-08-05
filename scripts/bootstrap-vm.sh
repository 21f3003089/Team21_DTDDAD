#!/usr/bin/env bash
set -Eeuo pipefail

app_root="/opt/creator-compass"
config_dir="/etc/creator-compass"
env_file="$config_dir/app.env"

if [[ "$(id -u)" -ne 0 ]]; then
  echo "Run this script with sudo." >&2
  exit 1
fi
if ! command -v apt-get >/dev/null; then
  echo "This bootstrap currently supports Debian/Ubuntu Compute Engine images." >&2
  exit 1
fi

apt-get update
DEBIAN_FRONTEND=noninteractive apt-get install -y \
  ca-certificates curl docker.io docker-compose-v2 openssl
systemctl enable --now docker

mkdir -p "$app_root/releases" "$config_dir"
chmod 0755 "$app_root" "$app_root/releases"
chmod 0700 "$config_dir"

if [[ ! -f "$env_file" ]]; then
  session_secret="$(openssl rand -hex 32)"
  auth_password="$(openssl rand -base64 24 | tr -d '\n')"
  install -m 0600 /dev/null "$env_file"
  {
    echo "AI_PROVIDER=gemini"
    echo "GEMINI_API_KEY=REPLACE_ME"
    echo "AUTH_USERNAME=creator"
    echo "AUTH_PASSWORD=$auth_password"
    echo "SESSION_SECRET=$session_secret"
    echo "LOG_LEVEL=INFO"
  } >"$env_file"
  echo "Created $env_file with generated login/session values."
  echo "Edit GEMINI_API_KEY before the first deployment:"
  echo "  sudoedit $env_file"
else
  echo "$env_file already exists; it was left unchanged."
fi

echo "VM bootstrap complete."
