# REVIEW-1.6.8b (continues REVIEW-1.6.8)
Agent: claude
Result: partial (CP1, CP2, CP3, CP5 done; CP4, CP6, CP7 moved to queue/3445f-REVIEW-1.6.8c-qa-ui-and-close.md)

## CP1 Protected data writers (read audit, no code change)
| Writer (file:line) | Writes | Verdict |
|---|---|---|
| audioPeaks.ts:47 plainPeakStore | peaks for unprotected media | OK, only chosen for unprotected media |
| audioPeaks.ts:66 encryptedPeakStore | peaks, `encryptChunked`, throws when area locked | OK |
| proxies.ts:364/365 | peaks: `writeEncrypted` when `prot`, plain `.peaks` only else; raw PCM goes to `stagingTemp(prot.domain)` for protected | OK |
| covers.ts:69 | project cover `.pcover`, `encryptBuffer` | OK |
| covers.ts:74 | cover for unprotected project; protected-folder projects refused at covers.ts:60 | OK |
| covers.ts:99 | embed cover next to file; `refuseProtected` at :89 | OK |
| customThumb.ts:54 / :61 | protected target: `writeEncrypted` `.mmenc`; plain only when target is not protected (`thumbnailRefusal` blocks protected-source to plain) | OK |
| frameStrip.ts:111 | strip JPEG; protected files return earlier via `makeProtected` (:85) | OK |
| textRender.ts:165 | text PNGs into `<work>/text`; `work` comes from `renderDirs`, which is the restricted private job dir when the export reads protected content (privateRender.ts:18-26) | OK |
| recordingStore.ts:512 | plain recovered WAV only when `protectOutput` false (:491 covers journal protected, legacy protected, protected profile); protected path uses `ChunkedWriter` (:501) | OK |
| recordingStore.ts:254/315/522/523 | `take.json` journal (no audio) | OK, metadata only |
| recordingStore.ts:592 | metadata sealed with `encryptChunked` | OK |
| recordingProtectionCopy.ts:66-181 | records `encryptBuffer`/`encryptChunked`; journal plain but holds no audio | OK |
| diagnosticsLog.ts:116 | `appendFileSync` of `formatRecord`, which runs `redactText`/`redactValue` with `protectedProfile` (:65-66) | OK |
| library/store.ts:101 | `copyFile` of manifest/index backup (names only, index files) | OK, see note |
| library/store.ts:116/166/234 | encrypted indexes and shards | OK |
| library/backup.ts:87 | streaming copy of library files byte-for-byte (protected areas stay encrypted, verified by hash, :189-213) | OK |
| library/access.ts:76/144, journal.ts:59 | `encryptChunked` | OK |
| opsAudit.ts:41 | audit lines, no media | OK |

## CP2 Native RT audit (SamplerSource.h, SourceHost.h, MidiInputQueue.h)
- Audio-thread entry points `LiveSamplerSource::renderMono` (SourceHost.h:312), `SamplerSource::renderMono` (SamplerSource.h:196), mailbox `push/pop/frontBefore` (SourceHost.h:36-41), `mix`, `apply`, `noteOn`, `releaseAll`, voice `render` are all `noexcept`.
- They use fixed storage only: fixed-size mailbox ring (power-of-two mask), `pool[]`/`ghosts[]` arrays, `std::fill_n`, atomics (`silenced`, `lateEvents`, `underruns`, relaxed/acquire). No `new`, `std::vector` growth, `std::string`, mutex, condition variable, sleep, file or IPC call in them.
- Allocation (`std::vector`, `std::map`, `push_back`, `make_shared`) occurs only in `create`/`addSampler`/`addSource`/`OfflineSourceFeed::attach` (control thread, SourceHost.h:181-219, 353-381, 502-522), and `rrCounter` is "sized at build, never resized" (SourceHost.h:144).
- MidiInputQueue.h has no lock, allocation or wait; only a `static_assert` that `std::atomic<uint64_t>` is always lock-free (line 13).
- Verdict: no RT violations, no code change.
- `powershell -File planning/hw.ps1 test-native` (npm run test:native): `tests 54, pass 54, fail 0, cancelled 0, skipped 0`, duration 39.6 s (includes real WASAPI device open, MIDI port input, sampler prepare/offline render, protected-media-through-service).

## CP3 Dialog walk vs designs/concept/DialogsV1.png
Method: board read as image; shared `Dialog` (src/renderer/src/ui/Dialog.tsx, ui.css:262-305) read; newest dialog shot planning/app/shots/b3-dialog-mirage-1280x800.png (About and updates) compared. Dialog.tsx/ui.css have no commits since those shots were taken that touch dialog look, so the shot is representative. All 41 files with dialogs use the one `Dialog` (68 uses); only 3 files use legacy `.modal` (BrowserMediaDialog, CommandSearch, Thumb). So one component change fixes every dialog.

| # | Board (DialogsV1) | App now | Sev |
|---|---|---|---|
| D1 | Accent gradient line across the top edge of every prompt | `.ui-dialog` has a plain 1px border, no top accent line (ui.css:272-285) | high (fidelity gate) |
| D2 | Header row: round icon badge (warn/error/info) + title + `×` close button | Title only (Dialog.tsx:84-86); no icon slot, no `×` | high |
| D3 | Body and footer separated by a divider; footer is its own tinted strip | `.ui-dialog-actions` has no divider or background; one padded column (ui.css:301-305) | high |
| D4 | Plain short message, "Details · copy error · open log" link row | No details-link slot; long paragraphs inline (About dialog shows ~6 lines of explanation) | high (owner rule: help text behind "?") |
| D5 | Primary action right, danger = red filled; focus starts on safest button | Behaviour matches (Dialog.tsx:36-40, 49-57, danger never default). Danger styling is a red border plus red object line, not a red primary button | low |
| D6 | Esc closes, Tab trapped | Matches (Dialog.tsx:43-71). Danger dialogs are not Esc-dismissible, which differs from the board's "Esc closes"; kept (safer) | note |
| D7 | Progress dialog ("Importing 24 files", Run in background) | Not walked; no shared progress-dialog component found in this pass | not checked |
| D8 | Splash and installer panels | Not walked (splash/NSIS installer outside the renderer Dialog) | not checked |
| D9 | Toast "Saved ... Undo" | Not walked here (toasts are not Dialog) | not checked |

Decision: D1-D4 are one shared-component change plus baseline/fidelity refresh across the app (qa:ui baselines, side-by-sides, SIGNOFF), too large to do safely inside this review. Queued as planning/queue/3445e-FIX-shared-dialog-fidelity.md (runs before QA/prep 3446/3447).

## CP5 i18n and honest UI availability (178 renderer files changed since v1.6.7, checked by search)
- i18n: there is no i18n layer in `src` yet (0 hits for `i18n`/`useT`); all 1.6.8 UI strings are hard-coded English, same as before. This is the known state; the foundation is task 3455 (PQ-3). Not a 1.6.8 regression. Low, deferred.
- Honest availability: no "coming soon", "not implemented", mock or fake text in `components/` (search hits are only input placeholders and one code comment). Music studio screens are behind `FLAGS.musicStudio` (App.tsx:1570, 2013-2034; also Header, TransportBar, Tuner, Metronome, RecordInputs, RenderMixDialog, InstrumentFreeze). The only unavailable control is the insert/send slot in `music/Strip.tsx:154`, which is a visibly disabled button labelled "Empty" with a title saying it arrives with the audio engine: honest, not a faked plugin, and gated. Low, no change.
- No hidden unfinished control found.

## CP4 qa:ui — NOT completed
`npm run qa:ui` ran in the foreground 590 s, then in the background about 10 more minutes. Output stayed at "harness running ... 169 screenshots so far" from 60 s on; no results.json was produced (the run deleted the old one), so there is no pass/fail to quote. I stopped the task (TaskStop). The run overwrote tracked planning/app/shots/qa-ui/*.png in place; my `git checkout` to restore them was refused (don't-ask mode), so those files are modified and NOT committed by me; the next session should restore them (`git checkout -- planning/app/shots/qa-ui`) or the runner should. Nothing is claimed about qa:ui. Moved to 3445f.

## CP6/CP7 not done
senior-engineer and qa-engineer reviews, full `npm test` and `npm run build` were not run. Moved to 3445f. REVIEW-1.6.8 stays partial.

Findings so far: no critical; high = D1-D4 (visual fidelity only, queued 3445e). Low note (CP1): library/store.ts:101 copies the unencrypted manifest as-is (names of protected areas, no keys). That matches the documented design (manifest carries key wraps only).
