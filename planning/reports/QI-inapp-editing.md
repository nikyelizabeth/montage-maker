Task: QI-inapp-editing · Result: partial

Changes:
- src/renderer/src/store/selection.ts: `window.__mmSel` hook (`set(keys)`, `get()`), same pattern as `__mmOps`, so scripts select clips by key instead of pixel clicks.
- planning/app/checks/k2-run.mjs (gitignored): switches to Advanced mode, selects via `__mmSel`, opens General > Clips, checks lane + diamond, clicks diamond. Fixture now has `kind: 'video'`.
- planning/app/checks/pa-run.mjs (gitignored): switches to Advanced mode, selects via `__mmSel`.

Root causes of the earlier failures: (1) the app opens in Quick mode, where the timeline is read-only and has no keyframe lane; (2) the K2 fixture clip was a photo (no `kind: 'video'`), so no volume diamond; (3) the diamond lives in Properties > General > Clips.

Commits: cc8f79c In-app checks: __mmSel test hook so scripts select clips without pixel clicks

Checks: typecheck clean. npm test: 1766 tests, 1765 pass, 0 fail. npm run build OK.

Deviations / open questions:
- Only K2 (lane, diamond, add keyframe) and PA (copy/dialog/paste/one-step undo) were run. Not run: ripple delete / frame trim / snapping, blade + select right, Project Notes, two-profile isolation, locked/hidden/decoy, protected project with notes, keyframe move/ease.
- PA "copy confirmed in the timeline note" FAILS (text not found in body.innerText); copy itself worked. Not investigated.
- No critical/high issue found, but most checks were not run, so Result is partial.
- Screenshots are k2-*/pa-* in planning/app/shots, not 163-qi-*.

Manual checks needed: the not-run list above; confirm the "Attributes copied" note appears.
