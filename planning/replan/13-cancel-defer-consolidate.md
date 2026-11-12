# 13 — Work to cancel, defer, consolidate or move (PROPOSAL; nothing deleted)

Everything listed here is **archived or retargeted, never deleted**. Deferred features keep their interfaces and get a row in `planning/roadmap/DEFERRED-FEATURES.md` (licensing rule). Execution needs owner approval of 00.

## 1. Defer to post-1.0 (retarget the milestone; keep the specs)

| Work | Current slot | New target | Reason |
|---|---|---|---|
| Foundations milestone (PLAN 3599f): Core contracts, CIR, formal time, transactions, capability backends | after 1.6.11 | Post-1.0 M-F1… (except the 3 items folded into M1/M3, see 10 §3) | 3514q's own gate (3462i) is unmet. It is not needed for 1.0. |
| 3514n render graph and planner, local render service | 1.6.11 | Post-1.0 | Parity tests suffice for 1.0 |
| 1.6.11 pro plug-in features (delay compensation, isolation, control surfaces, automation depth, MIDI learn, MPE, time-stretch, comping, cue mixes, Ableton Link, MIDI clock) | 1.6.11 | 1.1–1.3 | Depend on plugin hosting; breadth |
| CLAP / AU / LV2, VCA | 1.6.12 | Post-1.0 | VST3 first (class 2) |
| AI foundation (1.6.13), colour (1.6.14), effects depth (1.6.15), layers (1.6.16) | 1.6.13–16 | Post-1.0, re-planned after 1.0 | Breadth; Video 1.0 is already verified |
| Capture core (1.6.17), Live core and broadcasting (1.7.0–1.7.1), Spout2 3514p | 1.6.17, 1.7.x | Experimental track (class 4) | G-CAPTURE gate; licensing (no libobs/GPL) |
| Documents core (1.6.18), Image core and creators (1.7.2–1.7.3) | 1.6.18, 1.7.x | Image → 1.3; Documents → class 4 | Not part of the 1.0 value |
| 1.8.0–1.8.28 depth rounds (29 versions), including immersive audio and the Stage, Lighting and DJ studios | 1.8.x | Long-term backlog (class 4) | Version slots that far out are speculative |
| macOS/Linux beta downloads (1.6.10) | 1.6.10 | Post-1.0 macOS port milestone | No native audio build exists |
| 3514e codec alternatives study, 3514k media-cache benchmarks, 3514g OTIO/EDL/Send-to, 3514h platform publishing plan, 3590j2–j6 picture output | 1.6.10–1.6.11 | Post-1.0, except what the legal decisions require | No 1.0 decision depends on them |
| 3514q-follow-ups FP-37…44 (Runtime, SDK, marketplace, render network) | FUTURE-PLANS | Unchanged (FUTURE-PLANS) | Already deferred |
| 64-frame real-time target (NATIVE-rt-64frame series) | 1.6.9 | Post-1.0 performance track | 128 frames meets the bar. 64 frames is blocked by DPC/ISR latency outside the process (commit `89c1f78d`). |

## 2. Cancel or replace

| Work | Action | Reason |
|---|---|---|
| Version-slot PLAN files 3600–6200 (one per future version) | **Archive** to `planning/queue-archive/` | Planning ahead of evidence; 50 PLAN files consume runner sessions (70 of 102 lane-B sessions were PLAN drafts) |
| Long-lived `lane-b` squash branch and runner "sync shared planning files" commit | **Replace** with branch-per-task PRs (06) | It caused about 100 conflicts in 4 h |
| 4-session release chain (REVIEW → QA → prep → R-release as agent sessions) | **Consolidate** into `release.yml` plus one REVIEW session for security review | It is mechanical except for the review |
| `CURRENT-RULES.md` as an append-only log | **Replace** with RULES-CORE, topic rules and `docs/decisions/` (09 §3) | Drift and context cost |
| Version numbers 1.6.12…1.9.x as the plan of record | **Replace** with milestones M0–M6 plus public semver (03) | 47 versions before 1.0 |
| Built-in web Browser for 1.0 | **Hide behind a flag** (keep the code) | Attack surface versus product value (02, decision O-5) |
| Local-model agents (qwen, ollama) in `agents.json` | Keep disabled; drop from the lane order | They cannot drive tools; they are noise in the runner |

## 3. Consolidate

- **Research tasks on codecs** (3514d/e/k, 3495f3 follow-ups): merge into one "codec decision implementation" stream triggered by the lawyer's answers.
- **Journey harness work**: one harness framework (J1 pattern) for J2, J4 and 3462i, instead of per-task scripts.
- **UI review tasks**: UIREVIEW only when a screen visibly changed (already the rule). Batch reviews per screen group, not per task.
- **Reports**: about 927 report files. Keep them, but the runner posts the summary to the GitHub issue; long reports only for QA and REVIEW.

## 4. Move earlier (pull into the 1.0 path)

- **3514d build-time public codec profile**: needed by the legal path.
- **3464 autosave and crash recovery**: M1 P0.
- **Code signing** (it was in 1.9.x): M2.
- **String externalization (i18n foundation)**: M2–M3.
- **The "Send feedback" diagnostics bundle**: needed for testers.

## 5. Benefit, cost, risk, impact

- **Benefit**:
  - About 45 version slots leave the critical path.
  - The queue shrinks to about 40 actionable items.
  - Runner time stops going to speculative planning.
- **Cost**: one archive task. Re-labelling remaining tasks with milestones.
- **Risk**:
  - Deferred work may feel like lost momentum on breadth studios.
  - Some plans go stale. Mitigation: they are archived, not deleted, and re-planned with fresh evidence after 1.0.
- **Impact on 1.0**: largest schedule effect after the scope definition.
