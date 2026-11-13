## STATE (updated 2026-11-12T21:00 by claude-opus)
Last commit: 908b7f2d (before this task); this task's commit follows
Done: PLAN-DAW-built-in-effects (12 queue files 3589a–3589j, report, matrix row)
Next action: none — task done; runner promotes 3589a
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: opus
Agents: claude-opus
Id: PLAN-DAW-built-in-effects
Release: 1.6.11
Lane: A
Size: medium
Depends: 3551 MX5 strip inserts (1.6.10)
Owns: planning/queue (new task files 3589aâ€“3589z only), planning/reports/PLAN-DAW-built-in-effects.md
Must-not-touch: product code (planning only)

# Goal
Manager 2026-11-09 11:30 (owner asked "how good is the DAW after 1.6.10"): built-in effects DSP is scheduled NOWHERE, yet mixer strips already show EQ/Comp insert chips that do nothing (honest notice). Without plugins installed a musician cannot mix. Write the 1.6.11 task files for a licence-clean built-in effects set running in the native audio service on the existing insert chain (MX5): parametric EQ (4â€“8 band + HP/LP), compressor (with sidechain input), gate, limiter (true-peak), reverb (algorithmic), delay (sync to tempo), saturation, utility (gain/pan/width/polarity), chorus/flanger. Each task: DSP in native (real-time safe, no allocations in the callback), parameters as automatable slots, presets, a compact editor using the design system, offline/real-time render parity test (null test), CPU budget per instance, and licence notes (own code or permissive sources only, recorded in docs/THIRD-PARTY-AUDIO.md). Reuse the plugin editor window pattern from DAW-E5. One task per 1â€“3 hours, names 3589aâ€¦, Model opus for DSP, each UI task followed by a UIREVIEW. Update docs/DAW-FEATURE-MATRIX.md rows E (built-in effects) with the planned release.
