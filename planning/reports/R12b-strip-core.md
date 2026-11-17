# R12b-strip-core: channel strip core (EQ / compressor / gate, mid/side, key input, thumbnails)

Agent: claude-opus
Result: partial (cp1 + cp3 done; cp2 engine key ROUTING split to planning/queue/3712aa-R12b-strip-sidechain-routing.md with a reviewed design)

## Journey status
Music Studio mixing journey: "shape a track with EQ / compression / gating" now also covers mid/side work (e.g. high-pass only the sides, compress only the centre) and every EQ/dynamics row shows what it does at a glance. No passing journey stage regressed (full npm test 0 fail). "Duck music under a voice" is NOT yet possible in the app (no key source picker / graph routing) - follow-up 3712aa.

## What was already there (audit, before any code)
Parametric EQ (3589c, 6 bands + HP/LP, editor curve), compressor and gate/expander (gate ratio 1..100 = expander..gate, range, hold, hysteresis, look-ahead), external key input in the DSP (3589d: Fx::process keyL/keyR, key high-pass, RMS detector), transfer curves + EQ curve in editors. Missing for MX-6 core: mid/side, a strip-level visual, an engine-level key routing (`Chain::process` keys are always nullptr; DAW-GAP-SC2 was referenced in a comment but never planned), and an EQ analyser (no per-track spectrum tap exists; only the master scopes have one).

## What I built
cp1 - mid/side + DSP fixtures (commit b78382ee9)
- Appended parameter `stereoMode` (0 Stereo, 1 Mid only, 2 Side only) on compressor (p9), gate (p10), parametricEq (p29). Native `Fx::process` encodes M = (L+R)/2, S = (L-R)/2 around the processor, the processor works on one channel (channel masks in comp/gate/ParametricEq), its own detector hears only that part (unless an external key is connected), then decodes. Gate look-ahead delays both parts (alignment kept). A mode change resets the processor state (not automatable).
- Format: appended at the end with default 0 = the old sound, canonical short storage keeps old files byte-identical; a 1.6.11 parametricEq (29 values) stays valid (FIRST_PARAM_COUNTS); a 1.6.11 build sees a mid/side insert as "Unavailable effect (made with a newer version)" (kept, read-only) - the existing G4 forward-compat rule.
- Protocol 30, field-level: only an insert with a non-stereo mode needs it (an older service would ignore the field and play stereo).
cp3 - editor, thumbnails, help (this commit)
- Editor: Stereo mode appears as a segmented control in the three editors (generic table-driven editor); pick = one undo step.
- Strip thumbnails: `src/shared/music/stripThumb.ts` (pure, same eqCurve/dynamicsCurve maths as the editors) + `fx/stripThumb.tsx` on every EQ/dynamics row in "Effects on <track>"; grey when bypassed; M/S tag in mid/side mode.
- Help: new docs/help/music/strip-mid-side.md (2 real shots), effects.md Dynamics lines (Stereo mode link; External key has no source yet), README link, COVERAGE row.

## DSP error table (native mm-dsp-test "strip core", verbatim, all within tolerance)
fixture | measured | expected | abs error | tolerance
---|---|---|---|---
EQ stereo bell +6 dB 1 kHz Q1, gain at 250 Hz (dB) | 0.42295 | 0.42295 | 2.41e-08 | 5.00e-02
EQ stereo bell, gain at 707 Hz | 3.95926 | 3.95926 | 1.83e-09 | 5.00e-02
EQ stereo bell, gain at 1000 Hz | 6.00000 | 6.00000 | 7.45e-09 | 5.00e-02
EQ stereo bell, gain at 2000 Hz | 1.86599 | 1.86599 | 2.50e-08 | 5.00e-02
EQ stereo bell, gain at 8000 Hz | 0.08443 | 0.08443 | 3.11e-07 | 5.00e-02
EQ mid only: mid gain at 1 kHz | 6.00000 | 6.00000 | 7.45e-09 | 5.00e-02
EQ mid only: side unchanged, max abs error | 0 | 0 | 7.45e-09 | 1.00e-06
EQ side only: side gain at 1 kHz | 6.00000 | 6.00000 | 3.00e-08 | 5.00e-02
EQ side only: mid unchanged | 0 | 0 | 7.45e-09 | 1.00e-06
EQ side only HP 24 dB/oct 200 Hz: side at 60 Hz (dB) | -41.83239 | -41.90000 | 6.76e-02 | 1.00e+00
EQ side only HP: mid 60 Hz unchanged | 0 | 0 | 1.86e-09 | 1.00e-06
EQ mid only: block 512 vs 37, max difference | 0 | 0 | 0 | 0
Comp stereo 4:1 at -20, in -30 -> out (dBFS) | -30.00000 | -30.00000 | 4.67e-07 | 5.00e-01
Comp stereo, in -20 | -20.00000 | -20.00000 | 1.30e-07 | 5.00e-01
Comp stereo, in -12 | -17.99313 | -18.00000 | 6.87e-03 | 5.00e-01
Comp stereo, in -8 | -16.99163 | -17.00000 | 8.37e-03 | 5.00e-01
Comp stereo, in -4 | -15.99076 | -16.00000 | 9.24e-03 | 5.00e-01
Comp mid only: mid -8 -> | -16.99163 | -17.00000 | 8.37e-03 | 5.00e-01
Comp mid only: side unchanged | 0 | 0 | 7.45e-09 | 1.00e-06
Comp side only: quiet side not reduced by a loud mid (dB) | -0.00000 | 0 | 7.97e-08 | 1.00e-02
Comp side only: mid unchanged | 0 | 0 | 0 | 1.00e-06
Gate stereo: -60 dBFS below -50 threshold, range -80 (dB) | -80.00000 | -80.00000 | 1.54e-07 | 5.00e-01
Gate stereo: -40 dBFS above threshold passes | 0 | 0 | 0 | 1.00e-02
Expander 1:2 at -50, in -55 (gain dB) | -5.08371 | -5.00000 | 8.37e-02 | 5.00e-01
Expander 1:2, in -60 | -10.08371 | -10.00000 | 8.37e-02 | 5.00e-01
Expander 1:2, in -70 | -20.08371 | -20.00000 | 8.37e-02 | 5.00e-01
Gate side only: quiet side gated by range | -80.17833 | -80.00000 | 1.78e-01 | 5.00e-01
Gate side only: mid unchanged | 0 | 0 | 0 | 1.00e-06
Gate mid only, look-ahead 5 ms: side delayed by exactly 240 frames | 0 | 0 | 1.49e-08 | 1.00e-06
Ducking (external key, Fx level): music while the key plays (gain dB) | -19.00169 | -18.89073 | 1.11e-01 | 5.00e-01
Ducking: music before the key | 0 | 0 | 0 | 1.00e-02
Ducking: recovered 0.4 s after the key | -0.00463 | 0 | 4.63e-03 | 5.00e-02
Ducking side only: side ducked while the key plays | -19.00175 | -18.89073 | 1.11e-01 | 5.00e-01
Ducking side only: mid unchanged | 0 | 0 | 1.49e-08 | 1.00e-06
Mid/side EQ + comp + gate: allocations on the audio thread | 0 | 0 | 0 | 0

Fixture fix during development (not a DSP change): the first gate rows used a 100 ms release and measured -53 dB at 0.5 s (a one-pole release needs ~9 time constants for 80 dB); the fixture now uses 10 ms release. The existing dsp golden hashes (dynamics, peq) are unchanged (ALL PASSED).

## Tests (real output)
- test/dspEngine.test.ts (native mm-dsp-test): 1/1 pass, "ALL PASSED", 35 STRIP rows ok.
- npm run test:native (hw.ps1, after build:native): tests 121, pass 119, fail 0, skipped 2.
- Related TS (cp1): stripStereoMode, audioInserts, audioInsertsCompat, audioProtocolV2, asioDevices, automationWire, pluginSlotProtocol, pluginStateProtocol, spaceMeasure: 84/84 pass (+4 stripStereoMode after the fix = 88).
- cp3: test/stripThumb.test.ts 3/3; test/eqCurve.test.ts 3/3 (count pin updated 29 -> 30).
- Full npm test (before the last commit): tests 5295, pass 5287, fail 0, cancelled 0, skipped 8. The first full run had 1 failure (eqCurve.test.ts pinned parametricEq length 29), fixed and re-run.
- npm run typecheck: clean. npm run build: ok. docs:map regenerated.
- RT: the change is inside Fx::process (no new locks/allocations; the no-alloc row proves it); the RT soak is part of 3712aa where the graph path changes.

## In-app check (harness, desktop mode, 1366x768)
planning/app/checks/r12b-strip-core.mjs: passAll true. Adds parametric EQ, gate, compressor; Stereo mode tabs = Stereo / Mid only / Side only; Side only selected; Ctrl Z restores Stereo (one step); three thumbnails inside the dialog (50x22), compressor tagged "Side only". Shots (7 themes each): planning/app/shots/r12b-strip-rows-<theme>-1366x768.png, r12b-strip-editor-side-<theme>-1366x768.png. Help copies: docs/help/music/images/strip-thumbnails.png (mirage), strip-stereo-mode.png (light).

## Self-check against the images (no new board for this change; existing effects dialog/editor look)
element | expected | app | status
---|---|---|---
Insert rows | name, bypass, move, remove (unchanged) | unchanged + thumbnail between name and arrows | fixed (added)
Thumbnail | readable in every theme, token colours | accent line on raised surface; grey when bypassed; readable in hc/light (shots read) | ok
M/S tag | legible, not over the curve | first shot had "S" over the curve end; moved to bottom-right with a panel backing, re-shot | fixed
Stereo mode control | same segmented style as Detector / Key input | same component; "Mid only"/"Side only" wrap to 2 lines at 1366x768 in the editor grid | ok (low; reviewer may judge)
Undo | one step | one step (harness) | ok

## Deviations / decisions
- Owns: the strip core lives in existing files outside the narrow Owns globs (Dsp.h, BuiltinEq.h, Main.cpp protocol line, audioInserts.ts, audioProtocol.ts, InsertStrip.tsx, insertStrip.css, effects.md/README/COVERAGE, tests pinning PROTOCOL_VERSION 29 and table sizes). Changes there are the minimum for the feature (task Overlap-ok: yes).
- Codex decision: mid/side as an appended choice on the existing processors (not a separate M/S panel or new types): no new architecture, old files unchanged.
- Codex decision: cp2 engine routing split out. It adds a new graph edge type through the multicore schedule, PDC plan and serial/parallel mix paths (senior-engineer reviewed the design: approve with changes, 10 items recorded in the follow-up). The DSP side and its ducking fixture are done here.
- EQ analyser (live spectrum behind the EQ curve): not built - no per-track spectrum tap exists (only the master scopes). Help says "no live spectrum". Proposed for 3712b strip-finish or a meter task (needs a per-track MeterTap); not faked.
- test/fixtures/ui-feature-inventory.json + UI-FEATURE-INVENTORY.md: regenerated by npm run ui:inventory; the one-line diff (music.pluginBrowser category View -> Tools) is drift from the lane B merge, not from this task.
- The task's Must-not-touch lists planning/queue, but CURRENT-RULES "Finishing a task" requires the follow-up queue files; written: planning/queue/3712a1-UIREVIEW-R12b-strip-core.md, planning/queue/3712aa-R12b-strip-sidechain-routing.md.

## Commits
- b78382ee9 cp1 (mid/side DSP + protocol 30 + error table)
- 57cdddf36 cp3 (editor Stereo mode, strip thumbnails, help, harness)

## Follow-ups
- 3712a1-UIREVIEW-R12b-strip-core (review of thumbnails + Stereo mode UI).
- 3712aa-R12b-strip-sidechain-routing (cp2 engine key routing; design + review findings inside).
- Not done here: EQ analyser (no per-track spectrum source).
