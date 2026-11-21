# ST6c — Timecode sync app wiring and UI

Agent: claude-opus
Result: partial (cp1, cp2, cp3a, cp4, cp5, cp7 done; cp3b native MTC send and cp6 drift run -> queue/3587cc-ST6c2-mtc-leader-native-send-and-drift-run.md)

## Journey status
New journey stage, Music Studio / Music Video: "follow or lead another machine by timecode". A creator can now open Settings > Audio & MIDI > Timecode sync (or Ctrl K "Timecode sync settings"), choose to follow LTC (audio input channel) or MTC (MIDI input), send LTC on a chosen output channel, set rate / start offset / source offset / freewheel / jump threshold / resolve, see a live status line and run Test loopback. In the real app the in-service loopback locks at the start offset and the timecode tracks the playhead. Not proven: a real cable between two computers. No earlier journey stage regressed (full npm test: only the UI-layer ratchet failed, fixed and rerun green).

## What / why (touched modules: core src/shared, services src/main, bridge src/preload, ui src/renderer; no native change)
- cp1 `src/shared/timecodeSyncSettings.ts`: additive per-profile schema (source off/ltc/mtc, LTC input channel, MTC input id, LTC leader channel/level/user bits, MTC leader fields for later, ChaseSettings), strict validate for window input, lenient load (missing keys -> defaults, corrupt -> Off + notice). `src/main/timecodeSyncIpc.ts`: TimecodeSyncPump + MidiSyncPump (onMtc -> chase, one consumer) on a 25 ms timer only while sync is active AND an audio service already runs (never starts it; video-only stays service-free). Off / lock / decoy / quit send `ltcSet {reader:false, leader:false}` and stop the MIDI sync queue. Storage: app file `timecode-sync` (added to AppFile/APP_FILES so encryption on/off converts it).
- cp2 main forwards steps (+ transport sample rate) on `timecodeSync:step` (DELIVERY editor in windows.ts). `store/timecodeFollow.ts` validates steps (numbers only, bounded), throttles (same command within 100 ms dropped; speed trims at most every 100 ms) and applies locate/play/stop through `audio:transport` (locateMusic; main's handler includes the live-instruments path) and the video player (seek/play/pause; `PreviewEngine.setSyncRate` 0.9-1.1 only for resolve = varispeed). Diagnostics loopback: `timecodeSync:loopback` (LTC + leader only, ends whenever sync stops).
- cp3a `src/shared/music/mtcLeader.ts`: MTC generator (quarter frames on even-frame cycles from playhead + start offset, one full frame per locate).
- cp4 `components/music/TimecodeSyncSetup.tsx` in the Audio & MIDI pane (after MIDI outputs), shared `TimecodeField` added to the UI library (`ui/Fields.tsx`), `store/timecodeSync.ts`, Ctrl K `timecodeSync.openSettings` / `timecodeSync.toggleLeader` (commands.ts, App.tsx, APP_COMMAND_IDS, command map doc, shortcut snapshot), settings catalog row `timecode-sync`.
- cp5 help `docs/help/music/timecode-sync.md` (+2 real shots), help index, spec status, DAW-FEATURE-MATRIX row, UI inventory regenerated.

## Bugs found and fixed during the in-app check
- The real AudioService answers `{type:'reply', ok, result}`; ST6b's pump parsed the raw state (its tests used a raw fake), so with the real service `ltcSet`/`ltcPull` replies were dropped and the pump never saw LTC state. Fixed in timecodeSyncIpc (unwrap the envelope; identity of the service kept) + regression test.
- New App-owned commands must be listed in `menuItems.APP_COMMAND_IDS` or Command Search silently does nothing.
- Possible same envelope issue elsewhere (not fixed, out of scope): `midiControlIpc` passes `s.request(m)` (an AudioReply) to `parseMidiInputLease`, which expects the bare lease. Worth a look by the DAW-E8b owner.

## Commits
12662f9d cp1 · 15f939c0 cp2 · d243093c cp3a · f0dca6a4 cp4a · cfd198b5 cp4b · cp5 commit (this report; see git log)

## Tests (real output)
- `test/timecodeSyncSettings.test.ts` 9/9, `test/timecodeFollow.test.ts` 5/5, `test/mtcLeader.test.ts` 7/7, `test/timecodeSyncPump.test.ts` 2/2, commands + settingsSections + shortcutSnapshot 32/32, architectureScaffolding 6/6 (after the fix).
- Full `npm test` (dot + spec reporters): tests 4465, pass 4461, fail 1, skipped 3. The failure: "repository UI layer allowlist is current" — `TimecodeSyncSetup.tsx` called `window.api` directly (MIDI input list). Moved into `store/timecodeSync.loadMidiInputs`; rerun `architectureScaffolding.test.ts` 6/6 pass.
- `npm run typecheck` clean; `npm run build` ok. `npm run test:native` not run: no native change in this task.

## In-app checks
`planning/app/checks/st6c-timecode-sync.mjs` via planning/hw.ps1 (isolated data, musicStudio, system WASAPI device):
- 1366x768: 21/21 ALL PASS. Loopback (leader channel index 63 = beyond the device's outputs, so nothing audible): transport plays, chase locks, decoded 01:00:01:13 at lock, after 1.5 s 01:00:03:01 = offset + 3.04 s playhead, 76 frames decoded, no new errors after lock; back to Off stops the pump and the loopback; Ctrl K opens the section; all fields + main-mix warning present; varispeed labelled "video player only"; section visible in 7 themes.
- 1440x900 (--shots): 11/11 ALL PASS.
- Observations: (a) one decode error is sometimes counted while the leader starts (partial first frame) — never grows after lock; the check allows only no new errors after lock. (b) In loopback the drift estimate reads about -95..+63 ppm in the first 2 s although the clock is shared (true drift 0): it is the fit noise of a 16-frame window over polled bursts. The status shows drift only while locked; the 1 h drift run (follow-up cp4) will show the settled value. Recorded, not changed.
- Shots: planning/app/shots/st6c-sync-{mirage,studio,hardware,light,gray,pink,hc}-{1366x768,1440x900}.png. Read: mirage/hc/pink 1366, light 1440.

## Board vs app (SettingsV2.png; the board has no Sync section, so the comparison is against its Audio & MIDI pane pattern)
| element | board | app | status |
|---|---|---|---|
| Section heading | sentence-case bold sub-heading ("MIDI controllers") | uppercase h3 "TIMECODE SYNC" + (i) | kept: matches the existing app Audio pane headings (MIDI outputs, NOT BUILT YET); changing one heading alone would be inconsistent |
| Field labels above controls | small labels above | same (shared Select/TextField) | match |
| Grid of controls | 3 columns | 3-column mu-audio-grid | match |
| Number fields width | full-width inputs | Source offset / Freewheel / Jump threshold inputs are narrow | low, left (shared TextField type=number default width) — for UIREVIEW |
| Help text | no explanation lines | hint line removed, moved into (i) InfoTip | fixed |
| Status line | "Saved" chip style | plain status text, hides stale timecode/counters while idle | fixed (stale values) |
| Grouped card for sub-features | latency test in a card | leader controls in the grid, no card | low, left for UIREVIEW |

## Codex decisions
- Sync is gated by FLAGS.musicStudio like MIDI controller mapping (music features stay behind musicStudio).
- No in-app page tour: tours exist only for workspace pages (src/shared/tours.ts); the help page's "Use it" and "Two-computer setup" steps are the tutorial for this journey stage (same as earlier music settings tasks).
- MTC leader hidden in the UI until its native send path exists (never fake a feature).
- The harness uses a leader channel beyond the device's outputs so no LTC reaches the owner's speakers.

## Not done / follow-ups
- cp3b native MTC send + cp6 one-hour two-clock drift (QUIET, Scarlett Solo 3rd gen) -> queue/3587cc-ST6c2-mtc-leader-native-send-and-drift-run.md (Status: queued).
- UIREVIEW queue/3587cb1-UIREVIEW-ST6c.md runs next.
- ST6a MIDI clock follow UI (queue-hold) should join this same section.

## Manager: delete
- planning/app/shots/st6c-debug-ctrlk-1366x768.png (debug shot from a failing run, not committed)

## Re-promotion 2026-11-21 (Agent: claude-opus, Result: done)
CODEX-TASK.md was promoted again with this task. Everything in it is already on develop: cp1-cp5 + cp7 (this report),
cp3b MTC send by ST6c2 (5054b9db9, 3fecbb280, 0d51e9e8a), UI review fix 432c32167 + re-review 41ce6d84a PASS. No code
change. Re-run on HEAD c8ad4907d: `node --import ./test/ts-hooks.mjs --test test/timecodeSyncSettings.test.ts
test/timecodeFollow.test.ts test/timecodeSyncPump.test.ts test/mtcLeader.test.ts test/mtcLeaderPump.test.ts` ->
tests 29, pass 29, fail 0. cp6 (two-clock one-hour drift) remains in queue-hold/3587cca-ST6c2b-timecode-drift-run.md
(owner hardware + QUIET; manager decision 2026-11-21: only with planning/OWNER-PRESENT dated today). No new queue file.
