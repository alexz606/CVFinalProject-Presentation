---
name: licensing-third-party-assets
description: "Track licences of shipped third-party assets (OpenCV Apache-2.0, any ONNX model, zip library, fonts/icons) and include required notices. Use when vendoring or adding any external file."
metadata:
  roster-id: H6
  owner: privacy-security-reviewer
  shared-by: [technical-writer, netlify-deploy-engineer]
---
# Licensing of third-party assets

- Keep `public/vendor/LICENSES.md`: asset → version → licence → source URL.
- OpenCV 4.5+ is Apache-2.0: include its licence/NOTICE text with the vendored file.
- ONNX/SR models: verify the licence allows redistribution before shipping. Otherwise don't ship it.
- Use the system font stack (no font files to license). Icons are our own inline SVG.
- Add a "Credits & licences" section to the Help page.
