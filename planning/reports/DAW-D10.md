# DAW-D10 report: native sampler scheduling
Agent: Claude
Result: partial

## What
Real sampler in the existing native graph: pure reference voice + zone selection (key ranges, velocity layers, round-robin), native SamplerSource/LiveSamplerSource (steal fade, CC64 sustain, underruns counted), offline render hosting with explicit failure on an unready page, wire/protocol validation, stored sampler plan inside MusicTrack.instrument (no migration), production SampleLoader over ClipPump + MediaResolver (in-memory decrypt, no plaintext staging), live + offline wiring, real-app harness 10/10.

## Final checkpoint evidence (this session)
- `npm run typecheck`: clean.
- `npm test`: tests 2478, pass 2477, fail 0, skipped 1.
- `npm run test:native`: tests 50, pass 50, fail 0.
- `npm run build`: ok.
- After the QA fix: sampleLoader + instrumentLive 15/15; typecheck clean.
- qa-engineer (sonnet): no blockers. Accepted: rec 1 (failed pump load leaked its handle; loader now unloads it, test added). 

## Deferred (follow-up needed)
2. Confirm ClipPump.load resolves only when pages are written (else spurious "not ready" offline error); add slow-pump test.
3. Test offline render release ordering after cancel + retry.
4. Test live resync with stale refs and lock-while-playing unloads handles.
5. Edge cases in instrumentSampler/validWireSampler (zero zones, voices out of range).
Manual/HW checks not run: live-play listening (clicks/steals/sustain), lock during live sampler playback + temp scan, 64-voice long render, packaged build with protected sample.
Not started: sampler editor UI, help page/screenshots (UI intentionally hidden), sampler patch import/export, pitch/time modification beyond voice pitch.

Agent: Claude
