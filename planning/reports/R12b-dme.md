# R12b-dme — dialogue / music / effects stems (1.6.12)

Agent: claude-opus
Result: done

## What and why
Film and video post wants three stems by role: Dialogue, Music, Effects. This extends the DAW-D17b stems path, the same way `tracks`/`groups` work; nothing was rewritten.
- `src/shared/music/dmeRoles.ts` (new, pure): `DmeRole`, `DME_ROLES` (stem order), `DME_LABEL`, `DME_FIELD = 'dmeRole'`, `parseDmeRole`,
  `dmeRoleFromName`, `isCombinedSection`, `dmeRoleOf(section, trackId) -> { role, reason }`, `groupByDmeRole`, `setDmeRole` (pure tag/clear, for a later picker).
  A track's role is decided by the first rule that matches:
  1. its own `dmeRole` tag;
  2. the nearest folder or group bus with a tag;
  3. a role word in its own name, then in the folder/group names above it;
  4. **Combined auto-map** (cp2): the section has a `combined` bridge flag and every clip of the audio track has `media.kind === 'project'` (video-side media), so the track is dialogue;
  5. otherwise music.
- `src/shared/audioRender.ts`:
  - `StemMode` now includes `'dme'`, and there is a new `STEM_MODES` list. The request validator uses the list (unknown modes are still refused).
  - `StemPlanItem.role?` is new.
  - `planStems` mode `dme` gives `Mix - 01 Dialogue`, `02 Music` and `03 Effects`. The numbers are fixed per role: an empty role has no file and the others keep their numbers. `00 Master` stays optional. Every audible track lands in exactly one stem.
- `src/shared/exportGoals.ts`:
  - The Stems goal has a new destination, "Dialogue, music, effects" (WAV 24).
  - The new `stemModeText` is used by `audioSummary` and `mixSummary`.
  - `mixRenderRequest` passes the mode through.
  - The Stems card blurb now reads "One file per track, group or role".
- `RenderMixDialog.tsx`: new Export as option "Stems: dialogue, music and effects".
- Main (`startStemRender`) needed no change: it already passes `stems.mode` to `planStemVariants`. Every format of the batch, encryption (`.mmenc`) and the batch cancel/fail rules apply unchanged.
- Project format: additive only. `dmeRole` is an optional track field, kept like every unknown key. There is no migration and no version bump.

## Checkpoints
1. Role tags + DME export. Done: the stems are labelled 01 Dialogue / 02 Music / 03 Effects in file names and job titles. Tests pass.
2. Combined auto-map. R13-combined-model is done (planning/reports/R13-combined-model.md). In a Combined fixture, the track with all clips from video media maps to Dialogue (test "Combined auto-map").

## Decisions
- Owns was narrowed to the audited symbols outside the globs: `audioRender.ts` (StemMode, STEM_MODES, stemsValid, planStems, StemPlanItem.role), `exportGoals.ts` (stems where, stemModeText, summaries, mixRenderRequest), the `RenderMixDialog.tsx` option, and `test/exportMusicRoute.test.ts`. In that test, the frozen pre-3511c reference passes `dme` through; the old two modes map exactly as before, and the count is 8 destinations, not 7.
- Default role: music. In a music section, instruments, MIDI and plain audio are music. Words like "vocal"/"vox" are not dialogue words, because a sung vocal is music.
- No role picker UI in this task. Setting a tag needs a `setTrack` field in `model.ts` (not owned) and a mixer menu (`Mixer.tsx`). Users set roles today with track or folder names, and that is documented. A saved `dmeRole` is honoured. The follow-up is proposed below.
- The native null tolerance is stated per stem count. Each file is rounded to 24-bit separately (±0.5 LSB), so N stems can differ from the mix by up to floor((N+1)/2) LSB: 2 LSB for three stems. The existing two-stem test's 1 LSB is the same bound. The first run measured exactly 2.
- Names are neutral (Dialogue/Music/Effects, DX/MX/FX as plain words). No trademarks. Patent: none known.

## Tests (real output)
- `npm run typecheck`: clean (twice: after code, after the blurb).
- `node --import ./test/ts-hooks.mjs --test test/dmeRoles.test.ts`: tests 6, pass 6, fail 0.
- Related tests (exportGoals, audioRender, stemVariants, exportNormalView, exportMusicRoute, audioStems, exportVersions, audioEncode): 53 tests, 52 pass, 1 fail. The failure was `exportMusicRoute` "stems/dme/smaller", because the frozen reference did not know `dme`; the count assertion then read 48 vs 42. I fixed the test as described under Decisions, and the rerun gave 6/6.
- Real engine: `node --import ./test/ts-hooks.mjs --test test/native/dmeStemsNative.test.ts` gave 1/1. Output:
  `DME stems null test: Mix - 01 Dialogue.wav | Mix - 02 Music.wav | Mix - 03 Effects.wav; max |sum(stems) - mix| = 2 LSB (24-bit, bound 2), mix peak 3899699`.
  The setup is two tracks in a "Dialogue" folder, a piano with a post-fader aux send, and a "Door SFX" track with a pre-fader send. The first run asserted ≤ 1 LSB and failed at 2 LSB; see the tolerance decision above.
- `npm run docs:map`: regenerated (2429 files) and committed with the code.
- `npm run build`: ok.
- Full `npm test`: tests 5590, pass 5582, fail 0, cancelled 0, skipped 8 (exit code 0).

## In-app check
`powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/r12b-dme.mjs` gave **passAll true**, both before and after the blurb change and rebuild. The fixture has three MIDI tracks named Narration, Piano and Door SFX.
- whereOptions: "One file per track", "One file per group", "Dialogue, music, effects".
- normalSummary and advSummary: "WAV 24-bit · dialogue, music and effects · whole song".
- exportAs: "Stems: dialogue, music and effects".
- stemCount: "3 files"; fits (right edge 1056 ≤ dialog right edge 1101).
- jobs: done ×3, titled "Stem 01 Dialogue", "Stem 02 Music" and "Stem 03 Effects".
- stemFiles: `Mix - 01 Dialogue.wav|Mix - 02 Music.wav|Mix - 03 Effects.wav`. ffprobe reads each as pcm_s24le, 48 kHz, 4 s.

Shots: `planning/app/shots/r12b-dme-normal-mirage-1366x768.png` and `r12b-dme-advanced-{mirage,light,hc}-1366x768.png`.

## UI self-review
This is a small change: one option in an existing select plus one destination in an existing goal. It adds no new screen, so there is no UIREVIEW task. I compared the shots with the same dialog's existing stem options (the R12b-stems-midi shots):

| element | expected | app | status |
|---|---|---|---|
| Export as option | same Select, label style "Stems: …" like the other two | "Stems: dialogue, music and effects" | ok |
| file count | beside Export as, same chip | "3 files" | ok |
| Normal Where | same Select; label in sentence case like "One file per group" | "Dialogue, music, effects" | ok |
| Stems card blurb | says what the goal makes | "One file per track, group or role" (updated) | ok |
| footer/summary | the same line in Normal and Advanced | identical | ok |
| Light / HC | readable, visible borders | yes (HC outlines on selects/buttons) | ok |
| width at 1366x768 | inside the dialog | select right edge 1056 < 1101 | ok |

## Help
- New page `docs/help/music/dme-stems.md` with steps, the file table, the role rules and word lists, Combined, Limits, and real shots `images/dme-stems-{normal,advanced}.png`.
- `export-wav.md` Stems section links to it, and so does the help README.
- COVERAGE has a new R12b-dme row. Offline help was regenerated (120 pages; `music-dme-stems` included).
- This is a new option of the existing export journey stage (J1 export), not a new stage, so no tutorial is needed.

## Commits
- 0ab7daa30 cp1+cp2 code + tests + MAP
- (this commit) blurb, help + images, COVERAGE, README, offline help, harness check + shots, report, log, task done

## Follow-ups (proposed; not queued: planning/queue* is in this task's Must-not-touch)
**R12b-dme-picker** (Lane A, Size small, Model sonnet, Patent: none known). Owns: `src/shared/music/model.ts` (setTrack `dmeRole`), mixer strip/header context menu, `src/shared/music/dmeRoles.ts`, help `music/dme-stems.md`.
1. `setTrack` accepts `dmeRole: 'dialogue'|'music'|'effects'|null`, validated with `parseDmeRole` (null clears it). Done when model tests pass, including for instrument tracks if allowed.
2. Add a mixer strip and track header menu item "Stem role ▸ Automatic (<role>) / Dialogue / Music / Effects", as one undo step and registered in the command registry (Ctrl K). Done when a harness check sets a role and the DME export follows it.
3. Help: drop the Limits line.

## Deviations / deferred risks
- Video clip audio that lives only on the video timeline, not in Music Studio, is not in these stems. Video-side audio stems are a separate pipeline (documented in Limits).
- Platforms: tested on Windows only. macOS/Linux are unverified; no platform-specific code was added.
