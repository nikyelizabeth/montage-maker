## STATE (updated 2026-11-11T07:48:00Z by cursor)
Last commit: 8b53d3b1 Research stem separation: point STATE at tip chain (cursor)
Done: dossiers stems-*.md; RECOGNITION-PACKS Music stem rows; report; proposed-3600r6; log; sha chain
Next action: none — task complete
Failing: none
Files in progress (uncommitted): none

# Task
Status: done
Model: opus
Agents: cursor, claude
Id: RESEARCH-stem-separation-commercial-alternatives
Release: research (owner approved 2026-11-10 23:34)
Requested: 2026-11-10 23:34
Lane: C
Size: medium
Depends: none
Owns: planning/research/recognition/models/stems-*.md (new), docs/RECOGNITION-PACKS.md (Music pack stem-separation rows only), planning/reports
Tests: none (docs/research only)
Must-not-touch: src/**, build/packaging config

# Goal
HTDemucs weights were found research-only (planning/research/recognition/models/htdemucs.md), so the Music pack has no stem separation. Find stem-separation models (vocals / drums / bass / other, and at least vocals vs accompaniment) whose WEIGHTS, code and training data allow commercial use and redistribution as an optional on-demand download in Montage Mirage.

Investigate at least: Open-Unmix (UMX / UMX-L / UMXHQ; check each weight set's licence and training-data terms, e.g. MUSDB18 is research-only), Spleeter (code MIT; check its pretrained weights and training data), MDX-Net / UVR community models (check every specific checkpoint's licence; many are unclear), BS-RoFormer / Mel-RoFormer community checkpoints, Demucs v2/v3 weights (separate from HTDemucs v4), and any model trained only on licence-clean data. Also consider: training our own small model on licence-clean stems later (what data exists with commercial terms, rough effort), and non-ML DSP options (centre-channel vocal reduction, HPSS percussion split) as a free baseline that ships with no model.

Per candidate (same dossier format as 3600r1/r3): weights licence + code licence + training-data terms at a pinned revision, verdict (OK commercial / on-demand only / not OK), files with size + sha256, ONNX route, CPU/GPU feasibility, quality notes from published benchmarks (SDR on MUSDB is fine to cite). Flag anything needing a sign-in or click-through (do not work around). No weight downloads, no purchases.

Output: recommendation in docs/RECOGNITION-PACKS.md (Music pack: which stem model, or DSP baseline + "none yet"), and if any candidate is OK, a lane B eval draft at planning/reports/proposed-3600r6-EVAL-stem-separation.md (manager places it). Report planning/reports/RESEARCH-stem-separation-commercial-alternatives.md.
