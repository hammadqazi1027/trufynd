#!/usr/bin/env bash
# One-time EC2 setup for the Trufynd Spring Boot API.
# Run as the ubuntu user after copying the jar and .env into /home/ubuntu/trufynd.
set -euo pipefail

APP_DIR=/home/ubuntu/trufynd
mkdir -p "$APP_DIR"

# 1. Cloudflare quick tunnel (no account required; URL changes if tunnel restarts).
if [ ! -x "$HOME/.local/bin/cloudflared" ]; then
  mkdir -p "$HOME/.local/bin"
  curl -L --fail -o "$HOME/.local/bin/cloudflared" \
    https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-amd64
  chmod +x "$HOME/.local/bin/cloudflared"
fi

# 2. Pull the runtime image if needed.
docker image inspect eclipse-temurin:21-jre >/dev/null 2>&1 || docker pull eclipse-temurin:21-jre

# 3. Run the API on the host network so it can reach Postgres on 127.0.0.1:5432.
docker rm -f trufynd-api >/dev/null 2>&1 || true
docker run -d --name trufynd-api --restart unless-stopped \
  --network host \
  -v "$APP_DIR/trufynd-api.jar:/app/app.jar:ro" \
  --env-file "$APP_DIR/.env" \
  eclipse-temurin:21-jre java -XX:MaxRAMPercentage=70 -jar /app/app.jar

# 4. Start/restart the tunnel.
pkill -f "cloudflared tunnel --url http://localhost:8080" >/dev/null 2>&1 || true
nohup "$HOME/.local/bin/cloudflared" tunnel --url http://localhost:8080 --no-autoupdate \
  > "$APP_DIR/cloudflared.log" 2>&1 &
sleep 8
grep -oE 'https://[a-z0-9-]+\.trycloudflare\.com' "$APP_DIR/cloudflared.log" | tail -1 | tee "$APP_DIR/public-url.txt"
