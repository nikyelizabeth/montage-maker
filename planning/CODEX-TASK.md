## STATE (updated 2026-11-20 by claude-opus)
Last commit: e2e007b19 cp3 L5a-d; final commit = cp4 toolbar + MAP + report/log/follow-up
Done: cp3, cp4 (code; shots blocked), cp5
Next action: none here; in-app evidence (cp1, cp2, cp4 shots) continues in queue/0400z1mc-FIX-REVIEW-1.6.17-ml-c.md once electron.exe is restored
Failing: none (full npm test 6231 / 0 fail / 10 skip; build ok). Blocked: electron.exe missing after npm ci
Files in progress (uncommitted): none

# Task

Status: done
Model: opus
Agents: claude-opus
Id: FIX-REVIEW-1.6.17-ml-b
Release: 1.6.17
Lane: A
Size: small
Depends: FIX-REVIEW-1.6.17-ml (done, commits 6d67094e2..1937cab69); Electron binary present in this worktree (node_modules/electron/dist/electron.exe)
Owns: planning/app/checks/fix-1617-m1-ctrlk-generators.mjs, planning/app/checks/ce-clip-normalize.mjs, planning/app/shots/*, docs/help/video/clip-normalize-gate.md, docs/help/video/images/ce-clip-normalize-*, src/renderer/src/components/mediaLibraryToolbar.tsx, src/renderer/src/store/clipEdits.ts, src/renderer/src/store/generators.ts, src/shared/montage/clipLoudness.ts, src/shared/montage/generators.ts, test/*, planning/reports/FIX-REVIEW-1.6.17-ml-b.md
Must-not-touch: stable checkout/data, runner files, native/, encryption/keyring code
Tests: npm run typecheck; test/clipLoudness*.test.ts, test/generators*.test.ts, test/credits*.test.ts, test/menuItems.test.ts; full npm test + npm run build before the last commit
Common: COMMON.md

## Goal
Finish the in-app evidence and the cheap lows left by FIX-REVIEW-1.6.17-ml (report planning/reports/FIX-REVIEW-1.6.17-ml.md). The parent could not start the app: `node_modules/electron/dist/electron.exe` is missing in montage-maker-dev and `npm rebuild electron` was refused in the unattended session. Manager: restore the Electron binary first (npm ci / npm rebuild electron), or this task will be blocked the same way.

## Checkpoints
1. Run `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/fix-1617-m1-ctrlk-generators.mjs` (after `npm run build`). Done when it prints ALL PASS (Ctrl K "Insert colour bars" and "Insert credits roll" are enabled and add a generator clip).
2. Re-shoot the clip inspector Noise gate group (the Hold slider is gone since 6d67094e2) with planning/app/checks/ce-clip-normalize.mjs in Mirage, Light and High contrast at 1366x768; copy them over docs/help/video/images/ce-clip-normalize-{mirage,light,hc}-1366x768.png with `npm run help:shot`. Done when the three help images show Threshold / Attack / Release only, and the report has the board/app difference check for that group.
3. L5 leftovers, each with a small test: (a) a generator clip's `title` follows a generator edit (no stale "Countdown 5" after changing to 3); (b) Normalize loudness says it replaces a manual gain (undo restores it) or keeps the manual part â€” pick the safest, record it; (c) changing clip speed clears stored `loudness` (like trim/slip); (d) `normalizeSelectedLoudness` re-reads the selection after its await and skips refs that changed meanwhile. Done when each has a passing test.
4. L4 part 2: the Library Generators toolbar uses the shared Button + InfoTip instead of raw `<button>` + long `title`. Done when the toolbar renders through the shared components and one shot per theme (Mirage/Light/HC) shows no visual regression; if this changes the screen visibly, queue the UIREVIEW file per the UI reviewer rule.
5. Report, STATE, Status done, CODEX-LOG line.

## Manager decisions (made by FIX-REVIEW-1.6.17-ml, claude-opus)
- Gate hold: FFmpeg 9.0.2 agate has no hold. `holdMs` is reserved/dark: preserved if an older dev build stored it, never applied, not shown, ignored by `clip.setGate`. Export emits `agate=threshold:ratio=20:range=-24 dB:attack:release`.
- Preview gate: a real gate from Web Audio nodes (square â†’ 1-pole envelope with the release time â†’ step at the threshold â†’ 1-pole smoother with the attack time â†’ VCA), math in `previewGatePlan`, reference `simulatePreviewGate` checked against real FFmpeg (quiet within 6 dB, loud within 1 dB). Help says what you hear.
- Credits op size: `GENERATOR_JSON_MAX` (fits 500 rows of 2Ã—200 escaped chars); a batch with a single generator op may be up to 2Ã—GENERATOR_JSON_MAX + 64 KB (like the notes exception). Control characters are dropped from credits text.
- Segment keys: credits `credits2:<CREDITS_RENDER_VERSION>:<hash of cleaned spec>`, gradient `grad2:`.
- Cut-to-beat scene roll: the right scene's lane offsets move with the boundary so its cuts stay put; refused for locked lanes / edit-locked app scenes; an earlier move is capped by the smallest offset of the right scene's lanes that have clips (counted as refused when nothing fits). Extending the right scene's first clip head instead is NOT done (deferred).
- Credits crawl: the block is one frame wide; travel = 2 Ã— width; no extra SVG padding (canvas and SVG share one geometry). Fit timing reaches the full travel on the last frame.
- Not done here (recorded only): L2 MX5d GR text parse, L3 conform speeds < 0.25 silent in Chromium preview, L6 songBeats offset/trim check.
