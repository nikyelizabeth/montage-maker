## STATE (updated 2026-11-07 by Claude)
Last commit: see git log (MX-1b2 cp1 input trim)
Done: cp1 (native trim in RtEngine mixGraph before pan/inserts, ParamSlot.trim live + graph `trim`, protocol/graph validators, `inputTrimDb` model field + setTrack, TrimKnob in Mixer for audio tracks; rt_test testInputTrim ALL PASSED, test/musicInputTrim.test.ts 3/3, typecheck clean). Not yet: save/reopen harness shot (cp6), live IPC sending of trim on drag relies on graph rebuild.
Also done: cp2 strip lock (model `locked` + lockRefusal in run(), lock button + visible reason in Mixer TrackStrip, arm disabled, multi-fader gesture skips locked; test/musicStripLock.test.ts 3/3; harness nudge check deferred to cp6).
Also done (code, harness check pending in cp6): cp4 pin (store/mixerView.ts usePinnedStrips/toggleStripPinned, sticky-left .mx-strip.pinned, Pin button data-testid mixer-pin).
senior-engineer design review for cp3 launched once (result arrives as a notification; if lost, re-read it is NOT needed: do not launch a second one, implement per the Manager decision: note lives inside the sealed project JSON; refuse otherwise).
Also done: cp3 strip notes (sanitiseNote/NOTE_MAX, setTrack note, withCleanNotes on load, Note box in Mixer strip; test/musicStripNote.test.ts 3/3 incl. sealed file/autosave/backup canary + native graph; senior-engineer verdict "proceed with changes": no model-level refusal possible since every writer is sealed/encrypted, no note text in errors/labels, SECURITY.md line recommended but docs/SECURITY.md is outside Owns -> list in report). Wart: model.ts sanitiseNote has a leftover block comment holding two literal U+2028/2029 chars (tool could not remove them): tidy if convenient.
Also done: cp5 (fader top +6/+12 view preference: shared/musicUi faderToDb/dbToFader maxDb param, store useFaderTop, mixer-fader-top button; musicFaderTop 2/2; aria-label + aria-valuetext exist on Slider for fader/pan/trim; clip live region present from MX-1b; harness readout check in cp6).
cp6 DONE: harness 1280x800 + 4K pass, help page, MAP, report planning/reports/3438c.md. TASK COMPLETE (Status: done).
Old next action (done): cp6 harness checks (lock nudge, pin 6 strips, trim, notes), 4K, help page docs/help/music/basics.md with real screenshots, full npm test + build, report planning/reports/3438c.md, Status done.
Failing: none
Files in progress (uncommitted): none (planning/CODEX-LOG.md is the runner's)

# Task

Status: done
Model: sonnet
Id: MX-1b2
Release: 1.6.8
Lane: A
Size: medium
Depends: MX-1b (fader feel, multi-strip moves, touch/pen, clip count and max peak: committed 0011522)
Owns: native/audio-service (input trim gain stage only), src/shared/music (track fields and sanitising), src/renderer/src/components/music (Mixer.tsx, Strip.tsx, styles.css), src/renderer/src/store (mixer view state only), src/main (project save path for strip notes only), test/, docs/help/music
Must-not-touch: native/third_party, planning/queue (except this file), protected media paths other than the notes save path

## Goal
Finish the MX-1b addendum items that need native RT work, saved project fields, or protected-profile encryption. These were split out of MX-1b (see planning/roadmap/tasks/MX-1b-original.md). Model is sonnet because the trim touches the real-time audio thread and the notes touch protected-profile encryption.

## Checkpoints
1. Input trim per track (pre-inserts, +/-24 dB). Stored as `inputTrimDb` on the track (clamped to +/-24, default 0 and omitted when 0, unknown fields preserved). Applied in the native RT path before the insert chain, with no allocation or waiting. A trim strip control (knob with the MX-1b fader rules: double-click 0 dB, Ctrl/Cmd fine, wheel). Done when: test:native offline-reference parity test shows trim applied before inserts within 0.1 dB at blocks 64/480/1024; trim 0 is bit-exact with the MX-1 output; mm-rt-test ALL PASSED; typecheck; `node --import ./test/ts-hooks.mjs --test test/<music model test>.test.ts` passes; save/reopen keeps the value.
2. Strip lock. `locked` on the track (saved with the project). A locked strip refuses fader, pan, mute, solo, arm, trim, output and send changes with a visible reason (applyMusicCommand refusal, nothing changes). A lock button with a lock icon and aria-pressed. Done when: model unit tests for each refused command and for an accepted unlock; harness check at 1280x800 shows a nudge on a locked strip changes nothing.
3. Strip notes. `note` string on the track (sanitised, max 500 characters, saved with the project). In protected profiles the note is encrypted by the existing project-encryption path and never written as plaintext to disk or to a shared cache. Done when: sanitising unit tests; protected save and reopen round trip shows the note back; a check that the saved protected project bytes do not contain the note text. Senior-engineer design review ONCE before implementing (security-sensitive), per CURRENT-RULES section 3.
4. Pin chosen strips. A pin toggle on a strip keeps it at the left edge of the scrolling strips (position sticky, UI state only, not saved). The master strip is already pinned at the right edge by MX-1b (`.mx-master` sticky). Done when: harness check at 1280x800 with 6 or more strips shows a pinned strip stays visible after scrolling.
5. Remaining polish. (a) Accessibility: accessible names and aria-valuetext for every fader, pan and trim; the clip live region announces each new clip (already in MX-1b; verify); keyboard reaches every new control. (b) +12 dB fader top option (MX-1b kept +6 dB): a view preference, unity stays at the same travel position, default stays +6 dB. Done when: unit tests for the +12 mapping and unchanged unity; harness check of the readout at the top.
6. In-app checks at 1280x800 and 4K (`planning/app/checks/mx1b-fader-feel.mjs` and `-4k.mjs` as bases, MX-1b fixtures), keyboard run, screenshots; help page `docs/help/music/basics.md` updated with real screenshots for trim, lock, notes and pinning; report `planning/reports/3438c.md`, Status: done. Run full `npm test` and `npm run build` once before this last commit. Each checkpoint is one commit subject ending `(Claude)`.

## Manager decisions (made in MX-1b, 2026-11-07)
- Split reason: MX-1b runs on Haiku; trim is native RT work and notes are protected-profile encryption, both sonnet-only per CURRENT-RULES section 3.
- Trim is per track (not per section), +/-24 dB, stored as `inputTrimDb`, applied before inserts. Trim does not change the fader or the send tap level.
- Lock is stored in the project as `locked` (not a session flag), so a locked strip stays locked after reopen. It refuses edits; it does not hide the strip.
- Notes: plaintext never persists. Use the existing protected-project encryption path; if no protected path exists for a field, refuse saving the note instead of writing it plain.
- Pin is UI view state only (sticky left), not saved.
- Group suspend (MX-1b checkpoint 2): nothing to suspend in 1.6.8. Groups only route; they do not link fader or pan moves. Group linking is 1.6.12 (VCA/groups). Recorded here so it is not forgotten.
- MX-1b already added on the shared Slider (src/renderer/src/components/music/Strip.tsx): Ctrl/Cmd fine drag, wheel nudge, touch/pen grab threshold, Alt for selected strips. Planned MX-1c (3435e2) checkpoint 3 must add only the typed exact value (Enter/Escape) on top of that slider, not a second fine/wheel path.
