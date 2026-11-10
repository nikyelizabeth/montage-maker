# v2 / 01 — Private-development roadmap

Authority: REVISED + SPEED. Keeps the long-term product vision; schedules by **dependencies, readiness, value, resources** — not by a public-1.0 deadline.

## 1. Standing product streams (not cancelled)

| Stream | Role | Earliest private placement | Gate / note |
|---|---|---|---|
| **Music Video (Combined)** | Flagship integrated journey | **Now / next private milestones** | 3462i reference production is the reliability gate for this stream |
| Video Studio | Core verified | Ongoing hardening | Keep parity with Music Video export path |
| Music / advanced DAW | Core verified (J1 1–4, 8; RT soaks) | Ongoing + depth after MV gaps | RT audio safety never traded for speed |
| Foundations Core (bounded) | Shared contracts that cut future studio cost | After Combined E2E green + owner-approved task list | From 3514q: ADOPT NOW / CONTRACTS ONLY items only; no Core rewrite |
| Image Studio | New studio | After Foundations Core contracts prove cheaper studio cost | Full stream restored (was O-10 defer) |
| Live / Capture | Experiment → studio | After G-CAPTURE evidence + MV stability | GPL/libobs still needs licensing review before any link |
| Documents | Experiment → studio | After G-DOCS | Same |
| Platform / Runtime | Headless engines, CIR, marketplace | Staged; speculative platform must not starve features | NORTH STAR L3; large phase only after Combined proven |
| macOS / Linux | Ports | After Windows private maturity | CI smoke only until then |

## 2. Music Video gaps (3462i) — place early

Evidence: CODEX-LOG `QA-combined-project-end-to-end-journey` — harness 35/35; steps **2 / 3 / 6 PARTIAL** (“NOT AVAILABLE YET”):

| Gap | User outcome | Priority |
|---|---|---|
| Beat-synced cuts | Cuts land on musical beats in Music Video | **P0 — early** |
| Beat-anchored video | Video clips/anchors follow the tempo map | **P0 — early** |
| Song mixed into video export | Export contains the mixed song with picture | **P0 — early** |
| Device-disconnect notice in MV studio | Same `audio-status` as Music studio | P0 (fix in flight on lane A) |
| Engine `tracks: 0` from MV studio | Correct track graph for soaks/metrics | P1 (Combined finding; not a release blocker alone) |

These three export/sync gaps sit **ahead of** new studio breadth. They unlock the permanent regression “Music Studio → synchronized video export” (SPEED requirement 4).

## 3. Scheduling rules

1. **Depends + Owns** decide start time; version labels are checkpoints (SPEED).  
2. Unfinished work may ship **dark** behind feature flags in private builds.  
3. Serialize: project format, keyring/crypto, protected media, RT audio thread (one change + senior review).  
4. Parallelize: disjoint Owns across lanes A/B/C; docs/research on C; hardware soaks only under QUIET.  
5. Prefer work that unlocks many tasks, high-value quick features, and foundations that cut future effort — avoid speculative platform before MV gaps and Combined reliability.

## 4. Near-term private sequence (indicative)

```
3462i gap fixes (song-in-export, beat anchor, beat cuts)
  → permanent Music→video export regression
  → bounded Foundations Core (contracts/tests) when owner approves list
  → advanced DAW depth + Video polish in parallel
  → Image (after Core proves cheaper studio build)
  → Live/Capture/Documents as gated experiments
  → larger Runtime/CIR only with measured wins
```

Internal version numbers (1.6.9 → 1.6.x → later private lines) are **labels on that sequence**, not freezes. Manager may re-slot tasks across versions when Depends/Owns allow.

## 5. Eight 22:50 instructions that still apply

Throughput of merged+tested+integrated work; preserve data/history; fix lane-B bottleneck early; staged system changes; evidence scorecard; surface only owner-level decisions; continue productive private work; don’t expand “public 1.0 scope” without path impact — **public 1.0 scope work itself is inactive** until authorised (REVISED).
