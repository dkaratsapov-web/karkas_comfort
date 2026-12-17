#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../../.." && pwd)"
export LD_LIBRARY_PATH="/home/agywork/.local/chrome-libs/usr/lib/x86_64-linux-gnu:/home/agywork/.local/chrome-libs/lib/x86_64-linux-gnu${LD_LIBRARY_PATH:+:$LD_LIBRARY_PATH}"
export NODE_PATH="/home/agywork/projects/-tourism/tools/web/node_modules${NODE_PATH:+:$NODE_PATH}"
exec node "$ROOT/docs/yandex-maps/stories/gen-story-pack.mjs" "$@"
