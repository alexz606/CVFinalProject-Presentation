---
name: explaining-cv-parameters
description: "Turn CV parameters into plain-language controls and presets (Scratches, Noise, Sharpness, Enlarge ×2/×4) with honest wording. Use when designing settings UI or writing help text about the pipeline."
metadata:
  roster-id: B6
  owner: ux-designer-apple-hig
  shared-by: [opencv-js-expert, technical-writer]
---
# Explaining CV parameters to users

- Expose 4 controls max: **Scratch repair**, **Noise reduction**, **Sharpness**, **Enlarge** (Off/×2/×4). Plus presets: Gentle / Standard / Heavy damage.
- Map each control to concrete params in one table owned by opencv-js-expert (`docs/contracts/pipeline-params.md`).
- Wording: "Enlarge ×2" (interpolation + sharpening). Never "AI" unless the dnn model is actually used.
- Always show before/after. Allow re-processing from the original, which is kept unmodified in IndexedDB.
- Show the estimated time and output size before ×4 ("about 8 s, 6000 × 4000 px").
