# POST-ADR report

Agent: Claude (Sonnet 5.5)
Result: done (code scope; real-mic recording and in-app screenshots untested, harness paused: see "Not done / untested")

## What was built (Labs flag `labs.adr`, default off; Ctrl K › "ADR cues…")
- `src/shared/music/adrCues.ts` (new): cue model (stable id, character, line, in/out in integer samples, status, takeIds, optional alignment), `parseAdr` validation (finite, ordered, bounded, no control characters, distinct ids), pure edits (`addCue`, `updateCue`, `removeCue`, `attachTake`, `setAlignment`), `cueWindow` (loop + punch for a cue with lead-in), and `estimateAlignment` (peak-envelope normalised cross-correlation; read-only on inputs).
- `src/shared/music/model.ts`: additive optional `adr` on the music section, validated through the optional-section list, new `setAdr` command (whole-list replace = one undo step; empty list or null removes the key so old projects resave byte-stable; cues may only reference takes the section holds). `MUSIC_VERSION` stays 1.
- `AdrCuePanel.tsx` (new): dialog with cue list (listbox, Up/Down, Delete), add-at-playhead, edit character/line/in/out (timecode fields, selectable fps), status, delete. Uses shared `Button`, `Dialog`, `TextField`, `TimecodeField`, `Select`.
- `AdrLoopControls.tsx` (new): "Record this cue" sets loop + punch to the cue window (ordinary `setLoop`/`setPunch` steps) then calls the existing `startRecording` / `stopRecording`; visible "Recording" indicator reads `useRecStrips` (the recorder's own status, no second flag); one-click Stop; new takes are attached to the cue. "Sync to original" compares two files decoded in memory only and stores a placement offset on the cue (undoable via `setAdr`); source media is never written.
- Registry: `music.adrCues` (commands.ts, commandOrganisation.ts), flag in flags.ts, host mounted in `MusicWorkspace.tsx` (one line, outside the stated Owns but required to mount), CSS in styles.css (tokens only), command map doc row, shortcut snapshot + UI inventory fixtures, `studioNav` allow-list entry.
- Nothing added to `docs/automation/exposed-commands.json`. No recordingStore/punch/recording/recordingProtectionCopy edits were needed: ADR takes use the existing sealed `TakeWriter` path and existing recovery, and cue text is kept only in the project section (never in the journal).

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/adrCues.test.ts`: 6 pass, 0 fail.
- recordingStore + recordingProtectionCopy + punch + recording + adrCues: 44 pass, 0 fail.
- `npm run typecheck`: clean.
- Task-mandated UI set (`qaUi`, `shortcutSnapshot`, `automation*`, `uiSecurity*`) + `commands`, `studioNav`: 155 pass, 0 fail (after fixing three genuine failures I introduced: raw file inputs needed the same-line `qa-ui-allow` marker, snapshot/command-map/inventory fixtures, studioNav allow-list).
- `uiReachability`: inventory fixture regenerated with `npm run ui:inventory`, 38/38 pass with commands + snapshot.
- Full suite run in alphabetical chunks with the dot reporter (the `npm test` output is cut off by the tool, so exit code 1 hid which tests failed): one failure of mine (hard-coded rgba fallback in my CSS, `appearance.test.ts` token coverage), fixed, then appearance passes. Remaining failures in the last chunk: `test/protectedStreams.test.ts` "registry: a response cut by a lock never completes" (`fetch failed: bad port`) and "ffmpeg decodes moov-at-end and faststart clips through the stream" (`leases released: 1 !== 0`). I did not touch that area and did not run them on a clean baseline, so I cannot prove they are pre-existing; they look environmental (blocked fetch port, ffmpeg). Needs a look before release.
- `npm run build`: succeeded. `npm run docs:map`: regenerated MAP.md (7 lines).
- Not run: `npm run test:native` (no native change).

## Not done / untested
- Harness paused (planning/NO-APP-HARNESS): no app screenshots, no all-themes screenshot review. UI judged from code and tests only. Accessibility: keyboard reachable via shared controls and listbox keys, labelled controls, tokens only, reduced-motion respected for the pulse; contrast/themes unchecked visually.
- Real microphone recording: untested (OWNER-PRESENT required). Recovery after a crash relies on the unchanged recordingStore (its tests pass).
- Sync-to-original stores an offset only; it does not move the take's clip. Estimate is coarse (64-sample blocks), mono, same rate, files up to 600 s. The take file must be chosen by the user, because there is no renderer-side accessor for a (possibly sealed) recorded take.
- Cues are not shown in help docs (lane B), and no UIREVIEW file was queued by me (manager places UIREVIEW-POST-ADR `2400b20`).
- The listed Owns did not include the CSS/fixtures/docs files I had to touch; all are small additive edits.

## Notes for the manager
- Patent note: ADR cue lists and envelope cross-correlation alignment are standard techniques; no FTO claim. Timebase: integer samples only, timecode derived with existing `timebase` helpers.
- Many unrelated dirty files in the working tree (baselines, other reports) were not committed.
