# R12b-snapshots: mixer snapshots / mix versions (MX-8)

Agent: claude-opus
Result: done

## Journey status
Music Studio mixing journey: a creator can now keep named mix versions in the project, compare them (A/B or a listed diff), go back to one in one undo step, and reuse a mix in another project. No existing journey stage changed (all tests green, export after recall equals the original export).

## What and why
- `src/shared/music/mixerSnapshotModel.ts` (new): store format + validation (`MusicSection.mixSnapshots`, v1; caps 32 snapshots, 64-char names, 2048 strips, 4M chars).
- `src/shared/music/mixerSnapshot.ts` (new): capture, recall plan, save / update / rename / remove, whole-mix A/B, per-strip A/B, `mixDiff`. A snapshot = per strip fader, pan, mute, solo, polarity, trim, solo-safe, output, sends, built-in inserts; master fader + inserts; VCA level/mute/solo. Recall is a batch of the ordinary mixer commands (one undo step, same validation as hand edits). Locked strips and strips a command refuses are skipped and reported.
- `src/shared/music/model.ts` + `musicModelComplexityHelpers.ts`: new `setMixSnapshots` command (validated; `null` removes the key), family `mixSnapshots`.
- `src/shared/music/mixerSnapshotTemplates.ts` (new): profile mix templates (strip names kept; applied by name; sends/outputs remapped by name).
- `src/main/mixerSnapshotTemplateStore.ts` (new) + `index.ts` registration + preload `audio.mixTemplates`: `mixtemplates.json` / `.enc`, same pattern as `trackPresetStore.ts` (sealed while profile encryption is on, plaintext removed, locked refused, damaged kept aside, symlink refused, decoy writes nothing).
- `src/renderer/src/store/mixTemplates.ts` (new), `components/music/snapshotPanel.tsx` (new, Snapshots menu), `Mixer.tsx` (menu + `music.mixAb` registration), `styles.css` (`.mixsnap*`, tokens only).
- Command `music.mixAb` "Switch mix A/B" (`commands.ts`, `commandOrganisation.ts` secondary tier, Ctrl K); `docs/spec/2026-11-03-ui-command-map.md`; `test/fixtures/shortcut-snapshot.json`; `test/studioNav.test.ts` list.
- `docs/automation/exposed-commands.json`: `music.mixAb` added (reversible project edit, one undo step, same class as the exposed `music.addVca`). **Manager: automation is a sensitive path; please confirm this exposure.**
- Help: `docs/help/music/mixer-snapshots.md` + real harness shot `images/mixer-snapshots.png` (Light, 1366x768); README + COVERAGE rows; offline help regenerated; UI inventory regenerated; MAP regenerated.

## Codex decisions
- Owns was narrower than the feature needs (it listed only `mixerSnapshot*` / `snapshot*` paths). The safest complete form also needed the model command, the Mixer hook-in, the main template store, preload bridge and renderer store; each touch is minimal and follows existing patterns (VCA `setVcas`, `trackPresetStore`). Task header has Overlap-ok.
- "Import templates with protected unlock" built as profile mix templates, not "open another project file": opening another project goes through `openProjectFile`, which resets the MIDI host, project generation and recording domain of the open project (would break a running take). Protected rule: a template from a protected project is stored only sealed (profile encryption on; else refused, nothing written), a template saved without an explicit "not protected" flag is stored protected, a protected template is applied only to a protected project, and locked = nothing read or written.
- Hosted plugin slots are not part of a snapshot (plugin state blobs are large and have their own relink rules; strip presets carry them). Listed under Limits.
- Applying a template with no strip name in common is refused (it would otherwise change only the master).
- No senior-engineer review: the template store copies the reviewed `trackPresetStore` pattern line for line; QA at stage end.

## Tests (real output)
- `test/mixerSnapshot.test.ts` 9/9, `test/mixerSnapshotTemplates.test.ts` 7/7 (incl. two protected-path tests: refused without profile encryption with nothing written; encrypted store has no plaintext of names/levels; locked refuses list and save), `test/trackPresetStore.test.ts` 7/7, musicModel + dispatch helpers + vca 32/32.
- `npm run typecheck`: clean.
- Full `npm test`: tests 5476, pass 5468, fail 0, skipped 8. (Earlier runs failed on pins I then updated: studioNav DAW list, shortcut snapshot, command map doc, automation exposed list, UI-layer ratchet - the panel called `window.api` directly, moved into `store/mixTemplates.ts`. `timecodeSyncSettings` loopback failed once under load and passes alone and in the final full run.)
- `npm run build`: ok.

## In-app checks
`planning/app/checks/mixer-snapshots.mjs` passAll at 1366x768 and 1440x900 (desktop mode, fresh isolated profile):
save "Rough" stored in the project; Left fader -13.85 dB; Compare lists exactly "Left | Fader | -13.8 dB | 0.0 dB"; Recall puts Left back to 0 dB; exported mix after recall L -15.0519 / R -15.0517 dBFS = baseline exactly; one Ctrl Z takes the recall back; A/B: B keeps the mix, Right -7.24 on B, A gives 0 dB, B gives -7.24 again; Save as template lists 1 template, Apply restores Right to its saved level. Panel opaque and inside the window in all 7 themes.
Shots: `planning/app/shots/mixer-snapshots-<theme>-<size>.png` (7 themes x 2 sizes); read: mirage (before the alignment fix: centred rows, fixed), light, hc.

| element | expectation | app | state |
|---|---|---|---|
| Panel rows | left aligned like other menus | first shot centred (inherited `.mx-tools`) | fixed (own `.mixsnap` styles) |
| Snapshot row | one row per snapshot | buttons wrapped to 2 rows at 352 px | fixed (panel 440 px, rows fit) |
| Compare table | readable in every theme | readable light/hc/mirage | ok |
| Summary "Snapshots" | discoverable | plain-text summary like "..." | for UIREVIEW 3712f1 |

## Deferred risks
- When a profile turns encryption on, an existing plaintext `mixtemplates.json` (unprotected templates only) is sealed at the next template save, not at once (same as `trackpresets.json`).
- Per-strip A/B only from the Snapshots menu with one strip selected (no button on the strip itself).

## Follow-ups
- planning/queue/3712f1-UIREVIEW-R12b-snapshots.md (Status: ready).

## Commits
- 614e40ac4 cp1 snapshot store + A/B + diff + undo
- cp2: this commit (see git log)
