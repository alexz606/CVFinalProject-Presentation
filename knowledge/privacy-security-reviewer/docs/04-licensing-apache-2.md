# Licensing: shipping opencv.js (Apache-2.0)

> **Source (official):** Apache License 2.0, https://www.apache.org/licenses/LICENSE-2.0 ; OpenCV licence https://github.com/opencv/opencv/blob/4.13.0/LICENSE ; npm package @techstark/opencv-js 4.12.0-release.1 (package.json `"license": "Apache-2.0"`, bundled LICENSE)
> **Read from:** https://www.apache.org/licenses/LICENSE-2.0.txt, https://raw.githubusercontent.com/opencv/opencv/4.13.0/LICENSE
> **Retrieved:** 2026-12-11. Quotes are verbatim; *Note (ours)* marks our additions, each verified by the examples in `../examples/`.

## Apache-2.0 §4 Redistribution (verbatim, abridged to the conditions)
"You may reproduce and distribute copies of the Work or Derivative Works thereof in any medium, with or without modifications, and in Source or Object form, provided that You meet the following conditions:
(a) You must give any other recipients of the Work or Derivative Works a copy of this License; and
(b) You must cause any modified files to carry prominent notices stating that You changed the files; and
(c) You must retain, in the Source form of any Derivative Works that You distribute, all copyright, patent, trademark, and attribution notices from the Source form of the Work …; and
(d) If the Work includes a "NOTICE" text file as part of its distribution, then any Derivative Works that You distribute must include a readable copy of the attribution notices contained within such NOTICE file …"

## Facts we checked (*Note (ours)*)
- OpenCV's repository `LICENSE` is Apache License 2.0 at both the 4.12.0 and 4.13.0 tags. There is **no top-level `NOTICE` file** at either tag (HTTP 404, checked), so §4(d) has nothing to copy for OpenCV itself.
- The npm build we use (`@techstark/opencv-js@4.12.0-release.1`) declares `Apache-2.0` and ships the licence text.
- opencv.js is a compiled build that may include third-party components (e.g. the dnn module's dependencies) under their own permissive licences [verify against `3rdparty/` for the exact build flags].

## What the site must ship (proven by `../examples/03-licence-notices/`)
- `public/licenses/opencv-LICENSE.txt`: the full Apache-2.0 text (§4a).
- `public/THIRD_PARTY_NOTICES.md`, listing for each shipped file: component, version, file path, licence, source URL, and "modified: no" (or what changed, §4b).
- An "Open-source licences" link in Help/About that opens that notices file (§4d's "display" option, if a NOTICE ever appears).
- Re-check whenever `/vendor/` or `/models/` changes (any ONNX model has its own licence).
