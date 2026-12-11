---
name: contours-perspective-geometry
description: "Detect and flatten a photo inside a webcam or angled shot with Canny/adaptiveThreshold, findContours, approxPolyDP, getPerspectiveTransform and warpPerspective. Use for auto-crop and de-skew."
metadata:
  roster-id: B3
  owner: opencv-js-expert
  shared-by: []
---
# Auto-crop & perspective flatten

1. gray → `GaussianBlur(5×5)` → `Canny(50, 150)`. Fallback: `adaptiveThreshold(…, ADAPTIVE_THRESH_GAUSSIAN_C, THRESH_BINARY, 11, 2)`.
2. `findContours(edges, contours, hierarchy, cv.RETR_EXTERNAL, cv.CHAIN_APPROX_SIMPLE)`.
3. Take the largest contour by `contourArea`. `approxPolyDP(cnt, approx, 0.02 * arcLength(cnt, true), true)`.
4. Accept only 4 points with area > 20 % of the frame. Otherwise skip the crop (never fail the job).
5. Order the corners TL, TR, BR, BL (by min/max of x+y and y−x).
6. `src = cv.matFromArray(4,1,cv.CV_32FC2,[…])`, `dst = [0,0, w,0, w,h, 0,h]`, with w/h from the edge lengths.
7. `M = cv.getPerspectiveTransform(src, dst)`; `cv.warpPerspective(img, out, M, new cv.Size(w,h), cv.INTER_LINEAR, cv.BORDER_REPLICATE)`.
8. Delete `contours`, `hierarchy`, every `get(i)`, `approx`, `src`, `dst`, `M`.

Return the detected corners so the UI can show them and let the user adjust them.
