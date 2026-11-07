# DAW-D11b: sampler relink verified in the real app

Agent: Claude
Result: done
Journey status: the sampler journey now includes "relink a missing sample" verified in the real app (relink, undo/redo, save/reopen, Mix as WAV). Sampler under real WASAPI stays hardware unverified (see DAW-D10b).

## Commits
- b31bcdf cp1 `MM_TEST_PICK_SAMPLE` hook
- cp2/cp4/cp5 (this session): `planning/app/checks/claude-sampler-relink.mjs`, `docs/help/music/images/sampler-relink.png`, reference in `docs/help/music/sampler.md`
- cp3: `planning/app/checks/claude-sampler-protected-reopen.mjs`

## Real output
- Needed `npm run build` first (the harness runs `out/`); the first two runs failed against a stale build and an invalid fixture (instrument without `preset`), fixed in the check.
- `planning/hw.ps1 check planning/app/checks/claude-sampler-relink.mjs`: **12/12 passed**: Relink offered for the absent zone; relink registers the file as a source and points the zone at it; ranges/root/voices kept; Ctrl+Z restores the absent link in one step; Ctrl+Y relinks again; save and reopen identical; Mix as WAV accepted, job done, `{"size":576044,"peak":919406}` (24-bit, non-silent).
- `planning/hw.ps1 check planning/app/checks/claude-sampler-protected-reopen.mjs`: **9/9 passed**: sealed file holds no readable track/sample/source text; unlock keeps the sampler plan; lock/reopen works; file reads back with the same plan; no plaintext marker in profile data, scratch or TEMP app folders (`[]`).
- `npm run typecheck`: clean. `npm test`: tests 2505, pass 2504, fail 0, cancelled 0, skipped 1. `npm run build`: ok.
- Screenshot: `docs/help/music/images/sampler-relink.png` (also `planning/app/shots/sampler-relink-missing.png`).

## Notes and limits
- cp3 scope: sample audio files are the user's own files outside the project and were not copied into the profile; the scan covers the sealed plan, source names and ids, not audio bytes.
- Time modification (stretch without pitch change) is not built in 1.6.8 (manager decision); recorded here for the D11 report/feature matrix.
- docs/HANDOFF.md and docs/CHECKLIST.md not updated (no whole-stage close; qa-engineer not run).
- planning/* runner files were dirty on entry and not committed.
