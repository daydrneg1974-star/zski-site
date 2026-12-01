#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
python3 src/build.py --check
find js -maxdepth 1 -name '*.js' -print0 | xargs -0 -n1 node --check
node --test tests/hours.mjs
