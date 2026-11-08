# MX-1b: fader feel, multi-strip moves, touch/pen, polish part (Claude, Haiku 5.5)

Agent: Claude (Haiku 5.5)
Result: partial (follow-up: planning/queue/3438c-MX-1b2-input-trim-strip-lock-notes-pin.md)
Journey status: the Music mixer now moves faders precisely (fine drag, wheel, keys), moves selected strips together with one undo step, works with touch and pen, and shows max peak and clip count per strip. Input trim, strip lock, strip notes and pinning of chosen strips are NOT built yet.

## Commits (develop)
- 0011522 1.6.8 DAW: MX-1b cp1 2 4 6 (part) fader feel, multi-strip moves, touch/pen grab threshold, clip count and max peak, master pinned (Claude). Checkpoints 1, 2 and 4 and part of 6 share one commit: the Slider and Mixer edits interleave, so they could not be split without interactive staging.
- 9ad6400 1.6.8 DAW: MX-1b cp5 help and in-app check (Claude). Help page, screenshot, harness results.

## What was built, by checkpoint
- cp1 (fader feel): shared/mixerFeel.ts holds the pure rules. Ctrl/Cmd-drag fine (10% of pointer travel, re-anchors when toggled, no jump); Ctrl/Cmd wheel and Ctrl/Cmd arrow fine steps; wheel nudge (one undo step per run, ends after 350 ms idle); arrow keys and double-click reset kept. The taper is unchanged (unity at 0.75 travel, +6 dB top, -inf bottom; tested). Each drag, key run or wheel run commits as ONE `batch` (or single `setTrack`) command.
- cp2 (multi-strip): store/mixerSelection.ts (view state, never saved). Click a strip name to select; Ctrl/Cmd/Shift adds. Moving a fader of a selected strip moves all selected by the same dB change, keeping offsets; each result clamps to the gain limits (-96..+24). Alt sets all selected to the same value. Temporary group suspend: NOT built. Groups in 1.6.8 only route (they do not link fader or pan moves), so there is nothing to suspend. Group linking is 1.6.12 (VCA/groups).
- cp4 (touch/pen/multi-touch): Slider now runs on pointer capture through dragBegin/dragMove. Grab threshold: touch 8 px, pen 3 px, mouse 0 (mouse click still jumps at once). touch-action: none on sliders stops a fader touch from scrolling the mixer. Each pointer id is its own drag; a second pointer on the same slider is ignored while one is active.
- cp6 (partial): per strip, a clip count (rising edges, reset on click), a max-peak readout that does not decay (reset on click), the existing peak-hold readout, and a visually hidden role=status live region announcing new clips. The master strip is sticky at the right edge of the mixer. NOT built: strip lock, strip notes (encrypted in protected profiles), pinning of chosen strips, the +12 dB option.
- cp3 (native input trim): NOT started. It touches the real-time audio thread and the protected-profile notes path needs encryption, both sonnet-only per CURRENT-RULES section 3. Moved to the follow-up.

## Codex decisions
- Split cp3 and the remaining cp6 items into 3438c (sonnet). Reason: model and rules (native RT, encryption). Planned follow-up holds the manager decisions (trim per track, `inputTrimDb`, lock stored in project, notes plaintext never persisted, pin as view state).
- Alt-drag semantics: Alt sets every selected strip to the same value (the addendum says "apply to all selected"); a plain drag keeps offsets.
- Fine drag re-anchors on Ctrl/Cmd press or release (no jump), absolute otherwise.
- Help page: corrected the sentence that said groups "share one fader" (buses have their own fader and only route).
- The map (docs/MAP.md) was regenerated (`npm run docs:map`), inventory counts changed by the new files only.

## Tests (verbatim counts)
- `npm run typecheck`: clean (no output from tsc).
- `node --import ./test/ts-hooks.mjs --test test/mixerFeel.test.ts`: 10 pass, 0 fail.
- `node --import ./test/ts-hooks.mjs --test test/trackMeters.test.ts test/mixerFeel.test.ts test/musicUi.test.ts`: 22 pass, 0 fail.
- `npm test` (full, before the last commit): `ℹ tests 2539`, `ℹ pass 2538`, `ℹ fail 0`, `ℹ skipped 1`.
- `npm run build`: ok (electron-vite build, renderer and main built).
- `npm run docs:map:check` was stale before regeneration; regenerated and included in commit 0011522.
- Not run: `npm run test:native` (no native change in MX-1b).

## In-app checks (planning/hw.ps1 check, real app, isolated temp data)
- planning/app/checks/mx1b-fader-feel.mjs at 1280x800, dpr 1: `pass` = twoSelected true, selectedMovedTogether true (both +0.2 dB after one ArrowUp keydown/keyup), unselectedUnchanged true, maxReadoutPresent true.
- planning/app/checks/mx1b-fader-feel-4k.mjs (3840x2160, dpr 1.5): same four assertions, all true.
- Screenshots: planning/app/shots/mx1b-fader-feel-1280x800-dpr1.png, planning/app/shots/mx1b-fader-feel-3840x2160-dpr1.5.png; help copy docs/help/music/images/mixer-fader-feel.png.
- Not verified in the app: Ctrl/Cmd fine drag, wheel, Alt, touch and pen (covered by unit tests of the pure rules, with synthetic pointer samples: touch below/above threshold, pen threshold, two pointers, fine re-anchor). Undo of a multi-strip gesture was not clicked in the app (the batch command is the same path as other mixer batches). Sticky master during horizontal scroll not exercised (only the 5-strip layout was shown). Real touch/pen hardware not tested on this machine.

## Deviations
- Task said one commit per checkpoint; cp1, 2, 4 and part of 6 are one commit (reason above).
- Task says "Model: haiku" but the CURRENT-RULES sonnet rule applies to the native/protected parts; those were not started.
- Harness check files are under planning/ (gitignored, as the other checks).

## Follow-ups
- planning/queue/3438c-MX-1b2-input-trim-strip-lock-notes-pin.md (sonnet): input trim (native), strip lock, strip notes (protected), pin chosen strips, +12 dB option, accessibility pass, 1280x800 and 4K checks, help.
- MX-1c (3435e2) checkpoint 3 (value entry) overlaps the fine/wheel/reset behaviour now in the shared Slider: it should add only typed exact value on top.
- Pre-existing: the help sentence about groups sharing one fader was wrong; fixed in this task.
