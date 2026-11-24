# POST-conform report

Agent: Claude
Result: done
Task: planning/CODEX-TASK.md (Id POST-conform, Release 1.8.9, lane A)

## What
Dialogue conform after a picture change: preview plan plus one-undo apply, on an additive picture-change map. It is NOT CF-conform (Library offline to online) and NOT frame-rate conform.

- `src/shared/music/dialogueConform.ts` (new, no imports): `PictureChangeMap` (insert/delete in old-picture samples), `parsePictureChangeMap` (caps, overlap/duplicate/zero-length refusal, unknown fields kept), `importPictureChangeMap` (only our JSON; EDL/XML/AAF/junk refused with a clear message, deeper formats are 90-DEFERRED / 1.8.9b), `mapSample`, `planDialogueConform` (pure preview), `applyDialogueConform` (new tracks, stale-plan and read-past-source refusals).
- `src/shared/music/model.ts`: optional `MusicSection.pictureChange` (validated in `validateSection`, empty omitted, `MUSIC_VERSION` stays 1), music commands `setPictureChange` and `conformDialogue` (moves/trims existing clips and consumes the map in the same step, so it cannot be applied twice; undo restores both).
- `src/renderer/src/components/music/DialogueConformPanel.tsx` (new, not ConformDialog): picture-change list, dialogue-track choice (defaults to tracks whose DME role is dialogue), live preview of every move/trim and a "Needs your review" list, Apply as one undo step. Shared `Dialog/Button/Select/TimecodeField/Checkbox` only.
- Registry command `music.dialogueConform` (held: Ctrl K only, Labs flag `labs.dialogueConform`, default off), organisation tier/surface, command-map doc row, shortcut snapshot, regenerated ui-feature-inventory, studioNav allow-list, MAP regenerated.

## Behaviour decisions (safest option)
- Clips a change falls inside, clips wholly in deleted picture, and clips with a stretch/offline process that would need trimming are NOT changed; they are listed for review (copy over delete, keep data).
- Only move and head/tail trim. No time-stretch, so no stretch backend and no GPL/new dependency.
- Source media never modified: only clip `start`, `sourceStart`, `length` change.
- Not in `exposed-commands.json`; no RT/audio-thread involvement; plan/apply run on the UI/main side; protected media is untouched (clip geometry only).
- Fence: `dialogueConform.ts` imports nothing; `ingest/conform.ts` and `ConformDialog.tsx` not touched.

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/dialogueConform.test.ts`: 9 tests, 9 pass, 0 fail (map, plan, trim, review, scope, apply/stale, parse refusals, import refusals, command additive/byte-stable/undo).
- CF-conform regression `test/ingest-conform.test.ts` + `test/conform.test.ts`: all pass (ran together with studioNav; the only failure there was the allow-list, fixed below).
- `test/ui/qaUi.test.ts test/shortcutSnapshot.test.ts test/automation*.test.ts test/uiSecurity*.test.ts test/dialogueConform.test.ts test/adrCues.test.ts`: 128 tests, 128 pass, 0 fail (after adding the snapshot entry).
- `test/commands.test.ts test/studioNav.test.ts`: 42 pass, 0 fail (after command-map row and allow-list entry; both failed first, as expected for a new command).
- `npm run typecheck`: clean. `npm run lint:boundaries`: ratchet ok; my first version added a dialogueConform/model type cycle, removed by making the module import-free.
- Not run: full `npm test` / `npm run build` (not the last commit of a stage; the manager/release gates run them).

## UI / accessibility / harness
Harness paused (planning/NO-APP-HARNESS): no app screenshots, not a blocker. Checked from code: shared components only; every control labelled; tooltips on actions; text 12px or more; remove/apply buttons use shared Button (24px+ hit); keyboard reachable in dialog order; error is `role=alert`; preview is `aria-live`; no motion; empty states present; long explanations kept out of the panel.

## Follow-ups / not done
- Help page for dialogue conform is lane B's (POST-help-tutorials, `docs/help/**`), not done here.
- Import UI (file picker) for `importPictureChangeMap` not added; the function is tested and exotic formats are 90-DEFERRED.
- Splitting a clip around a change (instead of review) is deferred; no follow-up queue file is written because the remaining items are covered by POST-help-tutorials and 1.8.9b.
- Tests already in the tree reading planning/ were not touched.

## Commits
See `git log` (single commit, subject starts "POST-conform").
