# REVIEW-1.7.3 (Image for creators first slice)
Agent: Claude
Result: partial (1 HIGH open; FIX task named, manager places)

Scope: targeted security-first read of the creators slice entry points (main IPC in `src/main/index.ts` 2529-2613, `imageMerges.ts`, `imageThumbnail.ts`, `imageSocialTemplates.ts`, `shared/imageStudio.ts#checkImageExportTarget`). No commands run (typecheck/tests not needed: no code changed). This was a bounded read, not an exhaustive per-commit review; UI reviews of each tool already exist (UIREVIEW-IMG-*).

## Findings
### HIGH: renderer-supplied destination paths are not bound to a save dialog (manager check #4 fails)
- `image:studio-merge` -> `enqueueImageMerge(req)` (index.ts:2552) takes `dest` straight from the renderer request.
- `image:studio-thumbnail` (2590), `image:studio-social-export` (2610), `image:studio-social-open` (2606) take `dest` as an argument.
- The `*-save` handlers do show `showSaveDialog`, but nothing records the returned path; main never checks that `dest` came from a dialog this session. `image:studio-export` is fine (main calls the dialog and uses `res.filePath` itself).
- Existing guards: dest != source (case/slash-insensitive, merges check every source), extension matches format, `isProtectedPath(dest)` refused for merge and social, no overwrite of an existing file. Missing: thumbnail has no `isProtectedPath(dest)`; none of them refuse a dest inside app data / profile / key folders (`userData`, keyring, protected store); `mkdir recursive` creates folders.
- Impact: a compromised/buggy renderer could write a new image-extension file (a `.png/.jpg/.webp` that must not already exist) into the profile/data folders. Overwrite and source-overwrite are blocked, so no data loss; severity HIGH only because the owner's manager check demands the allow-set.
- FIX Id: `FIX-REVIEW-1.7.3-dest` (manager places; Lane A, Owns `src/main/index.ts`, `src/main/imageMerges.ts`, `src/main/imageThumbnail.ts`, `src/main/imageSocialTemplates.ts`, `src/shared/imageStudio.ts`, tests). Done when: main keeps a per-session allow-set filled only by `*-save` dialog results (consumed once); merge/thumbnail/social export/open refuse a dest not in the set; shared guard `checkImageExportTarget` also refuses paths under `app.getPath('userData')`; thumbnail also refuses protected dest; tests cover each handler with a forged dest.

## Confirmed
- Originals never overwritten (dest != source; new file only; `.part` then rename; existing dest refused).
- Protected sources refused for merge (sources), thumbnail (src), social (coverSrc): no plaintext leak path found.
- No network in merge/thumbnail/social sources (only an SVG xmlns string); merge ops header states no GPL stitchers/no OpenCV; no Lensfun found in the reviewed files.
- `docs/automation/exposed-commands.json` contains no image-studio commands (only pre-existing `sendTo.imageToLive`).
- Decoy: handlers are registered via the guarded `handle`; I did not individually re-verify the decoy allowlist for each new channel (left to QA-1.7.3 to run its decoy test).
- Not re-verified here (left to QA): merge licence table doc, bundled-only template fonts/assets, large-image budget tests.

## Deferred (still dark, 90-DEFERRED)
AI-assisted retouch/selection, warps, PSD, Lensfun: none introduced by the reviewed files.

## Not done
Per-commit review of every commit, licence table and template-asset audit, decoy channel test: not performed in this session.
