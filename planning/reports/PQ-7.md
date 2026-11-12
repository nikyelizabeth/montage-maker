# PQ-7: licence-clean release demo (1.6.9), checkpoints 1-2
Agent: claude
Result: partial (demo built and reachable; in-app harness check, native playback/render and screenshots moved to follow-up 3485b-PQ-7b-demo-harness-and-playback.md)

Journey status: the music journey is not changed in status. A new entry point exists (Help > What's new… > Open demo project), which opens an unsaved demo copy in Music Studio. No creator journey stage is marked complete on the strength of this checkpoint.

## What was done
- `src/shared/music/demoProject.ts`: `demoMusicSection()`. Generated only (no media files): 110 BPM, 4/4, eight bars, two instrument tracks, Keys (`builtin.keys`) and Bass (`builtin.bass`), each with one MIDI clip (chord arpeggio; bass roots). Passes `readMusic` and `validateMidiData` at build time.
- `src/shared/whatsNew.ts`: the four features listed in the dialog (instrument tracks, MIDI clips, pop-out windows, send feedback). Only built features are listed.
- `src/renderer/src/components/WhatsNewDialog.tsx`: shared Dialog with the list, Close and "Open demo project".
- `App.tsx`: `help.whatsNew` command; `openMusicDemo` loads the demo as a new project with no file path (unsaved; nothing on disk is overwritten), switches to Music Studio, shows the notice.
- Registry: `help.whatsNew` in `commands.ts` (Help menu, shortcut-free, Ctrl K), `menuModel.ts`, `menuItems.ts`, `commandOrganisation.ts` (tier advanced), `docs/spec/2026-11-03-ui-command-map.md`, regenerated `test/fixtures/ui-feature-inventory.json` (`npm run ui:inventory`), `docs/MAP.md` (`npm run docs:map`).
- Help: `docs/help/whats-new.md` and a link in `docs/help/README.md`. Its evidence line says the in-app check has not run yet.

## Commits
- b2e85398 1.6.9 platform quality: PQ-7 demo project checkpoint 1-2 (Claude)

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/demoProject.test.ts`: 3 pass, 0 fail.
- `test/commands.test.ts`: 19 pass, 0 fail (after adding the command to docs/spec/2026-11-03-ui-command-map.md).
- `test/uiReachability.test.ts`: 6 pass, 0 fail (after `npm run ui:inventory`: "inventory complete: no missing menu items or shortcuts").
- `test/help.test.ts`, `test/menuItems.test.ts`, `test/menuNav.test.ts`: 22 pass with demoProject, 0 fail.
- `npm run typecheck`: clean.
- `npm run lint:i18n`: OK (no new hard-coded strings in changed TSX against HEAD; WhatsNewDialog.tsx is new and not in that diff).
- `npm run build`: built (main, preload, renderer), no errors.
- Full suite (`node --import ./test/ts-hooks.mjs --test --test-reporter=dot ... test/*.test.ts test/*.test.tsx test/ui/*.test.ts`): one failure, pre-existing and unrelated: `test/ui/qaUi.test.ts` "controls: the scan counts raw controls outside ui/ ..." — `src/renderer/src/components/music/RenderMixDialog.tsx: 6 raw controls, allowed 4`. Not touched by this task; the same failure is recorded in earlier 1.6.9 commits.

## Not verified here (honest limits)
- In-app harness check of the dialog and demo copy (fresh profile, original unchanged, screenshots): not run. The harness runs through `planning/hw.ps1` / `powershell -File`, which agent sessions cannot run; moved to 3485b.
- Native playback and offline render of the demo: not run. Sound depends on the audio service on the computer; the dialog says so. Moved to 3485b.
- The demo has no protected/encrypted variant; protected-profile behaviour is not part of this checkpoint.
- Feature matrix (`docs/DAW-FEATURE-MATRIX.md`) not updated: no verified statement yet.

## Deviations and decisions
- Codex decision: the What's new demo is a separate music demo beside the existing C10 media demo (`src/main/demo.ts`), not an update to it, so the media demo is unchanged and the release demo can be shown without importing files.
- Codex decision: the dialog text is plain English strings, like the diagnostics dialog; `lint:i18n` checks changed files only.
- Dialog lists four features; the "Pop-out windows" and "Send feedback" items were chosen because their menu entries and tests already exist in this build.

## Follow-ups
- 3485b-PQ-7b-demo-harness-and-playback.md (harness check, native playback/render, screenshots, UI review step, feature matrix, final QA checkpoint).
