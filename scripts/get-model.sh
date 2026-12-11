#!/usr/bin/env bash
# Re-create public/models/fsrcnn-x2-1.0.0.pb from its upstream source (Apache-2.0).
# Upstream: https://github.com/Saafke/FSRCNN_Tensorflow (commit 6a4812c4ef1c4f5947d79beafa32a05a6eb4a94d), models/FSRCNN_x2.pb
# The only change is the attr rename done by scripts/patch-tf-depthtospace.mjs (see THIRD_PARTY_NOTICES.md).
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"
commit=6a4812c4ef1c4f5947d79beafa32a05a6eb4a94d
tmp="$(mktemp -d)"
curl -fsSL -o "$tmp/FSRCNN_x2.pb" "https://raw.githubusercontent.com/Saafke/FSRCNN_Tensorflow/$commit/models/FSRCNN_x2.pb"
curl -fsSL -o "$root/public/models/fsrcnn-x2-1.0.0.LICENSE.txt" "https://raw.githubusercontent.com/Saafke/FSRCNN_Tensorflow/$commit/LICENSE"
node "$root/scripts/patch-tf-depthtospace.mjs" "$tmp/FSRCNN_x2.pb" "$root/public/models/fsrcnn-x2-1.0.0.pb"
rm -rf "$tmp"
sha256sum "$root/public/models/fsrcnn-x2-1.0.0.pb"
