# CA-podcast: podcast interview mode

Agent: claude
Result: done (preset + levels + chapters; camera export and publish stay 90-DEFERRED)

## What
Ctrl K > "Podcast interview..." (`podcast.open`, held from automation) opens a dialog in the Video Studio:
- **Speakers**: two slots; each picks one of the project's existing audio tracks (`AudioTrack.speaker?: 1 | 2`, additive optional field; picking also sets role `narration`). Empty slot says "No track yet"; a track with a missing file says so and nothing else changes. No capture engine, no recording, no audio service started.
- **Levels**: shared `podcast` loudness preset (-16 LUFS, -1 dBTP). "Measure mix" (existing `measureLoudness`) shows the predicted change; "Set podcast target" writes `render.audioMix.normalize` (one undo step). Per-speaker -1/+1 dB nudges (one undo step each, clamped to +/-12 dB).
- **Chapters**: one `m:ss Title` per line, seeded from the existing markers; the dialog previews add / rename / unchanged and the YouTube chapter rules; "Apply chapters" is a single `marker.*` batch (one undo step, existing markers are never removed). Chapters are ordinary markers, so they persist in the project and export as MP4/MKV chapters as before.

## Modules touched
- New: `src/shared/podcast/{preset,chapters}.ts`, `src/renderer/src/store/podcast.ts`, `src/renderer/src/components/podcast/PodcastDialog.tsx`, `test/podcast.test.ts`, `planning/app/checks/ca-podcast.mjs`.
- Small edits: `src/shared/types.ts` (`AudioTrack.speaker`), `src/renderer/src/store/mixer.ts` (editTrack patch type), `src/shared/commands.ts` (`podcast.open`), `src/shared/automation/commandMeta.ts` (held), `src/renderer/src/App.tsx` (mounts `PodcastHost`), fixtures `shortcut-snapshot.json` and `ui-feature-inventory.json` (regenerated).

## Decisions
- No `requires` feature stamp: `speaker` is ignored by older builds and the track stays an ordinary narration track.
- Per-speaker loudness measurement is not built: the existing measurement is per mix/clip, not per audio track. Speakers are balanced with manual dB nudges. Follow-up idea, not queued.
- Dialog (not a new workspace/screen) to reuse existing recording/track/mixer guards. Chapters are typed lines, not auto-detected from speech (CA-text-edit's TranscriptPanel is untouched).
- `podcast.open` stays held from automation; `docs/automation/exposed-commands.json` unchanged.

## Tests (real output)
- `npm run typecheck`: clean.
- `node --import ./test/ts-hooks.mjs --test test/podcast.test.ts`: tests 5, pass 5, fail 0.
- UI gate set (`qaUi`, `shortcutSnapshot`, `automation*`, `uiSecurity*`, `podcast`): tests 118, pass 118, fail 0 (after adding `podcast.open` to the shortcut snapshot and the held list).
- Harness `planning/hw.ps1 check planning/app/checks/ca-podcast.mjs` @1280x800: `ALL PASS 13` (menu row, Ctrl K open, speaker mapping + narration, empty/missing slots, target -16 and undo, 3 chapters and one-undo removal, dialog readable in mirage/light/gray/hc).
- Full `npm test` was not run (not the last A feature of the stage); `npm run build` succeeded.

## Screenshots
`planning/app/shots/ca-podcast-{speakers,levels,chapters,mirage,light,gray,hc}.png`. Checked the Mirage shot by eye: layout fits at 1280x800, scrolls inside the dialog.

## Not done / deferred
- Camera multicam export and publish/hosting: 90-DEFERRED (per task).
- Help page and tutorial: lane B (task Must-not-touch docs/help). The user-visible feature therefore still needs its help page.
- "Reopen preserves markers" relies on the existing marker persistence; the harness does not do a close/reopen cycle.
- UI review queued: `planning/queue/CA-podcast1-UIREVIEW-CA-podcast.md`.
