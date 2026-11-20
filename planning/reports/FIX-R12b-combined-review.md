# FIX-R12b-combined-review — follower, multiband, snapshots, reference match

Id: FIX-R12b-combined-review · Release 1.6.12 · Lane A · Agent: claude-opus
Result: done
Source review: planning/reports/UIREVIEW-R12b-combined-1.md (4 × FAIL medium). No re-review (no high/critical finding): self-check
with shots below.

## Commits

| Commit | Checkpoint |
| --- | --- |
| 7ba1a238d | cp1 follower F1–F3 + cp5 harness H1 |
| 67772ddc2 | cp2 multiband M1–M3 (+ Tab walk) |
| b74eb3a77 | cp3 snapshots S1–S2 (+ 8 snapshots, Tab walk) |
| acb593b67 | cp4 reference match R1–R3 |
| (final) | cp6 help shots + text, offline help, this report |

## What changed and why

- **F1** `modTargetOptions` / `modTargetLabel` (src/shared/music/modulation.ts) take an optional `EffectNameLookup`; the
  Modulation dialog passes the effect editor's `INSERT_NAMES`, so the picker and target rows read "Pad · High pass ·
  Frequency" (never `highpass`). Shared callers without a lookup keep the type id (no renderer import from shared).
- **F2** `followerCanTarget(s, a, source?)` applies the engine's "plays before" rule (not the source itself, not a track
  that plays before the source; the master is always allowed; a removed source falls back to the kind filter). Stored
  assignments that break the rule keep their row and notice.
- **F3** the target-row notice is the shared boxed `Notice` (same as the removed-source notice).
- **M1** band drawing: grid + labels at 100 Hz / 1 kHz / 10 kHz, each crossover value at its line (two alternating label
  rows so close crossovers do not overlap; labels near the right edge read leftwards).
- **M2** `mbParamRows` (multibandModel.ts) groups the editor: general row (Bands, Look-ahead, Output, Dry/wet), a
  Crossovers row ("Bands 1–2" …), one "Band n" row each (Threshold, Ratio, Attack, Release, Gain; the undo step keeps the
  full "Band n …" name). Five columns per row so a band never wraps.
- **M3** GR meter + look-ahead text sit in a fixed 88 px side column: the drawing is 387 px with and without a GR value.
- **S1** Snapshots opener = shared `ui-btn ui-btn-secondary` "Snapshots ▾" (no native ▶ marker, space before the caret).
- **S2** panel: `--shadow-2` + `--radius-md` like the shared popovers; the opener sits on the mixer header row's bottom
  edge, so the panel opens below the whole header (the wrapped "docked right · drag to resize" line stays visible); the
  panel layer is 200 (popover layer) under the toasts (300). Keyboard: the portaled panel takes focus from its opener
  (Enter/click), so Tab walks it (before this, Tab from the opener skipped the panel entirely).
- **R1** comparison table: header row (Measure / Reference vs mix), row headings left, weight 400 (snapshot Compare look).
- **R2** each move is one line (tick box + label) with an InfoTip ("About …") holding the explanation; bullets removed.
- **R3** reference-match.mjs shoots the top of the box before measuring and during a live capture, all 7 themes.
- **H1** cause: this PC's display is 3840x2160 at 300 % = 1281x720 DIP, so Windows clamped every test window
  (`win [1285,700]` for any size). `planning/app/checks/lib/fresh.mjs` now sets `MM_TEST_DPR=1` when a check asks for
  `MM_TEST_WINDOW_SIZE` and sets no DPR itself → 1440x900 run reports `win [1440,900]`, 1366x768 reports `[1366,768]`.
  Note: every fresh.mjs check with a fixed size now really gets that size (at scale 1); older "1440x900" evidence was the
  1366-ish layout.

## Tests and checks (real output)

- `npm run typecheck`: clean (each checkpoint).
- Unit: modulationFollower + modulation + modulationEngine 27/27; multibandEditor + insertEditor 23/23 (insertEditor's
  per-type label test now follows the multiband row order and short labels); mixerSnapshot + templates 16/16;
  referenceMatch 9/9; offlineHelp 3/3 (117 pages regenerated).
- Harness (`planning/hw.ps1 check …`, fresh profile, desktop mode, after `npm run build`):
  - uireview-mixer-modulation-follower: 10/10 passAll at 1366x768 and 1440x900 (F1: no `highpass`, "High pass" present;
    F2: Kick follower offers no "Kick · ", Later-vocal follower only "Master · …"; F3 notice class
    `ui-notice is-inline ui-tone-neutral`; geometry 1440: win [1440,900], screen 3840x2160, dpr 1).
  - strip-multiband: 18/18 passAll at 1366x768 (60 Hz −21.27 dB, 5 kHz −0.000 dB; ticks/crossover labels; rows
    general,crossovers,band1..3; drawing 387 = 387 px with GR live; Tab walk 13 stops bands → lookahead → output → mix →
    x1 → x2 → b1threshold … b2ratio, ring on every stop; 5 bands Crossovers x1..x4 + Band 1..5; Ctrl Z → 3 bands).
  - mixer-snapshots: 25/25 passAll at 1366x768 (export after recall equals baseline −15.0519 / −15.0517 dB; S1 opener
    `ui-btn ui-btn-secondary mixsnap-sum` "Snapshots ▾", list-style none; 8 snapshots: scrollH 847 > clientH 536 ≤ 70vh;
    panel top 456 = header bottom 456, shadow `0 4px 12px rgba(0,0,0,.35)`, z 200 < toasts 300; Enter opens, 10 Tab stops
    all inside the panel with rings).
  - reference-match: 21/21 passAll at 1366x768 (R1 head [Measure, Reference vs mix], weight 400, left; R2 4 rows,
    list-style none, 24 px high, "About …" button each, no inline explanation; capture with a null real-time device:
    "Stop capture (3 readings)").
- Full `npm test` once before the last commit (2026-11-16): `tests 5527, pass 5519, fail 0, cancelled 0, skipped 8`
  (duration 362665 ms). `npm run typecheck` clean. test/modulationFollowerDialog.test.tsx updated for F2 (a Kick
  follower's Modulate list is now `Pad · Volume, Pad · Pan, Master · Volume`; Kick itself is no longer offered).
- Untracked test/j2kProbe.scratch.test.ts and test/tmpMeasureFrameDrift.test.ts in the worktree are not from this task;
  left uncommitted (they ran in the full suite and passed).

## Difference table (element | review | app now | fixed/reason)

| Element | Review | App now | Fixed / reason |
| --- | --- | --- | --- |
| Follower picker names | `Pad · highpass · Frequency` | `Pad · High pass · Frequency` | fixed F1 |
| Follower picker targets | offers Kick (own source) and earlier tracks | Kick follower: Pad, Later vocal, Master only; last-track follower: Master only | fixed F2 |
| "Plays before" notice | plain paragraph | boxed ⓘ Notice like the removed-source notice | fixed F3 |
| Multiband drawing scale | no frequency labels, crossovers unlabeled | 100 Hz / 1 kHz / 10 kHz marks, 150 Hz / 1.5 kHz at the lines | fixed M1 |
| Multiband knob grid | one flat 32-knob grid, crossovers mixed into band rows | general row, Crossovers row, Band 1..5 rows of 5 | fixed M2 |
| Drawing width with GR | ≈1712 → 1598 px jump | 387 px both ways (fixed side column) | fixed M3 |
| Multiband key walk | not walked | 13 real Tab stops in row order, rings visible | done |
| Snapshots opener | `▶Snapshots` plain text | shared secondary button "Snapshots ▾" | fixed S1 |
| Snapshots panel | no shadow, covers header line and toast | popover shadow, opens below the full header, toasts above it | fixed S2 |
| 8 snapshots / key walk | not exercised | scrolls inside 70vh; Enter + 10 Tab stops inside the panel | done (keyboard gap found and fixed) |
| Ref match table | centred bold rows, no header | header row, left, regular | fixed R1 |
| Ref match moves | bullets + checkbox + inline 1–2 line detail | checkbox + one line + ⓘ | fixed R2 |
| Ref match top / capture | not shot | before + during capture, 7 themes | fixed R3 |
| Harness 1440 size | win [1285,700] for every size | win [1440,900] | fixed H1 (fresh.mjs) |

## UI self-review (shots Read)

Read: follower later-mirage-1366, card-light-1366, card-hc-1440; multiband gr-mirage, 5bands-light, tab, 5bands-hc,
gr-light (1366); snapshots many-{mirage,studio,hardware,light,gray,pink,hc}, light (compare), tab (1366); reference match
mirage (bottom), top-light, capture-hc (1366). The other theme shots rely on the checks' opaque/inside assertions.

- Follower: the boxed notice matches the removed-source notice in Mirage, Light and HC; card fits the 620 px dialog.
- Multiband: rows read band by band with a clear "Band n" header and a divider; values stay on one baseline; 5 bands fit
  without wrapping; drawing labels are legible in Light/HC. Focus ring on the Ratio knob visible in the tab shot.
- Snapshots: the opener now looks like the neighbouring buttons. With few snapshots the panel opens below the header.
  With 8 snapshots and the docked mixer low in a 768 px window, the shared DetailsMenu rule flips the tall panel above
  the opener (more room above): it then covers the app's top bar (Help / Lock / profile) while open, but never the mixer
  header row. Acceptable for a transient popover; noted for polish (below).
- Reference match: table matches the snapshot Compare table; moves are scannable one-liners; ⓘ uses the shared InfoTip.
- Capture next step (judged as asked): before capture the box shows "Reference: not measured / Mix: not measured" with
  the three buttons; the button name says play is needed. During capture the button becomes "Stop capture (23
  readings)" (counting) and "Mix from file…" is disabled: the next step is obvious. Small gap: the Mix line keeps the old
  file profile while capturing (polish below).
- GR in the theme shots sometimes reads "-0.0 dB": the meter is live but the shot landed between peaks of the 60 Hz test
  tone; the check separately saw −24 dB live.

## Not done / deviations

- Multiband and reference match shots are 1366x768 only (as the task asks); their old 1440x900 shots were not refreshed.
- `.mm-details-menu-panel:has(> .mixsnap) { z-index: 200 !important }`: DetailsMenu sets the panel layer inline (1000),
  and ui/DetailsMenu.tsx is outside Owns, so only `!important` lowers it for this one panel.

## Manager

- **DetailsMenu keyboard gap (shared, outside Owns):** every DetailsMenu panel is portaled to the end of `<body>`, so Tab
  from its opener skips the open panel (seen for Snapshots; the mixer "…" view menu and VCA/macro menus share the code).
  Snapshots now moves focus into its panel itself; a shared fix in src/renderer/src/ui/DetailsMenu.tsx (focus the first
  control on keyboard open, Tab out of the end returns to the opener) would cover all of them. Also consider giving the
  panel the popover layer (200) there instead of the inline 1000, then drop the `!important` rule in styles.css.
- H1 changes the default scale of every fresh.mjs check that sets `MM_TEST_WINDOW_SIZE` (now scale 1, true size). Checks
  that compared against old fixed-size shots may show layout differences that are real now.

## Follow-ups

No new task file: what remains is low polish. planning/queue-hold/3713a2p-POLISH-R12b-combined-review.md is not in Owns,
so these two items are listed here for the manager to fold into it:
- Snapshots: tall panel flips above the opener and covers the top bar (prefer below with a scroll, or cap the height).
- Reference match: show "capturing…" on the Mix line during a live capture.

## Files

Code: src/shared/music/modulation.ts, src/renderer/src/components/music/modulationPanel.tsx,
src/renderer/src/components/music/fx/{multibandVisual.tsx,multibandModel.ts,InsertEditor.tsx},
src/renderer/src/components/music/insertStrip.css (multiband selectors), src/renderer/src/components/music/snapshotPanel.tsx,
src/renderer/src/components/music/referenceMatchPanel.tsx, src/renderer/src/styles.css (mixsnap / refmatch selectors).
Tests: test/modulationFollower.test.ts, test/modulationFollowerDialog.test.tsx, test/multibandEditor.test.tsx,
test/insertEditor.test.tsx.
Checks: uireview-mixer-modulation-follower.mjs, strip-multiband.mjs, mixer-snapshots.mjs, reference-match.mjs, lib/fresh.mjs.
Help: docs/help/music/{modulation,strip-multiband,mixer-snapshots,reference-match}.md + images, offline help regenerated.

## Re-promotion note (2026-11-20, Agent: claude-opus)
The runner promoted this task again after completion (logged done 2026-11-16). Verified, no code change:
- cp1+cp5 7ba1a238d, cp2 67772ddc2, cp3 b74eb3a77, cp4 acb593b67 are on develop (`git merge-base --is-ancestor acb593b67 HEAD`
  exit 0); the low polish items were done since by lane B 0db6fcf29 (POLISH-R12b-combined-review).
- `node --import ./test/ts-hooks.mjs --test` modulationFollower, modulationFollowerDialog, modulation, multibandEditor,
  mixerSnapshot, mixerSnapshotTemplates, referenceMatch, offlineHelp: tests 64, pass 64, fail 0.
- `npm run typecheck`: clean.
- Entry tree was dirty (planning/app shots/checks, docs/HEALTH.md, docs/journeys/results, queue deletions); not touched,
  not committed.
Result: done (no new follow-up).
