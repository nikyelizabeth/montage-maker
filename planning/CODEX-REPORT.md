See planning/reports/NATIVE-builtin-fx-delay-reverb-chorus.md

Journey status: no journey change. Existing delay and reverb inserts are bit-identical to 1.6.10 (checked against a verbatim copy of the 1.6.10 code). The new settings, chorus and flanger are hidden until their editors land (3589h / 3589i).

Agent: claude-opus
Result: done.
- Delay: tempo sync (note values 1/1..1/32, dotted, triplet) from a tempo map in the engine graph, read per frame on the audio thread; glides at tempo changes; right-channel offset. 1/8 @ 120 BPM = 250.000 ms, @ 90 BPM = 333.333 ms.
- Reverb: pre-delay, RT60 decay time (measured 0.998 s / 4.003 s for 1 s / 4 s), early reflections, wet low/high cut; flat CPU on a 30 s silent tail.
- Chorus (12) and flanger (13) as separate types per the G4 format note; bit-identical at any block size; flanger notch spacing = 1/delay.
- 8 new factory presets (v2). CPU @48k/128: delay 0.11 %, reverb 0.45 %, chorus 0.56 %, flanger 0.26 %.
- senior-engineer reviewed the tempo-source design once (accepted findings in the report).
- Tests: typecheck clean; full npm test 4479 pass / 0 fail (3 skipped); test:native 113 pass / 0 fail; build ok; MAP regenerated.
- Follow-up: planning/queue/3499ueb-NATIVE-builtin-fx-tempo-map-wiring.md (project tempo map -> graph, protocol 24, service live == export).
