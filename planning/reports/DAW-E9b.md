# DAW-E9b — stretch measurements, Signalsmith comparison, warp markers, Stretch and pitch command

Agent: claude-opus · Result: done · 2026-11-12

Journey status: Music Studio "change a clip's length/pitch" journey stage is now complete end-to-end in the app (stretch, pitch, quality, warp markers, Apply/Remove, one undo per apply, Ctrl K / Edit menu access). No previously passing journey stage regressed (full npm test 0 fail; daw-e9-stretch check pass:true incl. the FIX-DAW-E9-review visibility assertions).

## What and why

| cp | What | Commit |
|---|---|---|
| 1 | Objective quality corpus (synthetic only): speech-like formant pulse train, C-major saw chord, synthetic drum loop; analytic ideal references; metrics LSD, spectral convergence, pitch error (64k FFT peak), attack kept %, timing offset; `npm run bench:stretch` prints the full table, WAVs to `%TEMP%\mm-stretch-bench`; `test/stretchQuality.test.ts` checks the metrics and a slice of the table | e343f718 |
| 2 | Signalsmith Stretch 1.3.2 (MIT) installed, driven offline through its WASM core (`scripts/bench/signalsmithStretch.ts`, same `StretchBackend` interface, latency handled like its own worklet; aligned within 0–7 ms), measured on this PC, then removed: not clearly better (worse than own `mirage-high` on polyphonic 4.65 vs 3.16 dB mean LSD and speech 1.81 vs 0.32 dB; better on transients 3.87 vs 4.52 dB and ~3x less CPU). Default stays `mirage`; not registered; no notice needed. Numbers in docs/spec/time-stretch-comparison.md; THIRD-PARTY-AUDIO + DEPENDENCIES rows | e343f718 |
| 3 | Warp markers UI in Stretch & pitch: **Add marker** at the playhead (placed where that moment plays now), per marker "Marker N · source X s", **Plays at (s)**, **Remove**; validated by `settingsProblem` (Apply waits while a row is invalid); only on a whole stretched clip (reason in tooltip). Pure `addWarpMarker / setWarpTarget / removeWarpMarker / warpEditableProblem` in `src/shared/music/clipStretch.ts`; store helper `musicSampleRate` | c05d1470 |
| 4 | Command `music.clipStretch` "Stretch and pitch…" (Edit › Music clip + Ctrl K) → `focusClipStretch()` focuses the Stretch field and opens the group; shortcut snapshot, ui inventory (243 commands), command map doc | f1e37ffd |
| 5 | Help page (warp markers, command, quality comparison) + 2 help images from real app shots; all-themes shots; full npm test + build; this report | (this commit) |

## Tests (real output)

- `node --import ./test/ts-hooks.mjs --test test/stretchQuality.test.ts test/timeStretch.test.ts`: 13 pass, 0 fail (mirage-high speech 2x LSD 0.42 dB; polyphonic 2x / +12 st pitch 0.07 / 0.01 cents; alignment mirage-normal 1x 0.00 ms, 2x −13.00 ms; Signalsmith 1x 0.00 ms, 2x 7.00 ms while installed).
- `test/clipStretch.test.ts` + `test/timeStretch.test.ts`: 16 pass, 0 fail (new: "warp markers (DAW-E9b): add at a clip position, set target, remove; command shapes and validation").
- `test/shortcutSnapshot.test.ts test/commands.test.ts test/uiReachability.test.ts test/studioNav.test.ts test/uxMusicAddAudioVisible.test.ts`: 50 pass, 0 fail (first run had 3 expected failures for the new id in fixed lists — command map doc, studioNav CLIP_EDITS, F7 menu list — fixed by adding the id).
- `npm run typecheck`: ok (no output). `npm run lint:boundaries`: "UI layers: … ratchet ok" (warnings pre-existing). `npm run docs:map`: regenerated each commit.
- Full `npm test`: `ℹ tests 4268 · ℹ pass 4265 · ℹ fail 0 · ℹ skipped 3`.
- `npm run build`: ok (electron-vite, after the last source change in cp4; cp5 changed docs/help only).
- `npm run bench:stretch`: full table in docs/spec/time-stretch-comparison.md (Node v24.17.0, single thread).

## In-app check

`powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/daw-e9-stretch.mjs` (fresh isolated profile, 1366x768): `"summary": "Stretched 2.000 s → 4.000 s (192000 samples)."`, then warp: `"playhead": "TIME0:01.00"`, `"rowBefore": "Marker 1 · source 0.500 s …"`, target `1.5`, ratio `2.5`, `"summary": "Stretched 2.000 s → 5.000 s (240000 samples)."`, `"lengthAfter": "Length 5 s"`, `"ok": true`; Ctrl K `"search": {"found": true, "disabled": false, "focused": "insp-clip-stretch-ratio"}`; `"inView": true` (ratio, pitch, quality, Apply, Remove stretch, summary inside the 1366x768 lower panel); 7 themes; focus ring `solid 2px`; 1440x900; `"lengthAfterUndo1": "Length 4 s"`, `"lengthAfterUndo": "Length 2 s"`; `"pass": true`.
First run of the new check had `inView: false` (marker row pushed the summary below the panel) → status lines moved directly under the main row, markers below; second and third runs pass.

Screenshots: planning/app/shots/daw-e9-stretch.png, daw-e9-stretch-{mirage,studio,hardware,light,gray,pink,hc}-1366x768.png, daw-e9-stretch-focus-mirage-1366x768.png, daw-e9-stretch-mirage-1440x900.png → docs/help/music/images/clip-stretch.png and clip-stretch-warp.png. I read Mirage 1366, Light, High contrast and 1440x900: marker row, field, Remove and summary readable in each; Apply stretch disabled look consistent.

## Self-check against the mockup

No board exists for the Stretch & pitch controls (same as DAW-E9). Compared with the neighbouring Clip fields / MainV3 lower panel:

| element | expected | app | status |
|---|---|---|---|
| Add marker | shared Button beside Apply / Remove | shared Button on the same row | ok |
| marker row | shared field + button, tokens | `ui-inspector-row`, shared TextField "Plays at (s)" + Button "Remove", muted label | ok |
| summary visibility at 1366x768 | with input and Apply | inside the panel (check `inView: true`) | ok (fixed in-session) |
| help text | no paragraph in the UI | tooltip on Add marker; explanation in the help page | ok |
| marker label alignment | label baseline with field | label sits at the field's baseline, field label above the input | low, left for the UI review |

## Decisions (Codex decision = safest option)

- **Signalsmith not adopted** (rules in the task: default switch needs better polyphonic AND transients; registering needs "clearly better"). Package removed; adapter kept for re-measurement (`npm install --no-save signalsmith-stretch@1.3.2`).
- **Markers only on a whole stretched clip**: markers are stored against `stretch.base`; a trimmed/split part re-bases on the next Apply and would silently misplace them. Safer to refuse with a reason than to guess.
- **New markers sit where the moment plays now** (no audible change until a target is edited).
- **Owns deviation**: `music.clipStretch` needed one line each in `src/renderer/src/App.tsx` (handler), `src/shared/menuModel.ts` (Edit › Music clip row), `src/renderer/src/store/menuItems.ts` (APP_COMMAND_IDS), the fixed id lists in `test/studioNav.test.ts` / `test/uxMusicAddAudioVisible.test.ts`, `test/fixtures/shortcut-snapshot.json`, `test/fixtures/ui-feature-inventory.json`, `docs/spec/2026-11-03-ui-command-map.md` and `planning/reports/UI-FEATURE-INVENTORY.md`. The checkpoint text requires the Edit › Music clip entry, which only exists through these files; lane B had no unmerged changes in them (`git diff develop...lane-b` empty).
- The check now retries the first Apply once on "engine not ready" (the UIREVIEW-DAW-E9-fix medium; the product-side fix stays in queue-hold/35801c).

## Findings recorded, not changed here

- Own `normal` (WSOLA 43 ms) scores worse than `draft` on the speech corpus (SC 0.215 vs 0.031) and lands drum hits ~11 ms early at 2x; own `high` keeps 39 % of attack sharpness at 2x. Possible later work: tune `normal`'s search, add a transient-preserving mode. Not queued (no owner/roadmap item yet); listed in docs/spec/time-stretch-comparison.md.

## Follow-ups

- planning/queue/3580b1-UIREVIEW-DAW-E9b.md (independent UI review, owner rule).

## Dirty paths on entry (not committed by this task)

planning/CODEX-LOG.md, planning/CODEX-TASK.md, planning/CURRENT-RULES.md, planning/design/UX-ORGANISATION-MAP.md, planning/queue/* deletions, several planning/app/shots/*.png and planning/reports/fidelity/*.png, planning/reports/DAW-E8b.md, planning/roadmap/*, untracked test/j2kProbe.scratch.test.ts (it ran inside the full npm test; it passed).
