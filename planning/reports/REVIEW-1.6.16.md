# REVIEW-1.6.16: full code + security review

Agent: claude-opus
Result: done (1 HIGH open: queued, not fixed; see below)
Date: 2026-11-19

## Journey status
- The code review found no regressions in existing journeys.
- New default-on surfaces:
  - Fit to length (Music Studio clip, Quick montage soundtrack)
  - Cut to beat (Music Video)
  - Beat/bar overlay and analyse-on-import
  - Save/Open exchange package (behind `musicStudio`)
  - Lyric word timing
  - Per-shot reframe and Also-make square
  - **Review-copy burn-in on export**: this is lane B's 1.6.17 CE-burn-in, which landed on develop **unflagged**.
- Modulate picture is dark behind Labs `labs.pictureModulation`, which is off by default.

## !!! HIGH finding open: H1, burn-in is misaligned on ranged / part exports !!!
- Not fixed here: this task's Must-not-touch covers product code.
- Queued as H1 in `planning/queue-hold/0200z1m-FIX-REVIEW-1.6.16-ml.md`.
- **Manager:** R-1.6.16 should not publish with burn-in visible until H1 is fixed. The alternative is to hide the Burn-in section behind a flag for 1.6.16. Either way, the FIX task must run before PREP/R-1.6.16.

## Scope and method
- `git diff 874d500b2..HEAD` covers 88 source files, +5980/-290. There are no `native/`, `vendor/`, `package.json` or `package-lock.json` changes; `git diff --stat` for those paths is empty.
- Tasks covered:
  - R14-beats, beats-overlay-import (+ FIX)
  - R14-analysis-NF6-ui (+ FIX)
  - R14-exchange, R14-exchange-ui (+ FIX)
  - R14-modulation-video b/c (+ FIX)
  - FIX-ffmpeg-graph-file-option
  - R14-cut-beat-K7 (+ ui, FIX)
  - R14-music-remix-to-length, R14-fit-to-length-ui (+ FIX)
  - 3715c1a hardware-insert ping consensus
  - lane B merges: R13-CM-5 lyric words, R13-CM-6 square/reframe, R14-anchor-ui shots, CE-burn-in, hover-scrub, help regen
- **claude-opus, directly:** main / preload / IPC (exchange*, audioPlaybackIpc `planExchangeStems`, musicAnalysis `fit` / `analyseOnImport`, index.ts IPC + export request, ffmpeg graph-file change, audioDevices ping), security, project format, automation exposure, licences / brand.
- **Two Sonnet sub-reviews, read-only:**
  1. Fit to length, cut to beat, beats overlay, crossfade parity.
  2. Lyrics, burn-in, aspect reframe, picture modulation, project format.
- Every HIGH and MEDIUM finding was re-checked by me in source at HEAD `a61efc1b9`, except where a finding says "reviewer". Low findings marked (v) were verified by me.
- This was a review only: no product code changed and no tests were run.

## Security / safety checks

| Area | Result |
|---|---|
| Preload/IPC surface | **Pass.** New channels:<br>- `music:exchange:save` / `open` / `cancel`: refused unless `musicStudio` or test hooks are on. The save/open dialogs run in main, so the window never names a destination. The `MM_TEST_EXCHANGE_*` env overrides are honoured only with test hooks. Options are strictly validated (`validateSaveOptions`: key allowlist, title ≤200 chars).<br>- `library:musicFit`: id ≤200 chars, `validateFitRequest` (finite values, 0.5 s–6 h, ≤64 pins, count 1–4), `library:` section-lock rules.<br>All go through `handle()` → `guardedHandle` (window registry + `isLocked`). |
| Protected media | **Pass.**<br>- A protected song is exchanged as MMENC2 (manifest + entries) under the area key.<br>- Stems render to memory (`planExchangeStems` memory sink; no `.part` file and no `registerProtectedAudioOutput`). Entry files are `data/NNN.mmx`, so no track name reaches the disk.<br>- The suggested folder name is "Song", not the title. Lock state is re-checked after the modal dialog.<br>- A plain song with protected refs is refused, and a protected package cannot be opened into a plain project.<br>- On import, protected stems are re-sealed into the current domain (`mmaudio:`, content-addressed).<br>- Analyse-on-import keeps protected results in memory only.<br>- Burn-in text goes through SVG → sharp PNG in the work dir, the same path as the existing text overlays. |
| Package read hardening | **Pass**, with low L4.<br>- The marker is ≤64 KB and the manifest ≤4 MB.<br>- Manifest validation is strict: ≤256 entries, safe entry paths, ext check, no duplicates.<br>- The path is re-checked against the root, and size + SHA-256 are checked for every entry.<br>- A sealed entry's domain must equal the manifest's domain. |
| RT audio | **Pass.** No native changes. The hardware-insert ping consensus (`audioDevices.ts`) is a main-side loop of ≤5 service requests that re-checks recording state and rate each time, so nothing touches the audio thread. |
| Video-only projects | **Pass.** None of the new paths start the audio service: exchange needs a music section, and Fit to length on a montage soundtrack is library analysis. |
| Key vault | **Untouched.** No keyring, vault or crypto file is in the diff. |
| Project format | **Additive.**<br>- New optional fields: `lyrics[].words`, aspect focus/reframe, `music.visualModulation`, `MusicClip.crossfadeShape`, `Fade.curve`, beat corrections.<br>- `lyric-words` and `aspect-reframe` are added to `KNOWN_FEATURES` / `deriveRequires` (`migrate.ts`).<br>- No version bump and no migration, so no backup step is needed.<br>- Two fields have no requires stamp (L11). |
| FFmpeg graph file | **Pass.** `-/filter_complex <file>` replaces the `-filter_complex_script` that FFmpeg 7+ refuses (`ffmpeg.ts:61`, `scratch.ts`, `sealedOutput.ts`). Same folders and cleanup as before. |
| Filter injection | **Pass (reviewer + v).** No user text reaches a filter string: burn-in/watermark text is SVG-escaped and rendered by sharp. The watermark path is an argv element. Modulation values are numeric, with ids validated by regex. |
| Automation exposure | **Pass.**<br>- New commands in exposed categories: `music.fitToLength` (Edit) and `timeline.fitMusicToVideo` (Timeline). Both only open the dialog; Apply is a button.<br>- `music.modulatePicture` is added to `HELD_ID`.<br>- `combined.cutToBeat` and `library.beatsUndo` are in Tools, and `music.exchangeSave` / `music.exchangeOpen` are in File. None of these categories is exposed. |
| Patent checklist A–E (assists user-initiated) | **Pass.**<br>- Fit to length applies only on Apply (one undo, "Fit to length").<br>- Cut to beat applies only from its dialog (one `trim.cutToBeat` op).<br>- Beat edits are explicit.<br>- Analyse-on-import only analyses and never edits the project.<br>- The assistant ops `lyric.splitWords` / `lyric.setWords` still go through plan review (L8). |
| Licences | **Pass.** No dependency change (package.json and lock unchanged). |
| Brand / wording | **Pass.** No new "ProRes", "incognito" or user-facing "Combined". The DaVinci/Premiere mentions in the help are the existing Send-to interop rows. |

## Findings

### High

**H1 – burn-in is misaligned on ranged and part exports.** Files: `src/main/render.ts:2373-2379`, `:141-149`, `:346-347`; `src/shared/montage/burnIn.ts:285-287`.
- **Cause:**
  - `prepareBurnInOverlay` writes frames `f0..f1` as `burn_000001.png…`. The image sequence input therefore starts at PTS 0, which is timeline frame 0.
  - The overlay is laid over the full timeline, and `withCut` then appends `trim=start_frame=f0` (`:736`, `:769`, `:2816`).
- **Effect:**
  - Output frame `i` shows the label for timeline frame `2·f0+i`.
  - Once `f0+i ≥ frameCount`, the overlay repeats the last image, so the timecode freezes.
- **Failure:** export a range that starts at 10 s, or part 2+ of an equal-parts export. The review copy's timecode and clip names are wrong, then frozen.
- **Fix:** shift the burn input by `f0` frames, e.g. `[N:v]setpts=PTS+${f0}/FRAME_RATE/TB` in the plan's graph. Alternatively, lay the burn overlay after the cut. Add a test with `cut.f0 > 0` that checks the frame label at the output start.
- I did not check whether equal parts use `cut`; the FIX task must check it.

### Medium

**M1 – the Fit to length planner has no cost bound and runs synchronously in main.** Files: `src/shared/music/fitToLength.ts:272`, `:295`, `:304-309`; `src/main/library/musicAnalysis.ts` `fit`.
- **Cause:** every same-chord, same-level boundary pair becomes a loop. The "2 repeats" pass is `loops × loops` and calls `add()` for each passing pair; the candidates are then sorted. `FIT_LIMITS` only caps seams.
- **Failure:**
  - A one-chord loop-based song (all boundaries match) with about 125 phrase boundaries gives about 7.8k loops. That means about 6e7 iterations and millions of candidate objects.
  - A hand-edited beat correction with dense beats (the `beatEdits` cap is 100k) gives thousands of boundaries.
  - In both cases the main process freezes, and so does every window.
- **Fix:**
  - Cap the boundaries (e.g. 200) or the candidates.
  - Keep the best k `j` for each `i`, and skip the `loops²` pass above a limit.
  - Optionally run it in the analysis worker.

**M2 – old music analyses never gain onsets or bar starts, and Analyse is disabled.** Files: `src/shared/music/musicDetect.ts:19` (`MUSIC_ANALYSER` still `version: 1`); `MusicAnalysisPanel.tsx:139` (`disabled={busy || !!music}`).
- **Failure:**
  - A sample analysed before R14-beats loads with no `downbeats` or `onsets`. Bar phase falls back to beat 0 with confidence 0.
  - The beat overlay and Fit to length then use wrong bars.
  - The user cannot re-detect: Analyse is disabled, and `detect` returns the stored result.
- **Fix:** bump the analyser version (the cache key changes and old entries are re-detected on demand). Alternatively, enable Analyse when the stored analysis has no onsets or downbeats.

**M3 – tempo edits are ignored once beats were hand-edited (reviewer; v for line 115).** Files: `MusicAnalysisPanel.tsx:111-116` (`setBpm` sends `{...correctionOf(music), bpm}`); `correctionOf` (`musicAnalysisStore.ts:235`) now carries `beats`, and `effectiveMusic` applies `c.beats` after the tempo grid.
- **Failure:** move one beat, then press Halve. The BPM label changes, but the beats, bars and Fit plans stay on the old grid.
- **Fix:** drop `beats` and `downbeatSample` from the correction on a tempo change (after a confirm), or disable the tempo controls while beats are hand-edited and say why.

**M4 – preview modulates the burn-in; export does not.**
- Preview: `src/renderer/src/preview/engine.ts:798-800` draws the burn-in, then `pictureMod.apply`.
- Export: `render.ts:2376-2379` lays the burn-in after the picture modulation.
- **Failure:** with Labs Modulate picture and burn-in both on, the preview shows the timecode blurred, moved or faded, while the export keeps it steady.
- **Fix:** in preview, draw the burn-in after `pictureMod.apply`.

**M5 – picture-modulation keys are unbounded, so export graphs can be huge.**
- `src/shared/music/visualModTrack.ts:49-85`: `thinLinear` / `thinHold` have no key cap. The sampling cap is 216k frames, and each key becomes expression text; the blur `sendcmd` list is also uncapped.
- **Failure:** a fast LFO over a long song produces tens of thousands of keys per property. That gives a multi-MB filter graph, so the export is slow or FFmpeg fails parsing it.
- Labs is off by default.
- **Fix:** cap keys per property (e.g. 2000, widening the tolerance until it fits) and show a notice. Add a test.

**M6 – burn-in renders one full-frame PNG per output frame, sequentially, with no cap.**
- `render.ts:141-149`: a 1-hour export at 30 fps is about 108k sharp renders and PNG files in the work folder.
- **Failure:** a long export with burn-in sits for a very long time in "overlays" and uses GBs of temp disk. This is also wasteful when nothing changes per frame.
- **Fix:**
  - Render one looped image when the labels are static (no timecode, no per-clip names).
  - Otherwise render only on label changes (`concat` list with durations), or set a frame or disk limit with a clear message.

**M7 – the watermark image ignores position, is missing from preview, and takes a raw typed path.**
- `render.ts:171` hard-codes bottom-right, while the text watermark honours `position`. The preview (`engine.ts` `drawBurnIn`) does not draw the image.
- `ExportSetup.tsx:997-1003` is a raw `<input>` for a file path: no picker, no image-type check and no protected-path check before `-i` (`render.ts:154`).
- **Failure:**
  - Choosing top-left still puts the image bottom-right.
  - A path to a protected/encrypted file or a non-image makes the export fail mid-way.
- **Fix:**
  - Map `position` to the overlay x/y and draw the image in preview.
  - Replace the field with the shared file picker (main dialog; image extensions only).
  - Refuse `isProtectedPath` in `exportRequest()`.

**M8 – the preview reframe is inferred from the output resolution (reviewer; v for line 1394).**
- `engine.ts:1394` treats any square output as 1:1 and any output taller than 9:16 as 9:16, then forces cover + `aspectFocus`. In export, `aspectFocus` only affects the Also-make reframe compose.
- **Failure:** a native 1080×1080 project with `fit: contain` previews as cover but exports as contain.
- **Fix:** drive it from the explicit preview aspect chip (`PreviewAspectId`), not from the resolution shape.

### Low
- **L1 (v) Exchange save does not stop on lock.**
  - `exchangeService.ts` captures the key before writing; the stem currently rendering keeps going into memory and is sealed with the old key.
  - The next stem's `prepare` then fails, so the save errors out and the part folder is removed.
  - Fix: abort the save `AbortController` from the lock path, and check `areaKey(domain)` before each entry.
- **L2 (v) Exchange open: a lock mid-open leaves orphan sealed blobs and shows a generic message.**
  - At `exchangeService.ts:212` / `exchangeIpc.ts:31`, the error is a plain Error, not an ExchangeError, so the user sees "could not be opened" instead of "unlock".
  - Fix: throw an ExchangeError with the unlock text.
- **L3 (v) Exchange stem jobs show a done output path that never exists.**
  - The path is `path.join(dest, it.file)` (`audioPlaybackIpc.ts` `planExchangeStems`; `audioRender.ts:547`).
  - Jobs › Retry of a failed or cancelled exchange stem re-renders into a memory buffer nobody reads (`audioRender.ts:580`).
  - Fix: mark the jobs as non-retryable with no outputs.
- **L4 (v) Plain-package reads follow junctions/symlinks.**
  - At `exchange.ts:193-197` the root check is lexical, so a crafted package with a `stems` junction reads outside the folder.
  - Impact is limited: the SHA-256 from the same manifest must match.
  - Fix: `realpath` the file and compare with `realpath(root)`.
- **L5 (v)** `music:exchange:cancel` is not flag-gated or sender-scoped (`exchangeIpc.ts:76`). It is harmless (it only aborts), but it is inconsistent.
- **L6 (v) An import-time analysis joins a user Analyse already running for the same protected item and marks it memory-only.**
  - `musicAnalysis.ts:130-132` + `analyseOnImport`: the user's explicit result is then not sealed and is lost on restart.
  - Fix: mark memory-only only when `analyseOnImport` itself started the job.
- **L7 (v) Any `text` field in `lyric.set` clears word timings, even when unchanged.**
  - `lyrics.ts:303`, `:329`: `textChanged = op.text !== undefined`, so a typo fix or re-commit wipes the split.
  - `setWords` with everything filtered returns ok and clears the words.
- **L8 (v) `lyric.splitWords` / `lyric.setWords` are `destructive: false`, `risk: 'safe'` but replace existing words** (`oplayer/defs.ts:1892`, `:1931`). Plans still need user approval, and this matches `lyric.set`. Suggest refusing when words exist unless an explicit `replace` flag is set.
- **L9 (reviewer)** `svgEscape` does not strip XML control characters, so a control char in a clip name or free text makes sharp throw mid-export (`burnIn.ts:238`).
- **L10 (reviewer) The burn-in `-framerate` is a float at 29.97/59.94** (`burnIn.ts:286`). Pass the rational rate.
- **L11 (v) `music.visualModulation` and `MusicClip.crossfadeShape` have no requires stamp.** An older build silently renders a different picture or a linear fade.
- **L12 (reviewer) Fit to length preview edits use `{record:false, silent:true}`, but the session autosave still fires on `doc.revision`** (`store/fitToLength.ts:215-236`, `App.tsx:857`). A crash during preview recovers the previewed pieces.
- **L13 (reviewer) Fit to length Apply rebuilds pieces without `game` and unknown clip keys** (`fitToLengthApply.ts:99`). Spread `...clip` first.
- **L14 (reviewer) Removing the bar-start beat silently moves the bar phase** (`beatEdits.ts` `withBeats`).
- **L15 (reviewer)** `BeatOverlay.tsx:110` renders every onset, uncapped, while beats are capped at 400.
- **L16 (reviewer) The `trim.cutToBeat` beats string is capped at 400k chars** (`defs.ts:399`). Above about 40k beats the op is refused with a generic error.

## Not done / follow-ups
- All findings H1, M1–M8 and L1–L16 are in `planning/queue-hold/0200z1m-FIX-REVIEW-1.6.16-ml.md` (Id FIX-REVIEW-1.6.16-ml, Depends REVIEW-1.6.16, Status: held).
- **Manager:** move it into `queue/` ahead of PREP-1.6.16, because it contains H1.
- Product code was not changed (review task: Must-not-touch product code). No tests were run, and none were needed for a read-only review.
