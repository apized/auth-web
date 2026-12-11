#!/bin/bash
#
# Writes /usr/share/nginx/html/env-config.js from container environment variables.
#
# ONLY the names listed in CONFIG_VARS are published. Everything else in the
# container environment stays server-side. Never switch this to a prefix match or
# to dumping `printenv`: this file is a static, publicly fetchable script, so any
# variable added here is readable by every browser, including injected
# service-link variables and any secret added to the deployment later on.
set -euo pipefail

SCRIPT_DIR=$( cd -- "$( dirname -- "${BASH_SOURCE[0]}" )" &> /dev/null && pwd )
CFG="${SCRIPT_DIR}/env-config.js"

CONFIG_VARS=(
  AUTH_SERVER_URL
)

# Escape a value so it can be embedded in a double-quoted JavaScript string.
json_string() {
  printf '%s' "$1" | sed -e 's/\\/\\\\/g' -e 's/"/\\"/g' | tr '\n\r\t' '   '
}

{
  echo "window._env_ = {"
  for name in "${CONFIG_VARS[@]}"; do
    echo "  ${name}: \"$(json_string "${!name-}")\","
  done
  echo "};"
} > "$CFG"

echo "generated $CFG with: ${CONFIG_VARS[*]}"
