## STATE (updated 2026-11-18T19:20 by claude-opus)
Last commit: 4d4c19656 1.6.16 music: R14-fit-to-length-ui cp5 help page + shots ... (Claude)
Done: cp1, cp2, cp3, cp4, cp5 (Result: done). Runner autocheck 19:04 investigated: no committed code is wrong.
Next action: Manager: delete the untracked stray folder src/renderer/src/music/ (only file fitToLengthText.ts, imported by nothing; Grep finds no reference), then re-run lint:boundaries; after it passes set Status: done. No code fix is possible: the boundary inventory (scripts/module-areas.mjs inventory()) walks the filesystem, so the untracked file is counted, and the allowlist may not grow. rm was refused (1 attempt, per rule not retried).
Failing: lint:boundaries "FAIL new layer violation src/renderer/src/music/fitToLengthText.ts: renderer file is outside a known layer folder" (+ test "repository UI layer allowlist is current"), caused ONLY by the untracked stray file (planning/ALERT-A-stray-renderer-music-folder.md). typecheck exit 0.
Files in progress (uncommitted): none of mine except the stray src/renderer/src/music/ (never commit; Manager: delete)

# Task
Status: ready
Model: opus
Agents: claude-opus
Id: R14-fit-to-length-ui
Release: 1.6.16
Lane: A
Size: large
Depends: R14-music-remix-to-length
Overlap-ok: yes (manager 17:51: 1.6.16 priority; validated merge + tests decide)
Owns: src/renderer/src/**/FitToLength*, src/renderer/src/**/fitToLength*, src/renderer/src/store/musicAnalysis.ts, src/shared/commands.ts (fit-to-length commands only), src/shared/commandOrganisation.ts (fit-to-length rows only), src/shared/music/fitToLength*.ts (additive helpers only, e.g. rescalePlan), the Music Studio clip context menu and the Quick montage soundtrack menu (one menu entry each, through the shared registries), test/**/fitToLength*, docs/help/music/fit-to-length.md + images, docs/help/COVERAGE.md (fit to length row), docs/help/OFFLINE-INDEX.md (row), docs/help/music/README.md (row), src/shared/offlineHelpPages.generated.ts, planning/reports/UI-FEATURE-INVENTORY.md (row), test/fixtures/ui-feature-inventory.json (regenerated), planning/app/checks/claude-fit-to-length.mjs, planning/reports/R14-fit-to-length-ui.md
Must-not-touch: stable checkout/data; runner/release scripts; planning/queue-b; planning/queue-c; planning/queue-hold; native/; the planner rules in src/shared/music/fitToLength.ts (PATENT-CHECKLIST section E form: do not add weights, DP/shortest-path, edge-drag target, or timbre/harmony/segment sliders); montage/audio.ts curve code (done, tested against FFmpeg)
Patent: PATENT-CHECKLIST.md section E "Fit to length" â€” UI name must be exactly "Fit to length"; target typed or taken from the video length; variations listed; NO edge-drag of the clip end to set the target, NO segment/timbre/harmony sliders
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/fitToLength*.test.ts test/<new component test>.test.tsx; full npm test + build before EACH commit (manager note on the parent task); harness check claude-fit-to-length (all themes + 150 % + 1366x768 shots of the dialog)
Placed-from: R14-music-remix-to-length follow-up (claude-opus, 2026-11-18)
Cursor-suitable: no

# Goal
Make the finished "Fit to length" engine usable (parent commits ab283f311 planner, f30abd6ef Music Studio batch, d36f7e817 Quick montage equal-power pieces, b0d15197b request IPC `library:musicFit` / renderer `fitMusic`). One dialog, two entry points:
- Music Studio: right-click an audio clip whose media is a Library item -> "Fit to lengthâ€¦" (+ Ctrl K). Target = typed length (m:ss) or "to the end of the video" when the project has one. Result replaces the clip via `fitPlanCommand` (one undo "Fit to length").
- Quick montage / Video soundtrack: "Fit music to videoâ€¦" when the soundtrack is one song (else the entry is disabled with the reason in its tooltip). Target = the arrangement length (outputDuration). Result replaces `arrangement.music` by `fitMontagePieces` (one undo).

## Platform fit
- Reuses: shared Dialog, Button, SegmentedControl/RadioGroup, Badge, Tooltip/InfoTip ("?" popover for the explanation; no paragraphs), existing preview transport; renderer store `fitMusic` (no direct window.api in views); `planClips`/`nudgeSeam`/`fitPlanCommand`/`fitMontagePieces`.
- Registers: commands `music.fitToLength` (Music Studio clip) and `video.fitMusicToVideo` (soundtrack) in src/shared/commands.ts with Ctrl K entries; one context-menu entry each through the existing menu registries.
- Specialised: Music Studio edits clips in samples; Quick montage edits soundtrack pieces in seconds â€” the dialog is shared, only the apply step differs.
- Tests: component test (variations listed, labels/endings shown, nudge buttons enable/disable, Apply calls the right apply with one undo, errors shown); store test for both apply paths; harness check.
- New shared pattern?: no.
- Workflow: "my song is 3:40, my video is 2:05 -> make the song end with the video" in two clicks; Music Studio users fit a clip to a section length.
- Priority tier: Secondary (clip/soundtrack context menu + Ctrl K); never on the main toolbar.
- Map: ui:inventory rows for both entry points.

## Checkpoints
1. Plan rate: add `rescalePlan(plan, rate)` (pure, additive) so a plan made at the item's rate applies to a Music Studio section at another rate (round seams to samples, keep crossfade length in time). Done when a test shows a 44.1 kHz plan applied to a 48 kHz section renders the same seams (Â±1 sample) and `fitPlanCommand` accepts it.
2. Dialog `FitToLengthDialog.tsx`: target input (m:ss, validated) or the video length; "Find variations" -> `fitMusic(libraryId, {targetSeconds, from, to, pins})`; list of up to 4 variations (label, e.g. "1 cut", "Repeat Ã—2"; resulting length; ending "exact" / "fades out" / "N s silence"); per seam "â—€ beat" / "beat â–¶" nudge (`nudgeSeam` with the item's beats from `storedMusic`); "Keep this part" pins: mark a region on a simple strip of the song (bars shown) â€” click-drag over bars, NOT an edge drag of the clip. Busy and error states. Done when the component test passes.
3. Preview: "Play" on a variation plays the edited song from 4 s before its first seam (Music Studio: apply as a transient preview batch and revert on close/cancel, or play through the existing audition path; Quick montage: same through the preview). Cancel leaves the project byte-equal. Done when a store test shows cancel restores the exact previous section/arrangement and Apply leaves exactly one undo entry.
4. Entry points + commands registered (Ctrl K, context menus, disabled reasons). Done when the commands snapshot test is updated and the harness check opens the dialog from both entry points.
5. Help page docs/help/music/fit-to-length.md (what it does, rules in plain words: cuts/repeats only at 4/8-bar phrase starts with the same chord and level, intro/outro kept, pins, endings, nudge, undo), COVERAGE/OFFLINE-INDEX/README rows, regenerate offline help, real harness screenshots in every theme (Mirage, Studio, Hardware, Light, Gray, Pink, High contrast) + 150 % + 1366x768; Read the shots yourself; report. The UI review `planning/queue/0200a6b1-UIREVIEW-R14-fit-to-length-ui.md` is already queued (by the parent task): do not queue another. Done when full npm test + build pass.

## Manager decisions (already made in R14-music-remix-to-length)
- UI name "Fit to length" (Quick montage entry "Fit music to videoâ€¦"), from PATENT-CHECKLIST section E.
- Rules (hard filters, not weights): 4- and 8-bar phrases from the bar starts; first and last phrase never cut; jumps only between boundaries with the same chord label and bar levels within 3 dB; skips never cross a pin; ranking = |length - target| only; max 4 variations, distinct first edit preferred.
- Endings: within 10 ms = exact; longer = fade-out at the target (Music Studio equal power; Quick montage uses the piece's own linear fade-out); shorter = silence after the song's natural end.
- Seams = equal-power crossfades centred on the seam, half a beat clamped to 10-120 ms. Quick montage pieces carry `crossfadeShape: 'equalPower'`; older builds play them linear (project still opens).
- Music Studio apply refuses clips with a stretch, offline process or gain envelope (reason shown) and replaces the clip by pieces in one batch labelled "Fit to length"; the clip's own fade-in/out stay on the first/last piece.
- Fitting writes nothing: plans are positions only; the request reuses the stored analysis (detects first if none), protected items follow the library lock rules.
- Known limit: the bar-level pass runs in the main process after decode (~100 ms for a 10-minute song); move it into the detect worker if the profiler shows a stall.

## Binding rules (every task)
- Read docs/MAP.md + touched module README/contracts before code; narrow Owns; reuse shared registries/tokens.
- No protected plaintext on disk/shared cache; RT thread never waits on IPC/disk/locks/renderer; video-only never starts the audio service.
- No explanation paragraphs in the UI ("?" popover + help page); all themes + scales; taskbar-safe dialog.
- User-visible feature ships docs/help + COVERAGE + harness shots; UI review task queued.
- Commit after tests with "<release> <area>: <Id> ... (<Agent>)".


## Runner automatic check FAILED (2026-11-18T19:04:22)
After commit(s) 3342fef..4d4c196: typecheck exit 0, lint:boundaries exit 1. Log: planning/logs/autocheck-A-20261118-190416.log. FIX THIS FIRST (read the log), commit the fix, then continue the task. If the task is done, set Status: ready again until this passes.

