# Contract: page ↔ restore worker messages (example)

Owner: webassembly-expert. Consumers: frontend-engineer, qa-test-engineer. Status: example for the knowledge base; the real contract lives in `docs/contracts/worker-protocol.md`.

## Rules

- Every request has a unique integer `id`. Every reply carries the same `id`.
- Images travel as transferables (`ImageBitmap` in, `Blob` out). The sender's object is unusable after sending.
- The page times out a job after `timeoutMs` (default 60000) with no `progress` or `result`, then terminates the worker and starts a new one.

## Page → worker

| type | field | type | required | meaning |
|---|---|---|---|---|
| restore | id | integer | yes | job id |
| restore | bitmap | ImageBitmap | yes | the photo, transferred |
| restore | params | object | yes | see `pipeline-params.md` |
| cancel | id | integer | yes | job to drop if still queued |

```json
{ "type": "restore", "id": 7, "bitmap": "<ImageBitmap>", "params": { "scratches": "strong", "noise": 40, "sharpness": 30, "scale": 2 } }
```

## Worker → page

| type | field | type | required | meaning |
|---|---|---|---|---|
| ready | version | string | yes | opencv.js version from `getBuildInformation()` |
| progress | id | integer | yes | job id |
| progress | step | integer | yes | 1-based stage number |
| progress | of | integer | yes | number of stages |
| progress | label | string | yes | user-facing stage name |
| result | id | integer | yes | job id |
| result | blob | Blob | yes | PNG of the restored photo |
| result | width | integer | yes | output width in pixels |
| result | height | integer | yes | output height in pixels |
| error | id | integer | yes | job id |
| error | code | string | yes | one of `OUT_OF_MEMORY`, `BAD_INPUT`, `CV_EXCEPTION` |
| error | message | string | yes | developer message (not shown to users) |

```json
{ "type": "ready", "version": "4.12.0" }
```
```json
{ "type": "progress", "id": 7, "step": 2, "of": 4, "label": "Removing scratches" }
```
```json
{ "type": "result", "id": 7, "blob": "<Blob image/png>", "width": 2400, "height": 1800 }
```
```json
{ "type": "error", "id": 7, "code": "OUT_OF_MEMORY", "message": "Cannot enlarge 6000x4000 by 4" }
```
