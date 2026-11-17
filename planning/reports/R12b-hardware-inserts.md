# R12b-hardware-inserts — report

Agent: claude-opus
Result: done (real outboard-gear ping untested: needs the owner with gear connected; see "Owner checks")
Release: 1.6.12 · Lane A · Patent: none known

## What and why
Hardware insert = a built-in effect type that sends the track out of a device output pair through outboard gear and back in
on an input pair, with a Ping that measures the round trip, which PDC then compensates.

### cp1 (commit 8485695b3): native type + ping
- `native/audio-service/src/Dsp.h`: `FxType::Hardware = 17` (append-only id, kTypeCount 18), params p0 send output, p1 return
  input (1-based first channel), p2 round trip frames (0..kMaxHwLat 131072), p3/p4 send/return dB, p5 mono. `mmdsp::HwIo`
  device view (this chunk's input pointers, per-output send staging, chunk id, per-output claim). Sends: one writer per
  output and chunk (compare-exchange on the chunk id; the loser is dropped, never summed). `latencyFor`/`insertLatency`
  report p2 to PDC. Dry line for latencies above kMaxLat lives in the insert's heavy buffer (`delayDryHw`, fill-count
  masking instead of a 1 MB memset on the audio thread). No device (offline render, chunk 0) = pure delay by p2, so the
  export equals the plain export. The chain counts the chunk cursor (grid pieces, bypassed positions keep reading the right
  frames).
- `RtEngine.h`: engine owns `hwIo`, chains point at it; `hardwareIo()` accessor.
- `Main.cpp`: per chunk the callback fills HwIo before `render()`, adds claimed sends to the outputs after the device write
  (muted while a round trip is measured), resets the chunk id to 0 so a render outside the callback never reads the pointers.
  `measureRoundTrip` gets `outputChannel` (impulse on that pair; field allow-list updated). Protocol 38.
- TS: `hardware` insert type + table + `HW_INSERT_*`, MAX_INSERT_KIND 17, protocol 38 field-level (kind 17, ping on another
  pair), `DeviceController.pingHardwareInsert` (never stored as the device round trip), IPC `audio:pingHardwareInsert`,
  preload, realtimeBounce compensates the type's round trip, strip chip "HW".

### cp2 (this commit): editor, help, harness
- `fx/insertHardware.ts` (pure model) + `HardwareParams` in `fx/InsertEditor.tsx`: Send to / Return from pickers (pairs, or
  single channels in Mono), speaker-pair hint on outputs 1-2, Round trip readout + Ping (one undo step: samples + measured
  rate), warning when not measured or measured at another rate, a new route clears the round trip in the same undo step;
  Send level / Return level / Channels / Dry/wet. Hidden p6 `measuredRate`. Offered in "+ Insert". CSS in insertStrip.css
  (tokens only).
- Help `docs/help/music/hardware-insert.md` (+ effects.md, README, COVERAGE, offline help), image from the harness.

## Tests (real output)
- `npm run test:rt -- hwinsert`: ALL PASSED at 0/1/3 workers (cable send 3-4 -> return 1-2, D = 300: the hardware track lines
  up with a dry track bit for bit via PDC; no device = plain + 300 bit for bit; mono; bypass keeps 300 and sends nothing;
  same send pair twice = one writer; export = plain export; no allocation on audio thread or workers).
- `npm run test:rt` (full): ALL PASSED.
- `test/hardwareInsert.test.ts` 6/6 incl. real service on the null device: ping on outputs 3-4 measures the simulated cable
  777 exactly, getPdc totalSamples 777 with the insert.
- `test/hardwareInsertEditor.test.tsx` 3/3 (model + jsdom editor).
- Related suites: audioInserts, builtinFxWiring, stripDeEsser, multibandEditor, realtimeBounce, insertEditor, asioDevices,
  audioProtocolV2 and others: pass (one fix: insertEditor's "one control per parameter" now knows the hardware pickers).
- dspEngine + multibandNative 2/2.
- `npm run typecheck`: clean. `npm run build`: ok.
- Full `npm test` (dot reporter): first run 1 failure (insertEditor, fixed above), re-run of that file 16/16, final full run
  exit 0 with no failed tests.
- `npm run test:native`: tests 128, pass 126, fail 0, skipped 2 (a first run with the 10-minute default limit was stopped after 108 passes / 0 failures; re-run with a longer limit completed).

## Harness (planning/app/checks/r12b-hardware-inserts.mjs, 1366x768) — passAll 12/12
WAV imported; Guitar strip; chip "HW"; editor Send to Outputs 3-4 / Return from Inputs 1-2 (16 pairs each); Round trip
"Not measured" + warning, Ping enabled; Send level, Return level, Channels + Dry/wet; inside the dialog, no overflow;
"+ Insert" offers "Hardware insert"; Ping through the real service on the null clock (never a real device) answers "No
signal came back. Check that outputs 3-4 feed the device and that it returns to inputs 1-2." and the insert is unchanged;
Send to Outputs 5-6 stored; Ctrl Z gives Outputs 3-4 back (one undo step); 4 shots.
Shots: planning/app/shots/r12b-hardware-inserts-{mirage,light,hc}-1366x768.png, r12b-hardware-inserts-ping-refused-1366x768.png.

## UI self-review (shots read against the strip editors / multiband editor standard)
| Point | Result |
|---|---|
| Shared controls only (Select, Button, Knob, SegmentedControl via ParamControl) | yes |
| Layout grid like the other editors (pickers wide, knobs in columns, dry/wet with the knobs) | yes |
| Status line after a ping | first run it sat in a free grid cell beside the knobs; fixed (`grid-column: 1 / -1`), re-shot |
| Warning colour readable in Mirage, Light, High contrast | yes (ui-tone-warn) |
| No explanation paragraph in the UI (tooltips on pickers and Ping, short field notes) | yes |
| Differences vs the mockup | no dedicated mockup for this dialog; follows the strip editor design |

## Decisions
- Sends are added on top of whatever the output carries (outputs 1-2 = speakers get a hint, not a refusal), so a 2-output
  interface like the Scarlett Solo can still use mono send on output 2 if the owner wants.
- A new send/return clears the measured round trip (truthful "Not measured" instead of a stale value).
- Export without the interface passes the track through unprocessed but aligned (help says to bounce first).
- Two inserts on one output: first claimer wins per chunk (no summing race between graph workers).

## Owner checks (not possible unattended)
- Real ping through outboard gear on the Scarlett Solo (2 outs: only "Outputs 1-2" or Mono "Output 2"); QUIET; hw.ps1.
- RT soak with a hardware insert under load (not run; the RT path adds pointer stores per chunk and a per-insert copy).

## Follow-ups
- queue-hold (minor polish): channel names from the open device in the pickers instead of numbers; list only the device's
  channels. Not filed as a separate task file in this session (owner checks above stay in this report).

## Manager: delete
- none
