# REVIEW-1.8.5
Agent: Claude
Result: done

Scope: 1.8.5 Audio + Auto Montage pack, commits since PREP/1.8.4b: 5710d826a (montage core), 9b5fc1dc7 / df0622e1f / b8aff6377 / c5e402258 (mix tools + fixes), 557b6d0ba (audio quantize), cb94bbf4f (amp/cabinet, vocal chains), a82bb6da9 (AI music gate), ae070226b (Auto Montage UI), 0ceb7a4bd (help, lane B). Review read the diffs of Dsp.h, aiMusic/index.ts, AutoMontageHost.tsx, commandMeta/commands. Test evidence is quoted from the commit messages (not rerun): full suite 7308 pass / 0 fail (a82bb6da9), test:dsp/test:rt/test:native pass (cb94bbf4f), aiMusicGate 5/5, 59 UI/automation/core tests pass. Harness paused.

## Checks
| Area | Result |
|---|---|
| AI opt-in / keys | `canStartAiMusicNetwork` denies without opt-in; protected media needs per-use consent. No caller exists yet; no keys handled. OK |
| Licence gate honesty | Deny by default; `AI_MUSIC_PROVIDERS` is empty, so `aiMusicFeatureVisible` is false and the feature is hidden; DEFERRED row recorded; generation split to queue-hold 2200b2b. Copyleft/NC regex covers GPL/AGPL/LGPL/CC-BY-NC. OK |
| No GPL | Amp/cabinet are original DSP (no IR, no third-party code); THIRD-PARTY-AUDIO updated. OK |
| RT isolation | Amp/Cabinet add no allocation, locks or IO in the audio path; heavy buffer none; state reset on type change; ids append-only (18/19), protocol 43. OK |
| Convolution not re-broken | Cabinet is IIR, not ConvReverb (14); full suite green after the change. OK |
| MIDI vs audio quantize | `music.audioQuantize` is separate, its description says "not Transform notes"; held from automation. OK |
| Exposed commands | `docs/automation/exposed-commands.json` unchanged; `music.audioQuantize` and `combined.autoMontage` added to HELD_ID. OK |
| Protected analysis | AutoMontageHost excludes domain/encrypted assets and passes protectedIds to the core; plan is in memory only until Apply. OK |
| UIREVIEW verdicts | AU-montage-UI FAIL (2 medium UI: inventory "direct" access point not rendered; Leave out not reversible) are covered by FIX-AU-montage-UI-review + re-review that QA already depends on. mix-tools PASS after fix. ai-music: no UI shipped. |

## Findings (ranked)
No critical, high or medium findings.
- L1 (low, deferred): `AutoMontageHost.apply` applies batches in sequence under one undo group; if a later batch fails, earlier ones stay applied and the user sees only the error note. Undo (same group) removes them. Fold into the FIX-AU-montage-UI-review polish.
- L2 (low, deferred): amp `gPost` smoother is shared with other types; first block after a type change glides from the previous value (inaudible, bounded by tanh shaper).
- L3 (low, informational): licence gate only checks that `evidenceUrl` is https, not its host; acceptable because the provider list is empty and manifests are code-reviewed.

## Follow-up
No FIX-REVIEW file needed. Removed `FIX-REVIEW-1.8.5-ml` from `planning/queue-hold/2200z2-QA-1.8.5.md` Depends (the file sits in queue-hold, not queue).
