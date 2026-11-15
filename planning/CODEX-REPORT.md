# CODEX-REPORT: R12b-EP2-modulation

Agent: claude-opus
Result: partial (checkpoints 1–3 done; follow-ups 3712d1 UIREVIEW + 3712da finish)

Journey status: Music Studio mixing now includes modulation, end to end in the real app. Mixer › Modulation… → add an LFO on Left's volume → the exported mix measures exactly +8.400 / −8.400 dB, with Right unchanged. Switched off, the export equals the baseline. One Ctrl Z undoes a depth drag. No passing journey stage regressed: full suite 5394 tests, 5386 pass, 0 fail, 8 skipped.

Full report: planning/reports/R12b-EP2-modulation.md

- Design: LFO, envelope, step and MIDI-clip sources are folded into ordinary automation lanes on the control plane, after VCAs (`applyModulation`). No RT-thread change, and live = export. Lanes are exact at every breakpoint against the engine evaluator.
- Combine rule: clamp(centre + Σ depth·response(out)), where centre is the automation lane or the parameter's own value. Off gives the automation back exactly.
- Not done (3712da): the audio follower in the engine (stored, not offered in the UI), picking plugin parameters by name, and an overlay of the modulated curve in the arrangement.
- Commits: 93fcfc136, fdc27efca, 04ba1c8be, plus this cp3b commit.
