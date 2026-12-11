# Example 03: licence notices for what we ship

**What good looks like** (`../../docs/04-licensing-apache-2.md`)
- Every file under `/vendor` and `/models` has a row in `THIRD_PARTY_NOTICES.md`: component, version (matching the file name), licence, a link to the **shipped** full licence text, source, and "Modified: no / yes: …" (Apache-2.0 §4a and §4b).
- The licence named in the notices matches what the package itself declares (read from the npm package we actually ship).

Files: `site/public/THIRD_PARTY_NOTICES.md`, `site/public/licenses/opencv-LICENSE.txt` (copied from the npm package), `check-notices.mjs` (the gate), `notices.test.mjs`.

The tests prove: our notices pass, and the package declares `Apache-2.0`; deleting the licence text, adding an unlisted ONNX model, or bumping the vendor file to 4.13.0 without a new row are each caught.
