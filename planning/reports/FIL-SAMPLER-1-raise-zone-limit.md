# FIL-SAMPLER-1-raise-zone-limit
Agent: Claude
Result: done

## What
Sampler zone cap raised from 64 to 1024 (capacity only, no sampler redesign).
- `src/shared/audioProtocol.ts` `MAX_SAMPLER_ZONES` = 1024 (used by validWireSampler, samplerPatch, samplerEdit messages).
- `native/audio-service/src/SourceHost.h` `kSamplerMaxZones` = 1024 (used in Main.cpp parseWireSampler and LiveSamplerSource build). Group indexes are uint16 (kNone 0xFFFF), so 1024 is safe.
- Docs: contract note in docs/DAW-AUDIO-SERVICE.md (constants must stay equal; unsupported SFZ opcodes unchanged).

## Codex decision
1024 (not 512): zones reference shared clip handles, so cost is per distinct clip, not per zone. Worst case if every zone had its own ~0.5 MB decoded clip is about 512 MB; real maps share clips or stay far below. No RAM evidence favoured 512. Hard cap kept.

## Tests (real output)
`node --import ./test/ts-hooks.mjs --test` on samplerEdit, samplerPatch, instrumentSamplerWire, instrumentSampler, samplerZones, samplerRelink: tests 31, pass 31, fail 0.
Updated: 64 still OK; 1024 OK; 1025 refused (wire, instrumentSampler, SFZ parse); samplerEdit cap at 1024. `npm run typecheck`: clean.

## Not done / caveats
- Native C++ not rebuilt and native sampler tests not run (constant-only change; hardware/build lane). Follow-up for QA: next build:native + test:native.
- Full npm test not run (small change, covered tests pass).

## Touched modules
audioProtocol.ts, SourceHost.h, 4 sampler tests, docs/DAW-AUDIO-SERVICE.md.
