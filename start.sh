#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
if [ ! -d node_modules/@retconned/kick-js ]; then
  npm install --ignore-scripts
fi
npm run check
npm test
if [ -f .env ]; then exec node --env-file=.env server/main.js; else exec node server/main.js; fi
