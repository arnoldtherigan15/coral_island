#!/usr/bin/env bash
# Pulls the extracted Coral Island game data from the open-source coral.guide project
# (https://github.com/koenigderluegner/coral-island-guide) into .cache/cig.
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p .cache
if [ -d .cache/cig/.git ]; then
  git -C .cache/cig pull --depth 1
else
  git clone --depth 1 --filter=blob:none --sparse https://github.com/koenigderluegner/coral-island-guide.git .cache/cig
fi
git -C .cache/cig sparse-checkout set \
  packages/guide/src/assets/live/database \
  packages/guide/src/assets/live/items \
  packages/guide/src/assets/live/head-portraits \
  packages/guide/src/assets/live/version.json
echo "Source ready. Now run: npm run data:build"
