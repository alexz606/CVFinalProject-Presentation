# Example 03: adaptiveThreshold under uneven lighting

**What good looks like**: when lighting varies across the image (a typical phone photo of a print), use
`cv.adaptiveThreshold` (doc `../../docs/07-adaptive-threshold.md`) rather than one global threshold.

The test builds a gray image whose background brightness ramps from 30 (left) to 230 (right), with dark marks
drawn 25 levels below the local background, so every mark is dark relative to its surroundings. It then
compares global Otsu thresholding with adaptive thresholding (`ADAPTIVE_THRESH_GAUSSIAN_C`, `THRESH_BINARY_INV`,
blockSize 31, C 10). Adaptive must find more than 95 % of mark pixels with less than 2 % false positives, while
Otsu misses every mark on the bright side (recall about 0.7).

**Lesson from running it:** a mark that touches the image border is partly missed. The border is extended
by replication, so the local neighbourhood is full of mark pixels. Keep crop margins or pad the image (`cv.copyMakeBorder`)
before thresholding near edges.
