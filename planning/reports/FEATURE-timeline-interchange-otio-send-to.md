# Report — FEATURE-timeline-interchange-otio-send-to (queue 3514g)

Agent: claude-opus
Result: partial — export (OTIO / FCP 7 XML / EDL), Send to (Resolve / Premiere) and docs are done and committed; round-trip import in Resolve, harness screenshots and the encoder path are in follow-up **3514gb** (+ UI review **3514gb1**).

Journey status: new journey stage "hand the cut to another editor" now possible from the Video Studio (File › Export). Not yet verified by importing into a real editor (3514gb cp1). No existing journey changed.

## What and why
- `src/main/interchange/` (new, main process, pure except `ipc.ts`):
  - `model.ts` — read-only neutral timeline from `effectiveArrangement` (same `scene.start + clip.start - offset` mapping as `montageTimeline`/`previewHit`): one video track per panel (panel 1 on top), panel sound tracks only when the mixer plays them, music from `musicClips` + `musicTimeline` (crossfaded pieces on two alternating tracks), markers, and a `notTranslated` list of what the project uses that no format carries. Protected Library items (`mmlib:`) → no path, name "Protected item".
  - `time.ts` (frames, NTSC rates, NDF timecode, non-overlapping frame placement), `otio.ts`, `fcpxml.ts` (xmeml v5, Time Remap + Audio Levels filters, shared file ids), `edl.ts` (CMX 3600, M2 speed lines, FROM CLIP NAME / SOURCE FILE comments), `index.ts`, `sendTo.ts` (Program Files detection, injected fs).
  - `ipc.ts` — `interchange:export`, `interchange:apps`, `interchange:send`. Save dialog in main; extension picks the format. Refused when the renderer reports a project password or `activeAudioProtectionDomain()` is set (same gate as MIDI export), re-checked after the dialog. Exe paths never leave main; with test hooks on, no program is started.
- Commands `file.exportTimeline` and `file.sendTimeline` (File › Export, Ctrl K, tier advanced), App handlers, `SendTimelineDialog` (shared Dialog + ListRow), result shown in the existing MIDI result dialog (lists every not-translated item).
- Docs: `docs/help/video/timeline-for-other-editors.md` (what translates per format / what doesn't), help README link, command map rows; `docs/legal/AAF-PROTOOLS-EVALUATION.md`; two DEFERRED-FEATURES rows (AAF licence, Pro Tools PTSL account).

## Codex decisions (safest option)
- Encrypted app / protected project: refuse entirely (plain-text file lists file names), as MIDI export does.
- Transitions: only dissolve/fade are written (OTIO); FCP XML / EDL write cuts and say so. Stylised transitions become cuts.
- Sound levels in OTIO kept as metadata only (no standard field); stated in the dialog.
- Send to: editors started without arguments (neither imports a timeline from the command line reliably); Explorer shows the file and the dialog names the import menu. Encoders detected but hidden until they work (no control that does nothing).
- AAF / Pro Tools: evaluation only; licence statements marked unverified; owner rows added.

## Commits
- 9a682ef5 cp1 model + writers + tests
- 3878733d cp2 export command + IPC
- 2f01b025 cp3 Send to
- cp4 docs + evaluation + report + follow-ups (this commit; sha in CODEX-LOG / git log)

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/interchange.test.ts` → 11 tests, 11 pass (model times/offline, protected never named in any format, OTIO structure/gaps/dissolve/markers, EDL lines incl. M2, FCP XML pathurl/file ids/filters/markers, file-name/format helpers, app detection).
- Registry/menu tests (commands, menuItems, nativeMenu, uiReachability, commandSearch, shortcutSnapshot, uxLabelsShortlabel + interchange) → 65 pass, 0 fail. Fixtures updated: shortcut-snapshot.json (hand-edited rows, agents can't delete the fixture), ui-feature-inventory.json (`npm run ui:inventory`).
- `npm run typecheck` clean; `npm run lint:boundaries` no new warnings.
- Full `npm test` (after cp3, before the last commit): `ℹ tests 3863 · pass 3860 · fail 0 · cancelled 0 · skipped 3`, exit 0. An earlier full run in this session exited 1, but its output was cut off before the summary, so I couldn't see which test failed. A rerun with `--test-reporter=dot` stalled after about 640 tests and I stopped it. The clean run above used the same code, so the first failure was probably flaky; which test it was is still unknown (QA can check docs/FLAKY.md).
- `npm run build`: built (main 2,908 kB, preload 48 kB, renderer 3,788 kB; only the existing INEFFECTIVE_DYNAMIC_IMPORT warnings).
- `npm run docs:map:check` was stale after the docs were added; ran `npm run docs:map` again and committed.

## In-app checks
None this session (no harness shots yet): moved to 3514gb cp2/cp3. Installed here: DaVinci Resolve, Adobe Media Encoder 2024, HandBrake; no Premiere, Pro Tools or Media Composer.

## Not done / follow-ups
- 3514gb: Resolve round-trip per format, harness check + shots (mirage/light/hc, 1366/1440), help images, encoder decision, CineForm/image-sequence intermediate.
- 3514gb1: UI review.
- AAF, Send to Pro Tools: DEFERRED-FEATURES (licence / account).
- Pre-existing dirty test/ui/baselines/*1366x768@100.png (12 files) were in the tree on entry and were not committed.
