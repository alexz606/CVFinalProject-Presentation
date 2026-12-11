# Example 02: find a photo in a camera shot and flatten it

**What good looks like**: the official recipe (Canny → findContours → approxPolyDP → getPerspectiveTransform → warpPerspective, see `../../docs/04`–`06`) wrapped in a function that:
- returns `null` instead of failing when no 4-corner outline is found (the app then skips cropping),
- orders corners consistently (TL, TR, BR, BL) for **both** point lists,
- sizes the output from the measured edge lengths,
- deletes every Mat, including each `contours.get(i)`.

The test draws a bright tilted quadrilateral (a "print") with known corners on a dark "table". It then checks that the detected corners land within 3 px of the truth, that the flattened output is the expected size and is fully covered by the print, and that a blank image returns `null`.
