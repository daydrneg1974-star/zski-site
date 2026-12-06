#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
python3 src/build.py --check
find js -maxdepth 1 -name '*.js' -print0 | xargs -0 -n1 node --check
node --test tests/hours.mjs
node --test tests/spaceweb-analytics.mjs
python3 -B tests/spaceweb-packaging.py
