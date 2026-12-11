#!/usr/bin/env bash
# Re-create public/models/fsrcnn-x2-1.0.0.pb and its .LICENSE.txt from the upstream source (Apache-2.0).
# Upstream: https://github.com/Saafke/FSRCNN_Tensorflow (commit 6a4812c4ef1c4f5947d79beafa32a05a6eb4a94d), models/FSRCNN_x2.pb
# The only change is the attr rename done by scripts/patch-tf-depthtospace.mjs (see public/THIRD_PARTY_NOTICES.txt).
# The licence file is a 4-line provenance header followed by the upstream LICENSE text, unchanged.
# Usage: scripts/get-model.sh [output-dir]   (default: public/models in this repo)
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"
out="${1:-$root/public/models}"
mkdir -p "$out"
commit=6a4812c4ef1c4f5947d79beafa32a05a6eb4a94d
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
curl -fsSL -o "$tmp/FSRCNN_x2.pb" "https://raw.githubusercontent.com/Saafke/FSRCNN_Tensorflow/$commit/models/FSRCNN_x2.pb"
curl -fsSL -o "$tmp/LICENSE" "https://raw.githubusercontent.com/Saafke/FSRCNN_Tensorflow/$commit/LICENSE"
{
  printf '%s\n' \
    "Licence of FSRCNN_Tensorflow (https://github.com/Saafke/FSRCNN_Tensorflow), commit $commit." \
    "Applies to fsrcnn-x2-1.0.0.pb, which is derived from models/FSRCNN_x2.pb (modified: one attribute renamed, see /THIRD_PARTY_NOTICES.txt)." \
    "The licence text below is unchanged from upstream." \
    "------------------------------------------------------------------------------"
  cat "$tmp/LICENSE"
} > "$out/fsrcnn-x2-1.0.0.LICENSE.txt"
node "$root/scripts/patch-tf-depthtospace.mjs" "$tmp/FSRCNN_x2.pb" "$out/fsrcnn-x2-1.0.0.pb"
sha256sum "$out/fsrcnn-x2-1.0.0.pb"
