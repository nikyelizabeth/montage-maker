# AU-quantize — Audio quantize / beat detective (MX-14)

**Agent:** Claude  
**Lane:** A  
**Release:** 1.8.5  
**Result:** done (app harness paused: no in-app screenshots)

## What

"Audio quantize…" in the Music Studio audio-clip context menu (and Command Search, `music.audioQuantize`). It finds the hits (transients) in the clip, shows how far each moves to the grid, and applies the result as ONE undo step labelled "Audio quantize". Different from MIDI "Transform notes" (`noteTransforms`, untouched).

- **Pure planner** `src/shared/music/audioQuantize.ts`: `detectTransients` (cached onsets → marks inside the clip window, near-duplicates dropped), `gridLines` (project `TempoMap`, grid 1/4–1/32 + optional groove template reused from `GROOVE_TEMPLATES`), `planAudioQuantize` (strength 0–100%, pre-roll, equal-power crossfade overlap, minimum slice length, skipped transients with a plain reason, optional source-length cap). Output is an ordinary `MusicCommand` `batch` of `splitClip` / `trimClip` / `setClipFades`: no new model op, original audio unchanged, clip start and end do not move, no stretching (a slice is lengthened/shortened at its end only).
- **Dialog** `src/renderer/src/components/music/AudioQuantizeDialog.tsx` (shared Dialog / SegmentedControl / Slider): Grid, Feel, Strength, list of hits that would move (ms), Apply (one step), Undo. Hits come from the analysis already stored for the clip's Library song (`storedMusic` → Library IPC, sealed for protected items) and are held only in dialog state; nothing is written, so no new cache, no plaintext copy. Honest empty states: "No hits are stored for this song yet. Analyse it in the Library…", "No hits found inside this clip."; refused for stretched/processed clips and clips not from the Library.
- **Wiring:** command in `src/shared/commands.ts`, surface in `commandOrganisation.ts`, Arrangement context-menu item + registered command, held from automation via `HELD_ID` in `src/shared/automation/commandMeta.ts` (one word added; `docs/automation/exposed-commands.json` NOT changed), `docs/spec/2026-11-03-ui-command-map.md` row, `shortcut-snapshot.json` + `studioNav.test.ts` lists, feature inventory regenerated, MAP regenerated.
- RT: nothing here runs on or waits for the audio thread; no native change, no new analysis job (reuses stored onsets per the AU-contract review).

## Tests (real output)

- `node --import ./test/ts-hooks.mjs --test test/audioQuantize.test.ts` → 8 pass, 0 fail (fixtures: transients at 0.27/0.76/1.27 s land on the 1/8 grid within 1 sample at 100%; 50% moves halfway; 0% yields no command; the batch applies through the real `applyMusicCommand`; clip span unchanged; joins overlap by the 5 ms crossfade; too-close/edge hits skipped with a reason; groove offsets; source-length cap; invalid strength refused).
- `test/audioQuantizeRefusal.test.ts` → 1 pass.
- Required UI/command set: `test/studioNav.test.ts test/ui/qaUi.test.ts test/shortcutSnapshot.test.ts test/automation.test.ts test/uiSecurity.test.ts` all pass (first run of automation.test failed the reviewed allow-list for the new id; fixed by holding it).
- `npm run typecheck` clean; `npm run lint:boundaries` ratchet ok (only existing warnings); `npm run docs:map:check` current.
- Full suite: `node --import ./test/ts-hooks.mjs --test --test-reporter=dot ... test/*.test.ts test/*.test.tsx test/ui/*.test.ts` → one failure, `commands.test.ts` "the command map document lists every command id" (`music.audioQuantize missing`); fixed in the command-map doc, `test/commands.test.ts` then 29/29 pass. No other failures in the full run (the dot run showed a single X). I did not re-run the whole suite after that doc-only fix.
- `npm run build` ok.

## Journey status
No journey stage regressed (no existing command, shortcut or format changed). Persistence: none added (slices are ordinary clips; "optional saved groove/strength prefs" from the spec is not built).

## Not done / follow-ups
- **harness paused** (planning/NO-APP-HARNESS): no `planning/app/checks/*audio-quantize*.mjs` run and no screenshots; the dialog's Apply/Undo is covered at the model level only (batch through `applyMusicCommand`) plus type/DOM-free refusal test. A harness check (open a clip with stored analysis, Apply, Undo) should be added when the harness is un-paused. Kill-mid-write: slices are plain clips in one batch committed through the normal project save; no new write path was added, so the existing atomic-save recovery applies (not separately re-tested here).
- Help page is lane B (`AU-help-tutorials`); MAP and command-map doc already list the command.
- Deferred risk: patent PATENT-CHECKLIST §B.5 (beat slicing) — own code, private build OK; attorney packet before public (recorded in AU-contract).
- No UIREVIEW queued: it is a dialog from the clip menu, not a new primary screen (task's manager decision).
- Codex decision: hits come from stored Library analysis only (no new detector, per AU-contract review); a clip without stored analysis shows how to get it rather than running a new analysis job.
