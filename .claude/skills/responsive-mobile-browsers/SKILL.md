---
name: responsive-mobile-browsers
description: "Make the app work on phones and tablets: responsive layout, touch gestures, safe areas, iOS Safari and Android Chrome memory limits, and orientation. Use when laying out screens or fixing mobile bugs."
metadata:
  roster-id: F4
  owner: frontend-engineer
  shared-by: [ux-designer-apple-hig, qa-test-engineer]
---
# Responsive & mobile browsers

- Layout breakpoints by container/viewport. Bottom glass toolbar on phones; side panel ≥ 900 px.
- `<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">` + `env(safe-area-inset-*)` padding.
- Touch: pointer events for the compare slider; 44 px targets; no hover-only actions.
- Mobile memory is tighter: lower the input cap (≤ 1600 px) and the output cap (≤ 3000 px) when `navigator.deviceMemory <= 4` or on iOS.
- Test on iOS Safari (WebKit storage eviction, HEIC) and Android Chrome.
