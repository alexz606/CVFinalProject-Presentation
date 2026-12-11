#!/usr/bin/env bash
# Fetch a prebuilt opencv.js for the runnable examples into knowledge/.cache/opencv.js (git-ignored).
# Default: the npm mirror build @techstark/opencv-js@4.12.0-release.1 (same whitelist as the official build).
# For the official file use:  curl -L -o knowledge/.cache/opencv.js https://docs.opencv.org/4.13.0/opencv.js
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
cache="$here/../.cache"
mkdir -p "$cache"
# knowledge/package.json sets "type":"module"; opencv.js is a classic/CommonJS script, so mark the cache
# folder CommonJS or Node loads it as an ES module and it crashes ("module is not defined").
echo '{ "type": "commonjs" }' > "$cache/package.json"
[ -f "$cache/opencv.js" ] && [ -f "$cache/opencv.LICENSE" ] && [ -f "$cache/opencv.package.json" ] && { echo "already present: $cache/opencv.js"; exit 0; }
tmp="$(mktemp -d)"
( cd "$tmp" && npm pack @techstark/opencv-js@4.12.0-release.1 --silent >/dev/null && tar xzf ./*.tgz )
cp "$tmp/package/dist/opencv.js" "$cache/opencv.js"
cp "$tmp/package/LICENSE" "$cache/opencv.LICENSE"            # the licence we must ship (Apache-2.0)
cp "$tmp/package/package.json" "$cache/opencv.package.json"  # name, version, declared licence
rm -rf "$tmp"
echo "saved $cache/opencv.js ($(wc -c < "$cache/opencv.js") bytes)"
