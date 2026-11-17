# R12b-burn-audio-cd — Audio CD dialog + IMAPI2 burn
Agent: claude-opus
Result: done (cp1 simulated + real IMAPI2 image build PASS; cp2 real-disc burn UNTESTED: this machine has no optical drive and no owner-attended session)

## What and why
The task asks for an audio CD burn via Windows IMAPI2 and the mastering dialog that R12b-cd-ddp-mastering left for this task.

Touched modules: services (new `src/main/burnAudioCd.ts`, new `src/main/burnAudioCdIpc.ts`), main wiring (`src/main/index.ts` one register line), preload (`window.api.audio.audioCd`), renderer (new `components/music/burnAudioCdDialog.tsx`, App state + command binding), shared command registry (`commands.ts`, `commandOrganisation.ts`, `menuModel.ts`, `store/menuItems.ts`: one new id `music.audioCd`), help. No native, audio-engine, RT, project-format or job-queue change. Files outside `Owns:` (index.ts, preload, App.tsx, the four registry files, package.json script, cd-master.md, README/COVERAGE) carry only the wiring a menu command and an IPC surface need (CURRENT-RULES 6: commands go through the shared registries).

- `burnAudioCd.ts`: `prepareAudioCdBurn(cue)` re-runs `verifyCdImage` (structure + MD5) and plans IMAPI2 tracks with the pure `planAudioCdBurn`: each track is a byte range of the BIN from its INDEX 01 to the next INDEX 01. IMAPI2's raw creator has no INDEX 00 or CD-Text API and always uses a 2 s first pregap, so: gap silence plays at the end of the previous track (warning), a longer silent first pregap is burned as 2 s (warning), audio hidden before track 1 is refused (it would be lost). ISRC + UPC/EAN go to IMAPI2 (subcode Q).
  The COM work runs in a short-lived Windows PowerShell child (`BURN_SCRIPT`, written with the plan JSON to a fresh temp folder, removed afterwards). A small C# `RangeStream : IStream` feeds IMAPI2 a read-only range of the BIN (no per-track copies on disk) and reports progress from bytes read. Disc-at-once via `MsftRawCDImageCreator` + `MsftDiscFormat2RawCD`, sector type P-W raw, else PQ-only. **Blank media only** (`MediaPhysicallyBlank`); the script never erases. Album too long for the disc is refused (`LastPossibleStartOfLeadout`). Cancel kills the child only before the `writing` phase. One burn at a time. Modes: `drives` (read-only query), `image` (builds the IMAPI2 result image without a drive — the dry run the tests use), `burn`.
- `burnAudioCdIpc.ts`: `music:cd:addTracks | writeImage | openImage | drives | burn | cancel` + `music:cd:burnEvent`. Gated by `musicStudio` or test hooks. The window never names a path: dialogs run in main and the window holds random tokens (session map, capped). Album text is capped and numbers clamped (`readCdAlbumRequest`); `writeCdImage` re-checks the Red Book. **Write image and Burn are refused while a protected project is active** (plaintext PCM; same rule as MIDI/mix export), re-checked after the folder dialog. Harness hooks (test hooks only): `MM_TEST_CD_TRACKS`, `MM_TEST_CD_OUT`, `MM_TEST_CD_IMAGE`.
- `burnAudioCdDialog.tsx` (File › Export › Audio CD…, `music.audioCd`, Music + Combined): album title/performer/UPC/file name; tracks (Title with file + length as hint, Pregap/Gap, Crossfade, ISRC, ↑ ↓ ×); live `checkRedBook` issues (errors disable Write image); Write image… / Open image…; CD writer select (IMAPI2 query, ⟳), Burn CD (only with a blank disc in a raw-capable drive), progress bar with phase, Cancel only while preparing; Escape/Close disabled while burning. A crossfade disables and drops the gap (so no "gap is ignored" warning for a field the user cannot edit).

## Commits
- cp1 `767acb41d` IMAPI2 burn path + simulated tests (+ opt-in `npm run test:imapi2`).
- cp2 (final): IPC, dialog, command/menu, help, harness, report.

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/burnAudioCd.test.ts`: tests 7, pass 6, skipped 1 (the real IMAPI2 test is opt-in).
- `npm run test:imapi2` (MM_IMAPI2_TESTS=1, real Windows IMAPI2, no drive needed): tests 7, pass 7, fail 0. Output: `IMAPI2 image: {"phase":"image","startOfLeadout":1237,"imageBytes":74999376,"readBytes":0,"sectorType":3} plan sectors: 1237` and `IMAPI2 drives: {"ok":true,"drives":[]}`. So the custom IStream is accepted by AddTrack, ISRC + catalog are accepted, the lead-out equals the plan, and IMAPI2 reads track audio lazily (during WriteMedia), so the progress bar follows the real write.
  - Found while running it: IMAPI2 rejects the 12-character ISRC (`0x80070057` at `isrc 1`) and accepts the hyphenated `CC-OOO-YY-NNNNN` form; the script tries the plain form, then the hyphenated one.
- `npm run typecheck`: clean.
- Harness `planning/app/checks/r12b-burn-audio-cd.mjs` (hw.ps1 check, built app, desktop mode): **passAll** — menu item opens the dialog; 4 files added, the 48 kHz one shows `Error Track 3 must be 44.1 kHz, 16-bit stereo…` and Write image is disabled; after removing it and setting title/performer/UPC/ISRC/1 s gap/0.5 s crossfade, Write image writes `Album.bin|Album.cue|Album.md5|Album.pq.txt` (real files read back: `CATALOG 0036000291452`, `TITLE "Night Drive"`, `ISRC GBABC2600001`, `INDEX 00 00:08:00 / INDEX 01 00:09:00`, crossfaded track 3 `INDEX 01 00:15:37`); CD writer list = real IMAPI2 query → "No CD writer found", Burn CD disabled; dialog fits the window, no horizontal scrolling, row buttons inside the dialog.
- Full `npm test` + `npm run build`: see "Final checks".

## Final checks
- First full `npm test`: tests 5606 / pass 5592 / fail 5 / skipped 9. All five were registry fixtures for the new command plus one architecture rule: `repository UI layer allowlist` (the view called `window.api` directly → moved into new `store/audioCd.ts`), `the command map document lists every command id` (row added to docs/spec/2026-11-03-ui-command-map.md), `shortcut + menu path snapshot` (`music.audioCd` entry added to test/fixtures/shortcut-snapshot.json, File > Export), `video commands are hidden in Music Studio…` (studioNav working-DAW-command list gets `music.audioCd`), `inventory: no registered command is missing` (`npm run ui:inventory`: 345 commands, no missing menu items or shortcuts).
- Re-run of those 5 files: tests 57, pass 57, fail 0.
- Final full `npm test`: `ℹ tests 5606 / ℹ pass 5597 / ℹ fail 0 / ℹ skipped 9`, exit code 0.
- `npm run build`: ok (only the existing INEFFECTIVE_DYNAMIC_IMPORT warnings). `npm run typecheck`: clean. `npm run docs:map`: 2437 files. `npm run help:offline:gen`: 122 pages.
- The harness shots were taken before the view → store move; that change only moves the same calls into a store wrapper (no rendering change).

## Checkpoint 2 — real disc
UNTESTED. This machine has no optical drive (`IMAPI2 drives: {"ok":true,"drives":[]}`), and a real burn needs the owner present with a blank CD-R (MM_REAL_DISC_TESTS=1, owner-attended, never in npm test). What to run when the owner has a drive: open the dialog in a dev build, write an image, insert a blank CD-R, Burn CD; then play the disc and compare track starts with `Album.pq.txt`. No real-disc test code was added because a burn cannot be undone and there is no drive to develop it against; the simulated runner + real IMAPI2 image build cover everything up to `PrepareMedia/WriteMedia`.

## UI self-review (shots vs design standard; no mockup exists for this dialog)
Shots: `planning/app/shots/r12b-burn-audio-cd-error-mirage-1366x768.png`, `…-written-{mirage,light,hc}-1366x768.png`; help copies in docs/help/music/images.

| Point | Result |
| --- | --- |
| Shared components only (Dialog L, TextField, Select, Button, IconButton, Badge, Notice, ProgressBar) | yes; no raw controls or colours; inline styles are layout only |
| First run fixed: rows overflowed the dialog (scrollbar, × hidden) and the Title label wrapped | fixed (minmax(0, …) grid, file + length moved to the field hint); harness now asserts no horizontal scroll |
| Errors vs warnings | Badge "Error"/"Warning" text, not colour only; Write image disabled on errors |
| Mirage / Light / HC | readable in all three; HC borders visible on all fields |
| Fits 1366x768 with 4 tracks | yes (dialog bottom inside the window) |
| No explanation paragraphs | one empty-state hint line only; details live in the help page |
| Differences / follow-ups | per-track performer, songwriters and a hidden track are not in the dialog (help Limits); 100-200 % scale and the other 4 themes not shot (medium task: self-review with 3 themes as in earlier R12b tasks) |

## Help
New `docs/help/music/burn-audio-cd.md` (steps, what the disc holds table, limits: Windows only, real disc untested, no CD-Text/INDEX 00/hidden track, protected projects); `cd-master.md` banner replaced by the menu path and its "no menu entry" limit replaced; README Export links; COVERAGE row; offline help regenerated (122 pages); docs/MAP.md regenerated (2436 files).

## Decisions
- Raw disc-at-once (not track-at-once): TAO would put 2 s gaps between all tracks and break crossfades.
- Gaps become trailing silence of the previous track, not refused: running time and audio are identical; only the player's countdown differs. Hidden pregap audio is refused rather than silently dropped.
- Never erase: a non-blank disc is refused (data safety); no "erase CD-RW" option was added.
- Cancel only before writing: killing IMAPI2 mid-write ruins the disc.
- Writing/burning refused for protected projects (plaintext output), as for other plaintext exports.
- `npm run test:imapi2` added to package.json (opt-in env runner, same pattern as `test:asio:real`); the real IMAPI2 test is not in plain npm test.
- No automation/exposed-commands change: `music.audioCd` is not exposed.

## Manager: delete
none

## Follow-ups
None written as a task file. For the owner: run one real-disc burn when a drive is available (see "Checkpoint 2"). Possible later polish (not queued): per-track performer/songwriter and hidden track fields; CD-Text would need a non-IMAPI2 writer.
