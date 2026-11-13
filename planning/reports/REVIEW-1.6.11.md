# REVIEW-1.6.11 (read-only review of haiku / partial-on-sonnet tasks)

Agent: claude-opus
Result: done (review written; fixes queued as planning/queue/3575c-FIX-REVIEW-1.6.11-midi-control.md)
Date: 2026-11-12
Product code changed: none. Docs changed: docs/roadmap/DAW-TRACEABILITY-2026-11-04.md (new "1.6.11 task status" table).

## Journey status
No journey change (review only).

## Task list re-checked
Rule: haiku tasks of 1.6.11 + any 1.6.11 task that came back partial on sonnet (agent "Claude").

| Task | Model | Result | Where the remainder is |
|---|---|---|---|
| DAW-E8 (3575) | haiku (report planning/reports/DAW-E8.md:3, commit e95601de) | partial, cp1 only | planning/queue/3575b |
| DAW-E8b (3575b) | sonnet | partial (cp1-cp6 code done; shot, build, UIREVIEW open) | planning/queue/3575b (Status queued) |
| MU2-mpe-support | sonnet | partial (cp1-cp3) | planning/queue-hold/MU2-mpe-support-waiting.md |
| DAW-G1 (MCU/HUI) | sonnet | partial (cp1-cp2) | planning/queue-hold/DAW-G1-waiting.md |
| MX2 (monitoring/cue/talkback) | sonnet | partial (cp1 core) | planning/queue/3586b-MX2b |
| ST4 Ableton Link / ST6 MIDI clock+MTC | sonnet | interface/core only | 3587ba, 3587c queued; Link needs owner (GPLv2+) |
| UX-mixer-plugin-manager | sonnet | partial | planning/queue-hold/UX-mixer-plugin-manager-waiting.md |
| PQ5-linux-first-ci-run | sonnet | partial | planning/queue-hold/PQ5-linux-first-ci-run-waiting.md (the "3553b" named in commit 734a9896 does not exist) |

Checked and not in the list (opus or done): DAW-E6/E6c, DAW-E7b-d (follow-ups done by claude-opus), DAW-E9/E9b, DAW-E10, DAW-G2 (done, its stale `DAW-G2-waiting.md` still sits in queue-hold: Manager: delete).

## Blockers (before QA-1.6.11)

B1. **Two 1.6.11 headline items are parked outside the queue.** The release split (CODEX-TASK.md:24) lists MPE (MU-2) for 1.6.11; DAW-G1 is the "control surface support" half of ADDENDUM-DAW-v2 L94. Both remainders sit in planning/queue-hold/ as `*-waiting.md` (the runner held them after two 'waiting' reports; the manager notes say no dependency is missing). QA-1.6.11 (planning/queue/3597) would run without them. Manager: re-queue MU2 (cp3 in-app check + cp4 MPE to instruments/VST3) and DAW-G1 (cp3 device setup + wiring through store/midiControl.ts) before 3597, or record them as moved to 1.6.12 in RELEASE-MAP. Traceability now says "partial" for both.

B2. **DAW-E8b exposes a Record controller that does nothing.** `MidiLearnDialog.tsx:63` builds a row for every `MIDI_TRANSPORT_ACTIONS` entry including `record` (`midiControlMap.ts:18`), so the user can Learn "Record" and the binding is saved, but `applyMidiControlAction` drops it (`store/midiControl.ts:49` `default: return false // record: deferred`). Help (`docs/help/music/controllers.md:28`) also says "Each row is one target: Play, Stop, Record, Loop", contradicting line 32. CURRENT-RULES 2 "never fake/mock a feature", "hide unfinished feature over expose". Fix: hide the Record row (and refuse a new `record` binding in the dialog) until the record path is wired; fix the help sentence. Queued as 3575c cp1.

B3. **Traceability map for 1.6.11 was incomplete** (fixed in this commit). `docs/roadmap/DAW-TRACEABILITY-2026-11-04.md` only had the 1.6.8-era task table (line 346 "DAW-E8 ... MIDI Clock/MTC not in 1.6.8") and nothing for MU-2, MX-2, G-1, G-2, ST4, ST6. Added a "1.6.11 task status" table (theme, tasks, done/partial). Linux/macOS beta downloads (line 75) are not rows there; PQ5 Linux is held (see L6).

## Per-task verdicts

### DAW-E8 (haiku): **needs change** (small, in the pure table)

| Check | Evidence | Verdict |
|---|---|---|
| Acceptance copied from addendum | 3575 task "Acceptance criteria (from the addendum, copied)" = ADDENDUM-DAW-v2-2026-11-04.txt:94 verbatim; MIDI Clock/MTC carved out as planned | pass |
| Scope deviations recorded | send-level / plugin-parameter targets and "locate" not in cp1; report DAW-E8.md:31-33 records send/plugin; DEFERRED-FEATURES row 2026-11-12 covers send/plugin/Record. **"locate" (task scope line 11) is in neither** | needs change (docs: add locate to the deferred row) |
| Tests deterministic | test/midiControlMap.test.ts: pure, no clock/random/IO; 7 tests | pass |
| Security notes (no protected content; channel/range validated) | `parseMidiControlMessage` checks length 3, integers, status >= 0x80, data <= 127, channel from nibble; `validateMidiControlMap` caps 256, refuses whole table on any bad entry, control chars in trackId refused | pass |
| Plugin / Library-key rules | no plugin target, no key or protected-media path touched | pass |

Findings (code is haiku cp1):
- M1 (medium) **CC transport has no edge detection.** `midiControlAction` (midiControlMap.ts:99) returns a transport action for every CC message with value >= 64; the pump (midiControlIpc.ts:69) and `applyMidiControlAction` are stateless. A knob or fader learned to Loop toggles loop on every step above 64 (turning 64->127 sends ~60 toggles); a controller that sends 127 repeatedly (some send on press and on hold) toggles repeatedly. Play/Stop are idempotent, Loop is not. Fix: act only on the rising edge (previous value of that source < 64), state kept per source in the pump (main), with a test.
- L1 (low) **Pan centre is not 0.** pan = value/127*2-1, so CC 64 = +0.0079 and no CC value gives exactly centre. Use (v-64)/64 for v<64 and (v-64)/63 for v>=64 (0 -> -1, 64 -> 0, 127 -> +1).
- L2 (low) **Nested unknown fields survive validation.** `addMidiControlBinding` stores `{...binding.source}` / `{...binding.target}` (midiControlMap.ts:72), so extra keys inside source/target of a stored table are kept, although the doc comment (line 105) says unknown fields are dropped; the test only checks a top-level extra. Copy only the known keys and extend the test.

### DAW-E8b (sonnet, partial): **needs change**

- B2 above (Record row).
- M2 (medium) **Bindings for tracks not in the open project are invisible but still block inputs.** The dialog lists only `section.tracks` (MidiLearnDialog.tsx:64-69); the table is per profile, so bindings made in another project stay, keep their CC "already bound" (`addMidiControlBinding` source check) and cannot be unbound except with Clear all. A user gets "That controller input is already bound. Unbind it first." with no row to unbind. Fix: list orphan bindings in an "Other projects" group with Unbind (label "Track not in this project").
- L3 (low) `saveMidiControlMap` in store/midiControl.ts:62 returns `{ok:true}` when the bridge is absent (`r` undefined), so the dialog shows "Bound." although nothing was saved. Return ok only when `r?.ok === true`.
- L4 (low) In-flight load across a lock: `forget()` runs only when `loaded` (midiControlIpc.ts:118); a `load()` that resolves after the lock sets `loaded = true` with the table read before the lock. Exposure is still gated by `unlocked()` in `map()`/get and a profile switch ends the process, so no cross-profile leak; but the "cached table is forgotten while locked" comment (line 84) is not strictly true. Add a generation counter so a load that started before a lock is discarded.
- L5 (low) `style={{ listStyle..., margin, padding }}` inline on the list (MidiLearnDialog.tsx:78): UI rule "no one-off raw sizes"; use a shared list class.
- Security: IPC validates the whole table in main (`validateMidiControlMap`) before saving; locked/decoy refuse get/set and stop the pump; actions broadcast only to app BrowserWindows and are applied only in the editor window (`isViewWindow()` guard). Pass.
- Tests: midiControlRegister.test.ts uses real timers (intervalMs 5, waits 40/80 ms). Ordering is safe (interval due before the wait timer; the request is pushed in microtasks), so not flaky by construction; keep an eye on it in FLAKY.md if a loaded run ever fails. Pass.
- Remaining E8b work is correctly in 3575b STATE (in-app open-dialog shot, build, UIREVIEW file).

### MU2-mpe-support, DAW-G1, MX2, ST4/ST6, UX-mixer-plugin-manager (sonnet, partial): **pass for what is committed; remainders need queueing (B1)**
Read only their task headers/STATE and commit subjects (no code review in this task's scope beyond acceptance/queueing). Each partial has a STATE with a concrete next checkpoint; MX2 and ST6 remainders are queued (3586b, 3587ba, 3587c); MU2, G1 and UX-mixer-plugin-manager are in queue-hold (B1). ST4: Link SDK licence (GPLv2+) correctly not linked and logged as needs owner.

- L6 (low, carried from REVIEW-1.6.10 B2) PQ5 Linux: commit 734a9896 says "remainder queued as 3553b (Linux ffmpeg build ...)" but no 3553b file exists; the task is in queue-hold. Linux packages still have no self-built FFmpeg. Not a 1.6.11 blocker as long as no Linux build is published; keep Linux downloads out of 1.6.11 notes.

## Manager: delete
- planning/queue-hold/DAW-G2-waiting.md (task done, report planning/reports/DAW-G2.md).

## Follow-up
planning/queue/3575c-FIX-REVIEW-1.6.11-midi-control.md (B2, M1, M2, L1-L3, locate deferred row). Depends: DAW-E8b. Sorts after 3575b and before 3597 QA-1.6.11.

## Checks
Review only; no tests run (no product code changed). Docs edit: one table added to DAW-TRACEABILITY.
