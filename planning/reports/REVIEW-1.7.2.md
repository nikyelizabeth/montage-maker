# REVIEW-1.7.2 — Image Studio core first slice

Agent: Claude
Result: done (0 critical, 0 high, 1 medium filed as FIX-REVIEW-1.7.2-ml, 2 low)

Method: read-only code review (no tests run; nothing was changed in src). Files read in full: src/main/imageStudio.ts, src/main/imageSyncEdits.ts, src/shared/imageStudio.ts, src/shared/imageBudget.ts; IPC block in src/main/index.ts (2504-2545), `handle`/`guardedHandle` (index.ts 1400, ipcGuard.ts 346); tests image-metadata-privacy and image-studio (decoy parts); ImageWorkspace.tsx export/metadata controls. I did not read imageQuickEdit.ts, the culling or keymap code or their tests line by line, so those points rest on the task reports and test names only.

## Acceptance checks
| Check | Result | Evidence |
|---|---|---|
| Originals never rewritten | PASS | `exportStill` refuses dest equal to src (case/slash-insensitive), refuses an existing dest, writes `<dest>.part` then renames; open path is in-memory only (imageStudio.ts 62-113, shared/imageStudio.ts 51-58). Test asserts original bytes unchanged. |
| Protected encryption intact | PASS | Protected sources refused for export (imageStudio.ts 81), no sidecar/.part left (test line 71-88); preview is an in-memory data URL; sync job holds edit stacks only, never bytes. |
| Nothing in exposed-commands.json | PASS | Only `sendTo.imageToLive` matches "image" (pre-existing, unrelated). |
| Decoy deny on image channels | PASS | `guardedHandle` denies any channel not in `decoyAllows` while a decoy is active; none of the image channels is allowed. Tests cover 3 of 5 channels (see low finding L2). |
| Flag-gated / dark | PASS | Every `image:studio-*` handler checks `devImageStudioFlag` (dev unpackaged only). |
| No network / no AI | PASS | No fetch/http/net.request in the image files; no AI features in this slice. |
| No GPL/Lensfun/RAW libs | PASS | package.json has no lensfun/libraw/dcraw/gpl entries; RAW/PSD/JXL not in `IMAGE_STUDIO_OPEN_EXTS`; exports are PNG/JPEG/WebP via the shipped sharp/libvips (no second pipeline: decoder is `images.ts#openImage`). |
| Opt-in-clear metadata rule | PARTIAL | Default keep and explicit strip are implemented and tested for the NO-EDIT path. The EDIT path silently drops metadata: finding M1. |
| Large-image budget honest | PASS | 100 MP cap, memory-share gate before work, sliced colour maths with event-loop yields, time budget reported with `console.warn`. |
| Keymaps Mirage-authored only | NOT VERIFIED here | Not re-read; relied on IMG-keymaps report/tests. |

## Findings
- **M1 (medium) — edited export silently drops metadata.** `applyQuickEdit` rebuilds the picture from a raw RGBA buffer (imageStudio.ts 48-59), which carries no EXIF/ICC/XMP, and the edit branch never calls `keepMetadata` (line 98-100). The UI promises "By default the new file keeps the picture's camera, GPS and other EXIF/IPTC/XMP tags" (ImageWorkspace.tsx 230). With a crop or adjust, the export loses them, and the ICC profile with them. It errs on the privacy-safe side but contradicts the manager's rule (no silent strip) and the UI text; the privacy test only covers the no-edit path. Filed as `planning/queue/1400z1a-FIX-REVIEW-1.7.2-ml.md` (carry EXIF/ICC with Orientation reset to 1; test with an edit stack). I did not fix it myself: it needs orientation handling and a test, not a tiny edit.
- **L1 (low)** stale comment at src/shared/imageBudget.ts 18 (says ~4,800 ms/MP / 6,000) while the constant is 250 ms/MP. In the FIX file.
- **L2 (low)** decoy tests assert only pick/open/export; `image:studio-pick-many` and `image:studio-sync` are not asserted. Runtime behaviour is correct (default-deny in `guardedHandle`). In the FIX file.
- Note (no action): the sync job's progress is a counter over a plan that is computed synchronously, so "progress/cancel" is cosmetic for large batches; acceptable because no pixels are processed there.

## Still dark / deferred (90-DEFERRED)
Layers, AI/recognition features, RAW/PSD/JXL, Lensfun/lens correction (owner LEGAL-lensfun decision pending), TIFF export, tiled editing beyond 100 MP, editing individual metadata tags.

## Gate
No critical/high. QA-1.7.2 may proceed; FIX-REVIEW-1.7.2-ml should land first (it is queued as 1400z1a, ahead of 1400z2).
