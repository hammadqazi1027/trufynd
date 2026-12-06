#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
if [ -z "${JAVA_HOME:-}" ] && [ -x "$HOME/.local/jdk21/bin/java" ]; then
  export JAVA_HOME="$HOME/.local/jdk21"
  export PATH="$JAVA_HOME/bin:$PATH"
fi
if [ -f .env ]; then
  set -a
  # shellcheck disable=SC1091
  . ./.env
  set +a
fi
exec ./mvnw spring-boot:run
