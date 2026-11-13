# DAW-G2 — Multi-output instruments (report)

Agent: claude-opus
Result: done

## Journey status
Music Studio: a hosted multi-output instrument (drum sampler style) can now play each of its output buses on its own mixer channel (fader, pan, inserts, sends, output), in time with each other in playback and export. Existing journeys unchanged (full npm test green, in-app check below).

## What / why
G-2 in planning/roadmap/ADDENDUM-DAW-GAPS-2026-11-07.txt.

| cp | Commit | What |
|---|---|---|
| 1 | 786354d1 | Host enables N stereo output buses (falls back to the main bus); PluginInstrumentSource segment cache + PluginInstrumentBusSource taps on linked tracks; protocol 21; linked tracks carry the instrument latency in live PDC and offline render. |
| 2 | 25985eae | Aux track `instrumentOutput` link + `setInstrumentOutput` command; shared/music/instrumentOutputs.ts (one undo step to turn outputs on/off, channels named "<track> Output N", never deletes clips); saved with the project; main sends slot outputs and instrument track outputs for live/render/stems; host reports offered buses; "Outputs" checkboxes in the plugin dialog. |
| 3 | 605b380e | PDC + isolation proof: a 512-sample latency insert on the Kick linked channel only (own latency a = s = 256, k = 1280, PDC total 1280; all three buses switch on/off on the same sample, 3/3 cycles exact); the instrument in a shared group host process (DAW-E6b isolation mode): 3 buses offered/enabled, 3/3 exact. |
| 4 | (this commit) | Outputs one per row (layout fix after reading the shot); help page docs/help/music/multi-output-instruments.md with a real image; help index + DAW-FEATURE-MATRIX; in-app check planning/app/checks/daw-g2-outputs.mjs (`npm run harness:outputs`); ui:inventory; MAP regenerated. |

Offline render / export parity (cp4): live playback (Main.cpp:4288) and offline render/stems (SourceHost.h:851) attach outputs through the same `OfflineSourceFeed::attachOutputs`; the native test proves real-time paced playback and offline lockstep produce identical sample-exact bus levels (0.875 sum, on/off at the same samples). No separate service-level render diff was added.

Isolation modes: sandboxed separate process (default, cp1) and shared group host (cp3) proven. The "Trusted" in-process-scan mode only affects scanning, not the slot routing.

## Tests (real output)
- `mm-plugin-multiout-test` under test:native (pluginMultiOutNative.test.ts): `PDC: ... own latency a = s = 256, k = 1280, pdc total 1280` cycles 0-2 exact; `isolation mode: ... group host` cycles 0-2 exact; single-bus fallback exact; `ALL PASSED`; `✔ native multi-output instrument: ... (3813.9667ms)`.
- `npm run typecheck`: ok.
- `npm test` (full): `ℹ tests 4243 / ℹ pass 4240 / ℹ fail 0 / ℹ skipped 3`.
- `npm run test:native` (full, via planning/hw.ps1 test-native, exit 0): `ℹ tests 108 / ℹ pass 106 / ℹ fail 0 / ℹ skipped 2`.
- `npm run build`: ok.
- `npm run ui:inventory`: "inventory complete: no missing menu items or shortcuts".
- `npm run docs:map`: Generated docs/MAP.md (1864 inventoried files).

## In-app check
`npm run harness:outputs` (isolated MM_DATA, test-only MirageStubMultiOut scanned from a temp user folder): **14/14 passed** — stub Found as Instrument; chosen as Lead's instrument; slot ready while playing; Outputs section shows Output 1 (this track, fixed) + Output 2 + Output 3; ticking Output 2 adds mixer channel "Lead Output 2" and the hint "Mixer channel: Lead Output 2"; the instrument restarts once and is ready again; Edit > Undo removes "Lead Output 2" in one step; Lead stays; app responsive.
Shots (all 7 themes): planning/app/shots/daw-g2-outputs-{mirage,studio,hardware,light,gray,pink,hc}-1366x768.png. Read mirage + light myself after the layout fix: one output per row, hint readable.

Self-check (no board for this section; compared with the E3b plugin dialog):
| element | reference | app | status |
|---|---|---|---|
| Outputs section | same Section look as Instrument/Effects | same shared Section | match |
| checkbox rows | one control per row (dialog style) | first shot: all inline on one line | fixed (block rows) |
| hint "Mixer channel: …" | secondary text | secondary text next to the box | match |

## Deviations / notes
- The "turned on N outputs; … silent" notice can show briefly while the instrument restarts after a tick (the reported count updates when the host reports again). Left as is; handed to the UI review to judge.
- The new mixer channel is added at the end of the strips; at 1366x768 the mixer may need scrolling to see it (not changed here).
- Help page is the how-to for the new journey step (no separate tutorial: it is one dialog step inside the existing instrument journey).

## Follow-ups
- planning/queue/35791-UIREVIEW-DAW-G2.md (UI reviewer step).

## Not mine (left uncommitted)
native/audio-service/src/PluginHost.cpp.tail.txt, test/j2kProbe.scratch.test.ts, and the planning/* files that were already dirty on entry.
