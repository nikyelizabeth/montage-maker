# Task (original text of FEATURE-convolution-reverb, saved 2026-11-14 before the split into 3591a)

Status: ready
Model: opus
Agents: claude-opus
Id: FEATURE-convolution-reverb
Release: 1.6.12 (owner approved 2026-11-11 19:11 PT: CPU version after VST3 hosting + multicore)
Lane: A
Size: large
Depends: DAW-MC2, DAW-E6, PLAN-DAW-built-in-effects
Owns: native/audio-service (new convolution effect next to Dsp.h), src/shared + renderer (effect editor, IR picker), resources/impulse-responses (new), test/, docs/help, docs/THIRD-PARTY-AUDIO.md
Must-not-touch: native/third_party

## Goal
Add a built-in **convolution reverb** insert effect (real rooms / halls / plates from impulse responses), running on the CPU in the native audio service on the existing insert chain, following the same pattern as the other built-in effects (PLAN-DAW-built-in-effects / 3589*).

## Checkpoints
1. DSP: use JUCE's juce::dsp::Convolution (non-uniform partitioned, zero/low latency head, background IR loading; JUCE is already our framework, no new dependency). Real-time safe: IR load/resample happens off the audio thread, swap is lock-free, no allocations in the callback. Report its latency to PDC (DAW-E6). Works with multicore (DAW-MC2): bit-identical at 0/1/N workers.
2. Parameters (automatable slots): IR select, wet/dry, pre-delay, decay trim (IR length/fade), stereo width, low cut / high cut on the wet signal, output gain. Presets.
3. Impulse responses: (a) user's own WAV/AIFF IR files (mono/stereo/true-stereo, any sample rate, resampled; max length e.g. 12 s, larger refused with a clear message); (b) a small BUILT-IN set we generate ourselves (synthetic rooms, hall, plate, spring-style made by our own code - own copyright, licence-clean). Third-party IR libraries: research only - write a table (name, licence, URL, may we bundle?) into planning/reports/FEATURE-convolution-reverb.md for the OWNER to decide. Do NOT bundle any third-party IR, and do NOT download anything that needs sign-in, click-through or bot checks.
4. Editor: compact editor in the design system (reuse the built-in effect editor pattern), IR waveform/decay display, browse/import button. UIREVIEW task after.
5. Tests: offline vs real-time null test, long-IR CPU budget per instance at 64/128/512 frames (numbers in report), IR swap during playback without clicks/allocations, bad/huge/corrupt IR files rejected safely, encrypted-project rules respected (user IRs inside a protected project are stored like other project media).
6. Help page, docs/DAW-FEATURE-MATRIX.md row, report planning/reports/FEATURE-convolution-reverb.md, Status: done.

## Not in this task
GPU-accelerated offline convolution - see planning/roadmap/DEFERRED-FEATURES.md (owner 2026-11-11: maybe later, only if long-reverb exports prove slow).
